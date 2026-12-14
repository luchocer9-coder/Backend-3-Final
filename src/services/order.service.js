import { orderRepository } from '../repositories/order.repository.js';
import { deliveryRepository } from '../repositories/delivery.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import {
  ORDER_STATUS,
  ORDER_PRIORITY,
  ORDER_STATUS_TRANSITIONS,
  USER_ROLES,
  DELIVERY_STATUS,
  EDITABLE_ORDER_STATUSES,
  DELETABLE_ORDER_STATUSES,
} from '../constants/index.js';
import {
  InvalidIdError,
  OrderNotFoundError,
  UserNotFoundError,
  InvalidOrderUserError,
  InvalidOrderItemsError,
  InvalidOrderStatusError,
  OrderNotModifiableError,
} from '../errors/custom-errors.js';
import { fileStorageRepository } from '../repositories/file-storage.repository.js';
import { logger } from '../config/logger.config.js';
import { parsePagination, parseEnumFilter, parseIdFilter, compactFilters, buildPage } from './pagination.service.js';

// El total siempre se calcula a partir de los items, nunca se recibe del cliente
export const calculateOrderTotal = (items) =>
  items.reduce((total, item) => total + item.quantity * item.unitPrice, 0);

const ensureValidId = (id) => {
  if (!orderRepository.isValidId(id)) {
    throw new InvalidIdError(id);
  }
};

const ensureItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new InvalidOrderItemsError();
  }
};

const historyEntry = (status) => ({ status, changedAt: new Date() });

// Solo se pueden editar o borrar pedidos que todavía no se empezaron a preparar
const ensureStatusAllows = (order, allowed) => {
  if (!allowed.includes(order.status)) {
    throw new OrderNotModifiableError(order.status, allowed);
  }
};

class OrderService {
  async getAll(query = {}) {
    const pagination = parsePagination(query);
    const filters = compactFilters({
      status: parseEnumFilter('status', query.status, Object.values(ORDER_STATUS)),
      priority: parseEnumFilter('priority', query.priority, Object.values(ORDER_PRIORITY)),
      user: parseIdFilter('user', query.user, orderRepository.isValidId),
    });
    return buildPage(await orderRepository.getAll(filters, pagination), pagination);
  }

  async getById(id) {
    ensureValidId(id);
    const order = await orderRepository.getById(id);

    if (!order) {
      throw new OrderNotFoundError(id);
    }

    return order;
  }

  async create(data = {}) {
    const { user: userId, address, items, priority } = data;

    if (!userRepository.isValidId(userId)) {
      throw new InvalidIdError(userId);
    }

    const user = await userRepository.getById(userId);

    if (!user) {
      throw new UserNotFoundError(userId);
    }

    if (user.role !== USER_ROLES.USER) {
      throw new InvalidOrderUserError(userId, user.role);
    }

    ensureItems(items);

    // Todo pedido nuevo empieza como pendiente
    const order = await orderRepository.create({
      user: userId,
      address,
      items,
      total: calculateOrderTotal(items),
      priority,
      status: ORDER_STATUS.PENDING,
      statusHistory: [historyEntry(ORDER_STATUS.PENDING)],
    });

    // Cada pedido nace con su entrega, todavía sin repartidor
    try {
      await deliveryRepository.create({
        order: order._id,
        statusHistory: [historyEntry(DELIVERY_STATUS.PENDING_ASSIGNMENT)],
      });
    } catch (error) {
      await orderRepository.delete(order._id);
      throw error;
    }

    logger.info(`Pedido ${order._id} creado para el usuario ${userId}`);
    logger.warning(`Pedido ${order._id} sin repartidor asignado`);
    return order;
  }

  async updateStatus(id, status) {
    ensureValidId(id);
    const order = await orderRepository.getById(id);

    if (!order) {
      throw new OrderNotFoundError(id);
    }

    const allowed = ORDER_STATUS_TRANSITIONS[order.status];

    if (!allowed.includes(status)) {
      throw new InvalidOrderStatusError(order.status, status, allowed);
    }

    const updatedOrder = await orderRepository.updateStatus(id, status);
    logger.info(`Pedido ${id} pasó de ${order.status} a ${status}`);
    return updatedOrder;
  }

  // Edita dirección, prioridad o items. El cliente y el estado no se cambian acá
  async update(id, data = {}) {
    const order = await this.getById(id);
    ensureStatusAllows(order, EDITABLE_ORDER_STATUSES);

    const { address, priority, items } = data;
    const changes = Object.fromEntries(
      Object.entries({ address, priority }).filter(([, value]) => value !== undefined),
    );

    if (items !== undefined) {
      ensureItems(items);
      changes.items = items;
      changes.total = calculateOrderTotal(items);
    }

    const updatedOrder = await orderRepository.update(id, changes);
    logger.info(`Pedido ${id} actualizado`);
    return updatedOrder;
  }

  // Borra el pedido, su entrega y los comprobantes guardados en el servidor
  async delete(id) {
    const order = await this.getById(id);
    ensureStatusAllows(order, DELETABLE_ORDER_STATUSES);

    await orderRepository.delete(id);
    const delivery = await deliveryRepository.deleteByOrderId(id);
    await Promise.all((delivery?.receipts ?? []).map((receipt) => fileStorageRepository.remove(receipt.path)));

    logger.info(`Pedido ${id} eliminado junto con su entrega`);
  }

  // Seguimiento del envío: estado del pedido, de la entrega y la línea de tiempo de ambos
  async getTracking(id) {
    const order = await this.getById(id);
    const delivery = await deliveryRepository.getByOrderId(id);

    const timeline = [
      ...order.statusHistory.map((entry) => ({ source: 'ORDER', ...entry })),
      ...(delivery?.statusHistory ?? []).map((entry) => ({ source: 'DELIVERY', ...entry })),
    ].sort((a, b) => new Date(a.changedAt) - new Date(b.changedAt));

    return {
      order: {
        _id: order._id,
        status: order.status,
        priority: order.priority,
        address: order.address,
        total: order.total,
      },
      delivery: delivery
        ? {
            _id: delivery._id,
            status: delivery.status,
            driver: delivery.driver,
            deliveredAt: delivery.deliveredAt,
            receipts: delivery.receipts.length,
          }
        : null,
      timeline,
    };
  }
}

export const orderService = new OrderService();
