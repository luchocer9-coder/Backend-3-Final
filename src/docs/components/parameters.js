import { USER_ROLES, ORDER_STATUS, ORDER_PRIORITY, DELIVERY_STATUS } from '../../constants/index.js';
import { DEFAULT_LIMIT, MAX_LIMIT } from '../../services/pagination.service.js';

const enumFilter = (name, values, description) => ({
  name,
  in: 'query',
  required: false,
  description,
  schema: { type: 'string', enum: values },
});

export const parameters = {
  PageParam: {
    name: 'page',
    in: 'query',
    required: false,
    description: 'Número de página, desde 1',
    schema: { type: 'integer', default: 1, example: 1 },
  },
  LimitParam: {
    name: 'limit',
    in: 'query',
    required: false,
    description: `Resultados por página, hasta ${MAX_LIMIT}`,
    schema: { type: 'integer', default: DEFAULT_LIMIT, example: DEFAULT_LIMIT },
  },
  RoleFilter: enumFilter('role', Object.values(USER_ROLES), 'Filtra por rol'),
  OrderStatusFilter: enumFilter('status', Object.values(ORDER_STATUS), 'Filtra por estado del pedido'),
  PriorityFilter: enumFilter('priority', Object.values(ORDER_PRIORITY), 'Filtra por prioridad'),
  DeliveryStatusFilter: enumFilter('status', Object.values(DELIVERY_STATUS), 'Filtra por estado de la entrega'),
  UserFilter: {
    name: 'user',
    in: 'query',
    required: false,
    description: 'Filtra por id del cliente',
    schema: { type: 'string' },
  },
  DriverFilter: {
    name: 'driver',
    in: 'query',
    required: false,
    description: 'Filtra por id del repartidor',
    schema: { type: 'string' },
  },
  IdParam: {
    name: 'id',
    in: 'path',
    required: true,
    description: 'Id de MongoDB (24 caracteres hexadecimales)',
    schema: { type: 'string', example: '6af38d8e956809dfdcdde832' },
  },
  QtyParam: {
    name: 'qty',
    in: 'query',
    required: false,
    description:
      'Cantidad de registros a generar: un entero entre 1 y 100. Si no se envía, se usan 5. Un negativo da NEGATIVE_MOCK_QTY y cualquier otro valor fuera de rango da INVALID_MOCK_QTY',
    schema: { type: 'integer', default: 5, example: 5 },
  },
};
