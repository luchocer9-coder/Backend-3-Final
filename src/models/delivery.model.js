import mongoose from 'mongoose';
import { DELIVERY_STATUS } from '../constants/index.js';
import { fileSchema } from './file.schema.js';

// Historial de cambios de estado, para el seguimiento del envío
const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const deliverySchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: {
      type: String,
      enum: Object.values(DELIVERY_STATUS),
      default: DELIVERY_STATUS.PENDING_ASSIGNMENT,
    },
    deliveredAt: { type: Date, default: null },
    receipts: { type: [fileSchema], default: [] },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true },
);

deliverySchema.index({ driver: 1, createdAt: -1 });
deliverySchema.index({ status: 1, createdAt: -1 });

export const DeliveryModel = mongoose.model('Delivery', deliverySchema);