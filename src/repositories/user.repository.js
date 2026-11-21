import mongoose from 'mongoose';
import { UserModel } from '../models/user.model.js';

// En los listados no se devuelven los documentos, para que la respuesta sea liviana
const LIST_FIELDS = 'name email role';
const PUBLIC_FIELDS = 'name email role documents';

class UserRepository {
  isValidId(id) {
    return mongoose.isObjectIdOrHexString(id);
  }

  async getAll(filters, { page, limit }) {
    const [items, total] = await Promise.all([
      UserModel.find(filters)
        .select(LIST_FIELDS)
        .sort({ name: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserModel.countDocuments(filters),
    ]);
    return { items, total };
  }

  async getById(id) {
    return UserModel.findById(id).select(PUBLIC_FIELDS).lean();
  }

  async create(data) {
    const user = await UserModel.create(data);
    const { password, ...publicUser } = user.toObject();
    return publicUser;
  }

  async update(id, data) {
    return UserModel.findByIdAndUpdate(id, data, {
      returnDocument: 'after',
      runValidators: true,
    })
      .select(PUBLIC_FIELDS)
      .lean();
  }

  async delete(id) {
    return UserModel.findByIdAndDelete(id).select(PUBLIC_FIELDS).lean();
  }

  // Guarda los metadatos del archivo en el usuario
  async addDocument(id, document) {
    return UserModel.findByIdAndUpdate(id, { $push: { documents: document } }, { returnDocument: 'after' })
      .select(PUBLIC_FIELDS)
      .lean();
  }
}

export const userRepository = new UserRepository();