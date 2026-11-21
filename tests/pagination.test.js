import { expect } from 'chai';
import { UserModel } from '../src/models/user.model.js';
import { ProductModel } from '../src/models/product.model.js';
import { DeliveryModel } from '../src/models/delivery.model.js';
import {
  request,
  clearDatabase,
  createClient,
  createDriver,
  createOrder,
  expectError,
} from './helpers.js';

const expectPagination = (res, expected) => {
  expect(res.status).to.equal(200);
  expect(res.body).to.have.all.keys('payload', 'pagination');
  expect(res.body.pagination).to.deep.equal(expected);
};

describe('Paginación y filtros de los listados', () => {
  beforeEach(clearDatabase);

  describe('GET /api/users', () => {
    beforeEach(async () => {
      const users = Array.from({ length: 12 }, (_, i) => ({
        name: `Usuario ${String(i + 1).padStart(2, '0')}`,
        email: `pagina.${i}@test.com`,
        password: 'hash',
        role: i < 9 ? 'USER' : 'DRIVER',
      }));
      await UserModel.insertMany(users);
    });

    it('devuelve 10 resultados por defecto con los datos de paginación', async () => {
      const res = await request.get('/api/users');

      expectPagination(res, { page: 1, limit: 10, total: 12, totalPages: 2, hasNextPage: true, hasPrevPage: false });
      expect(res.body.payload).to.have.lengthOf(10);
    });

    it('devuelve la página pedida', async () => {
      const res = await request.get('/api/users?page=2&limit=5');

      expectPagination(res, { page: 2, limit: 5, total: 12, totalPages: 3, hasNextPage: true, hasPrevPage: true });
      expect(res.body.payload.map((user) => user.name)).to.deep.equal([
        'Usuario 06',
        'Usuario 07',
        'Usuario 08',
        'Usuario 09',
        'Usuario 10',
      ]);
    });

    it('devuelve una lista vacía si la página no tiene resultados', async () => {
      const res = await request.get('/api/users?page=9');

      expect(res.status).to.equal(200);
      expect(res.body.payload).to.be.an('array').that.is.empty;
      expect(res.body.pagination).to.include({ total: 12, hasNextPage: false });
    });

    it('filtra por rol', async () => {
      const res = await request.get('/api/users?role=DRIVER');

      expect(res.status).to.equal(200);
      expect(res.body.pagination.total).to.equal(3);
      res.body.payload.forEach((user) => expect(user.role).to.equal('DRIVER'));
    });

    it('no incluye los documentos en el listado', async () => {
      const res = await request.get('/api/users?limit=1');

      expect(res.body.payload[0]).to.have.all.keys('_id', 'name', 'email', 'role');
    });

    ['page=0', 'page=abc', 'limit=0', 'limit=51', 'limit=2.5'].forEach((query) => {
      it(`responde 400 INVALID_PAGINATION con ${query}`, async () => {
        const res = await request.get(`/api/users?${query}`);

        expectError(res, 400, 'INVALID_PAGINATION');
      });
    });

    it('responde 400 INVALID_FILTER con un rol inexistente', async () => {
      const res = await request.get('/api/users?role=JEFE');

      expectError(res, 400, 'INVALID_FILTER');
      expect(res.body.details).to.deep.equal({ filter: 'role', received: 'JEFE', allowed: ['ADMIN', 'USER', 'DRIVER'] });
    });
  });

  describe('GET /api/orders', () => {
    let client;
    let otherClient;

    beforeEach(async () => {
      client = await createClient();
      otherClient = await createClient();
      await createOrder(client._id);
      await createOrder(client._id);
      await createOrder(otherClient._id);
    });

    it('pagina los pedidos', async () => {
      const res = await request.get('/api/orders?limit=2');

      expectPagination(res, { page: 1, limit: 2, total: 3, totalPages: 2, hasNextPage: true, hasPrevPage: false });
      expect(res.body.payload).to.have.lengthOf(2);
    });

    it('filtra por cliente', async () => {
      const res = await request.get(`/api/orders?user=${otherClient._id}`);

      expect(res.body.pagination.total).to.equal(1);
      expect(res.body.payload[0].user._id).to.equal(String(otherClient._id));
    });

    it('filtra por estado y prioridad', async () => {
      const pending = await request.get('/api/orders?status=PENDING&priority=HIGH');
      const shipped = await request.get('/api/orders?status=SHIPPED');

      expect(pending.body.pagination.total).to.equal(3);
      expect(shipped.body.pagination.total).to.equal(0);
    });

    it('responde 400 INVALID_FILTER con un estado inexistente', async () => {
      const res = await request.get('/api/orders?status=VOLANDO');

      expectError(res, 400, 'INVALID_FILTER');
      expect(res.body.details).to.include({ filter: 'status', received: 'VOLANDO' });
    });

    it('responde 400 INVALID_FILTER con un id de usuario inválido', async () => {
      const res = await request.get('/api/orders?user=123');

      expectError(res, 400, 'INVALID_FILTER');
    });
  });

  describe('GET /api/deliveries', () => {
    let driver;

    beforeEach(async () => {
      const client = await createClient();
      driver = await createDriver();
      const order = await createOrder(client._id);
      await createOrder(client._id);
      await DeliveryModel.updateOne({ order: order._id }, { status: 'ASSIGNED', driver: driver._id });
    });

    it('pagina las entregas y no incluye los comprobantes', async () => {
      const res = await request.get('/api/deliveries?limit=1');

      expectPagination(res, { page: 1, limit: 1, total: 2, totalPages: 2, hasNextPage: true, hasPrevPage: false });
      expect(res.body.payload[0]).to.not.have.property('receipts');
    });

    it('filtra por estado y por repartidor', async () => {
      const byStatus = await request.get('/api/deliveries?status=ASSIGNED');
      const byDriver = await request.get(`/api/deliveries?driver=${driver._id}`);

      expect(byStatus.body.pagination.total).to.equal(1);
      expect(byDriver.body.pagination.total).to.equal(1);
      expect(byDriver.body.payload[0].driver._id).to.equal(String(driver._id));
    });

    it('responde 400 INVALID_FILTER con un estado inexistente', async () => {
      const res = await request.get('/api/deliveries?status=PERDIDO');

      expectError(res, 400, 'INVALID_FILTER');
    });
  });

  describe('GET /api/products', () => {
    it('pagina solo los productos disponibles', async () => {
      await ProductModel.insertMany([
        { name: 'A', price: 1, stock: 1, status: 'AVAILABLE' },
        { name: 'B', price: 1, stock: 1, status: 'AVAILABLE' },
        { name: 'C', price: 1, stock: 0, status: 'OUT_OF_STOCK' },
      ]);

      const res = await request.get('/api/products?limit=1&page=2');

      expectPagination(res, { page: 2, limit: 1, total: 2, totalPages: 2, hasNextPage: false, hasPrevPage: true });
      expect(res.body.payload[0].name).to.equal('B');
    });
  });
});
