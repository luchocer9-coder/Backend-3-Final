import { userService } from '../services/user.service.js';

class UserController {
  async getAll(req, res) {
    const { items, pagination } = await userService.getAll(req.query);
    res.status(200).json({ payload: items, pagination });
  }

  async getById(req, res) {
    const user = await userService.getById(req.params.id);
    res.status(200).json({ payload: user });
  }

  async create(req, res) {
    const user = await userService.create(req.body);
    res.status(201).json({ payload: user });
  }

  async update(req, res) {
    const user = await userService.update(req.params.id, req.body);
    res.status(200).json({ payload: user });
  }

  async delete(req, res) {
    await userService.delete(req.params.id);
    res.status(204).send();
  }

  async uploadDocument(req, res) {
    const user = await userService.uploadDocument(req.params.id, req.file, req.body?.documentType);
    res.status(201).json({ payload: user });
  }
}

export const userController = new UserController();