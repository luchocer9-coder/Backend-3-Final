import { deliveryService } from '../services/delivery.service.js';

class DeliveryController {
  async getAll(req, res) {
    const { items, pagination } = await deliveryService.getAll(req.query);
    res.status(200).json({ payload: items, pagination });
  }

  async getById(req, res) {
    const delivery = await deliveryService.getById(req.params.id);
    res.status(200).json({ payload: delivery });
  }

  async updateStatus(req, res) {
    const delivery = await deliveryService.updateStatus(req.params.id, req.body);
    res.status(200).json({ payload: delivery });
  }

  async uploadReceipt(req, res) {
    const delivery = await deliveryService.uploadReceipt(req.params.id, req.file);
    res.status(201).json({ payload: delivery });
  }
}

export const deliveryController = new DeliveryController();
