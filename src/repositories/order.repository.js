import mongoose from 'mongoose';
import { OrderModel } from '../models/order.model.js';

// En los listados no se devuelve el historial de estados, para que la respuesta sea liviana
const LIST_FIELDS = 'user address items total status priority createdAt';
const PUBLIC_FIELDS = 'user address items total status priority statusHistory createdAt updatedAt';
const USER_FIELDS = 'name email';

class OrderRepository {
  isValidId(id) {
    return mongoose.isObjectIdOrHexString(id);
  }

  async getAll(filters, { page, limit }) {
    const [items, total] = await Promise.all([
      OrderModel.find(filters)
        .select(LIST_FIELDS)
        .populate('user', USER_FIELDS)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      OrderModel.countDocuments(filters),
    ]);
    return { items, total };
  }

  async getById(id) {
    return OrderModel.findById(id).select(PUBLIC_FIELDS).populate('user', USER_FIELDS).lean();
  }

  async create(data) {
    const order = await OrderModel.create(data);
    return order.toObject();
  }

  async update(id, changes) {
    return OrderModel.findByIdAndUpdate(id, changes, { returnDocument: 'after', runValidators: true })
      .select(PUBLIC_FIELDS)
      .populate('user', USER_FIELDS)
      .lean();
  }

  // Cambia el estado y lo registra en el historial
  async updateStatus(id, status) {
    const changes = { status, $push: { statusHistory: { status, changedAt: new Date() } } };
    return OrderModel.findByIdAndUpdate(id, changes, { returnDocument: 'after', runValidators: true })
      .select(PUBLIC_FIELDS)
      .populate('user', USER_FIELDS)
      .lean();
  }

  async delete(id) {
    return OrderModel.findByIdAndDelete(id).lean();
  }
}

export const orderRepository = new OrderRepository();
