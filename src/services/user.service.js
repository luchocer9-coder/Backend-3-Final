import bcrypt from 'bcryptjs';
import { userRepository } from '../repositories/user.repository.js';
import { USER_ROLES, DOCUMENT_TYPES, USER_DOCUMENT_TYPES_BY_ROLE } from '../constants/index.js';
import {
  InvalidIdError,
  UserNotFoundError,
  InvalidPasswordError,
  InvalidDocumentTypeError,
  FileLimitReachedError,
} from '../errors/custom-errors.js';
import { buildFileMetadata, ensureFile, moveFile, withFileCleanup } from './file.service.js';
import { parsePagination, parseEnumFilter, compactFilters, buildPage } from './pagination.service.js';
import { fileStorageRepository } from '../repositories/file-storage.repository.js';
import { UPLOAD_FOLDERS, MAX_DOCUMENTS_PER_USER } from '../config/multer.config.js';
import { logger } from '../config/logger.config.js';

const MIN_PASSWORD_LENGTH = 8;
const SALT_ROUNDS = 10;

const ensureValidId = (id) => {
  if (!userRepository.isValidId(id)) {
    throw new InvalidIdError(id);
  }
};

const hashPassword = async (password) => {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new InvalidPasswordError(MIN_PASSWORD_LENGTH);
  }

  return bcrypt.hash(password, SALT_ROUNDS);
};

class UserService {
  async getAll(query = {}) {
    const pagination = parsePagination(query);
    const filters = compactFilters({ role: parseEnumFilter('role', query.role, Object.values(USER_ROLES)) });
    return buildPage(await userRepository.getAll(filters, pagination), pagination);
  }

  async getById(id) {
    ensureValidId(id);
    const user = await userRepository.getById(id);

    if (!user) {
      throw new UserNotFoundError(id);
    }

    return user;
  }

  async create(data = {}) {
    const password = await hashPassword(data.password);

    return userRepository.create({
      ...data,
      password,
      role: USER_ROLES.USER,
    });
  }

  async update(id, data = {}) {
    ensureValidId(id);
    const { role, ...changes } = data;

    if (changes.password !== undefined) {
      changes.password = await hashPassword(changes.password);
    }

    const updatedUser = await userRepository.update(id, changes);

    if (!updatedUser) {
      throw new UserNotFoundError(id);
    }

    return updatedUser;
  }

  async delete(id) {
    ensureValidId(id);
    const deletedUser = await userRepository.delete(id);

    if (!deletedUser) {
      throw new UserNotFoundError(id);
    }

    // Los archivos del usuario se borran con él: no quedan archivos sin dueño en el servidor
    await Promise.all(deletedUser.documents.map((document) => fileStorageRepository.remove(document.path)));
    logger.info(`Usuario ${id} eliminado junto con ${deletedUser.documents.length} documentos`);

    return deletedUser;
  }

  async uploadDocument(id, file, documentType) {
    ensureFile(file);

    return withFileCleanup(file, async () => {
      // Primero se valida que sea un tipo de documento de usuario
      const userDocumentTypes = USER_DOCUMENT_TYPES_BY_ROLE[USER_ROLES.DRIVER];

      if (!userDocumentTypes.includes(documentType)) {
        throw new InvalidDocumentTypeError(documentType ?? null, userDocumentTypes);
      }

      // Después, que ese tipo corresponda al rol del usuario
      const user = await this.getById(id);
      const allowed = USER_DOCUMENT_TYPES_BY_ROLE[user.role];

      if (!allowed.includes(documentType)) {
        throw new InvalidDocumentTypeError(documentType, allowed);
      }

      if (user.documents.length >= MAX_DOCUMENTS_PER_USER) {
        throw new FileLimitReachedError(MAX_DOCUMENTS_PER_USER);
      }

      // Las licencias de conducir van a su propia carpeta
      if (documentType === DOCUMENT_TYPES.DRIVER_LICENSE) {
        await moveFile(file, UPLOAD_FOLDERS.DRIVER_LICENSES);
      }

      const updatedUser = await userRepository.addDocument(id, buildFileMetadata(file, documentType));
      logger.info(`Documento ${documentType} (${file.filename}) cargado para el usuario ${id}`);
      return updatedUser;
    });
  }
}

export const userService = new UserService();