import bcrypt from 'bcryptjs';
import { fakerES as faker } from '@faker-js/faker';
import { mocksRepository } from '../repositories/mocks.repository.js';
import { config } from '../config/env.config.js';
import {
  USER_ROLES,
  ORDER_STATUS,
  ORDER_PRIORITY,
  DELIVERY_STATUS,
} from '../constants/index.js';
import {
  AppError,
  InvalidMockQuantityError,
  NegativeMockQuantityError,
  MockSeedForbiddenError,
  MockSeedError,
} from '../errors/custom-errors.js';
import { logger } from '../config/logger.config.js';
import { calculateOrderTotal } from './order.service.js';

const DEFAULT_QTY = 5;
const MIN_QTY = 1;
const MAX_QTY = 100;
const MOCK_PASSWORD = 'mock1234';
const SALT_ROUNDS = 10;
const MOCK_ROLES = [USER_ROLES.USER, USER_ROLES.DRIVER];

// Cada estado de pedido tiene un estado de entrega coherente
const DELIVERY_STATUS_BY_ORDER = Object.freeze({
  [ORDER_STATUS.PENDING]: DELIVERY_STATUS.PENDING_ASSIGNMENT,
  [ORDER_STATUS.PREPARING]: DELIVERY_STATUS.ASSIGNED,
  [ORDER_STATUS.SHIPPED]: DELIVERY_STATUS.IN_TRANSIT,
  [ORDER_STATUS.DELIVERED]: DELIVERY_STATUS.DELIVERED,
  [ORDER_STATUS.CANCELLED]: DELIVERY_STATUS.CANCELLED,
});

// Solo estas entregas tienen un repartidor asignado
const STATUSES_WITH_DRIVER = [
  DELIVERY_STATUS.ASSIGNED,
  DELIVERY_STATUS.IN_TRANSIT,
  DELIVERY_STATUS.DELIVERED,
];

const parseQty = (qty) => {
  if (qty === undefined) return DEFAULT_QTY;

  const value = Number(qty);

  if (Array.isArray(qty) || qty === '' || Number.isNaN(value)) {
    throw new InvalidMockQuantityError(qty, MIN_QTY, MAX_QTY);
  }

  if (value < 0) {
    throw new NegativeMockQuantityError(value);
  }

  if (!Number.isInteger(value) || value < MIN_QTY || value > MAX_QTY) {
    throw new InvalidMockQuantityError(value, MIN_QTY, MAX_QTY);
  }

  return value;
};

const toEmailPart = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const generateUser = (role) => {
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  const suffix = faker.string.alphanumeric({ length: 5, casing: 'lower' });

  return {
    _id: mocksRepository.generateId(),
    name: `${firstName} ${lastName}`,
    email: `${toEmailPart(firstName)}.${toEmailPart(lastName)}.${suffix}@test.com`,
    role,
  };
};

const generateItem = () => ({
  description: faker.commerce.productName(),
  quantity: faker.number.int({ min: 1, max: 5 }),
  unitPrice: faker.number.int({ min: 500, max: 20000 }),
});

const generateOrder = (client) => {
  const items = Array.from({ length: faker.number.int({ min: 1, max: 3 }) }, generateItem);
  const status = faker.helpers.arrayElement(Object.values(ORDER_STATUS));

  return {
    _id: mocksRepository.generateId(),
    user: client._id,
    address: `${faker.location.streetAddress()}, ${faker.location.city()}`,
    items,
    total: calculateOrderTotal(items),
    status,
    priority: faker.helpers.arrayElement(Object.values(ORDER_PRIORITY)),
    statusHistory: [{ status, changedAt: faker.date.recent({ days: 10 }) }],
  };
};

const generateDelivery = (order, drivers) => {
  const status = DELIVERY_STATUS_BY_ORDER[order.status];
  const needsDriver = STATUSES_WITH_DRIVER.includes(status);

  return {
    _id: mocksRepository.generateId(),
    order: order._id,
    driver: needsDriver ? faker.helpers.arrayElement(drivers)._id : null,
    status,
    deliveredAt: status === DELIVERY_STATUS.DELIVERED ? faker.date.recent({ days: 10 }) : null,
    statusHistory: [{ status, changedAt: faker.date.recent({ days: 10 }) }],
  };
};

const generateDataset = (qty) => {
  const clients = Array.from({ length: Math.ceil(qty / 2) }, () => generateUser(USER_ROLES.USER));
  const drivers = Array.from({ length: Math.ceil(qty / 3) }, () => generateUser(USER_ROLES.DRIVER));
  const orders = Array.from({ length: qty }, () => generateOrder(faker.helpers.arrayElement(clients)));
  const deliveries = orders.map((order) => generateDelivery(order, drivers));

  return { users: [...clients, ...drivers], orders, deliveries };
};

const withPassword = async (users) => {
  const password = await bcrypt.hash(MOCK_PASSWORD, SALT_ROUNDS);
  return users.map((user) => ({ ...user, password }));
};

const ensureSeedAllowed = () => {
  if (config.nodeEnv === 'production') {
    throw new MockSeedForbiddenError();
  }
};

// Traduce cualquier falla de MongoDB en un error controlado del dominio
const runSeed = async (seed) => {
  try {
    return await seed();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new MockSeedError(error.code === 11000 ? 'DUPLICATE_KEY' : error.name, error);
  }
};

class MocksService {
  getUsers(qty) {
    const users = Array.from({ length: parseQty(qty) }, () =>
      generateUser(faker.helpers.arrayElement(MOCK_ROLES)),
    );
    logger.info(`Mocks generados sin guardar: ${users.length} usuarios`);
    return users;
  }

  getDrivers(qty) {
    const drivers = Array.from({ length: parseQty(qty) }, () => generateUser(USER_ROLES.DRIVER));
    logger.info(`Mocks generados sin guardar: ${drivers.length} repartidores`);
    return drivers;
  }

  getDataset(qty) {
    const dataset = generateDataset(parseQty(qty));
    logger.info(
      `Mocks generados sin guardar: ${dataset.users.length} usuarios, ${dataset.orders.length} pedidos y ${dataset.deliveries.length} entregas`,
    );
    return dataset;
  }

  async seedUsers(qty) {
    ensureSeedAllowed();
    const users = await withPassword(this.getUsers(qty));
    const inserted = await runSeed(() => mocksRepository.insertUsers(users));
    logger.info(`Datos de prueba insertados en MongoDB: ${inserted} usuarios`);
    return { insertados: inserted, coleccion: 'users' };
  }

  async seedDataset(qty) {
    ensureSeedAllowed();
    const dataset = generateDataset(parseQty(qty));
    const users = await withPassword(dataset.users);
    const inserted = await runSeed(() => mocksRepository.insertDataset({ ...dataset, users }));
    logger.info(
      `Datos de prueba insertados en MongoDB: ${inserted.users} usuarios, ${inserted.orders} pedidos y ${inserted.deliveries} entregas`,
    );
    return { insertados: inserted };
  }
}

export const mocksService = new MocksService();