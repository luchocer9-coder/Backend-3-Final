import { orderService } from '../services/order.service.js';

class OrderController {
  async getAll(req, res) {
    const { items, pagination } = await orderService.getAll(req.query);
    res.status(200).json({ payload: items, pagination });
  }

  async getById(req, res) {
    const order = await orderService.getById(req.params.id);
    res.status(200).json({ payload: order });
  }

  async create(req, res) {
    const order = await orderService.create(req.body);
    res.status(201).json({ payload: order });
  }

  async updateStatus(req, res) {
    const order = await orderService.updateStatus(req.params.id, req.body?.status);
    res.status(200).json({ payload: order });
  }

  async update(req, res) {
    const order = await orderService.update(req.params.id, req.body);
    res.status(200).json({ payload: order });
  }

  async delete(req, res) {
    await orderService.delete(req.params.id);
    res.status(204).send();
  }

  async getTracking(req, res) {
    const tracking = await orderService.getTracking(req.params.id);
    res.status(200).json({ payload: tracking });
  }
}

export const orderController = new OrderController();
