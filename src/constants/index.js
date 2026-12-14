export const USER_ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  USER: 'USER',
  DRIVER: 'DRIVER',
});

export const PRODUCT_STATUS = Object.freeze({
  AVAILABLE: 'AVAILABLE',
  OUT_OF_STOCK: 'OUT_OF_STOCK',
});

export const ORDER_STATUS = Object.freeze({
  PENDING: 'PENDING',
  PREPARING: 'PREPARING',
  SHIPPED: 'SHIPPED',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
});

export const ORDER_PRIORITY = Object.freeze({
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
});

export const DELIVERY_STATUS = Object.freeze({
  PENDING_ASSIGNMENT: 'PENDING_ASSIGNMENT',
  ASSIGNED: 'ASSIGNED',
  IN_TRANSIT: 'IN_TRANSIT',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
});

// A qué estados puede pasar un pedido desde su estado actual
export const ORDER_STATUS_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.SHIPPED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.SHIPPED]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
});

// A qué estados puede pasar una entrega desde su estado actual
export const DELIVERY_STATUS_TRANSITIONS = Object.freeze({
  [DELIVERY_STATUS.PENDING_ASSIGNMENT]: [DELIVERY_STATUS.ASSIGNED, DELIVERY_STATUS.CANCELLED],
  [DELIVERY_STATUS.ASSIGNED]: [DELIVERY_STATUS.IN_TRANSIT, DELIVERY_STATUS.CANCELLED],
  [DELIVERY_STATUS.IN_TRANSIT]: [DELIVERY_STATUS.DELIVERED],
  [DELIVERY_STATUS.DELIVERED]: [],
  [DELIVERY_STATUS.CANCELLED]: [],
});

// Tipos de documento que se pueden asociar a usuarios y entregas
export const DOCUMENT_TYPES = Object.freeze({
  ID_CARD: 'ID_CARD',
  PROOF_OF_ADDRESS: 'PROOF_OF_ADDRESS',
  DRIVER_LICENSE: 'DRIVER_LICENSE',
  DELIVERY_RECEIPT: 'DELIVERY_RECEIPT',
});

// Qué documentos puede cargar cada rol: la licencia es solo para repartidores
export const USER_DOCUMENT_TYPES_BY_ROLE = Object.freeze({
  [USER_ROLES.USER]: [DOCUMENT_TYPES.ID_CARD, DOCUMENT_TYPES.PROOF_OF_ADDRESS],
  [USER_ROLES.DRIVER]: [DOCUMENT_TYPES.ID_CARD, DOCUMENT_TYPES.PROOF_OF_ADDRESS, DOCUMENT_TYPES.DRIVER_LICENSE],
  [USER_ROLES.ADMIN]: [DOCUMENT_TYPES.ID_CARD, DOCUMENT_TYPES.PROOF_OF_ADDRESS],
});

export const ENVIRONMENTS = Object.freeze({
  DEVELOPMENT: 'development',
  TEST: 'test',
  PRODUCTION: 'production',
});

// Niveles del logger: cuanto más bajo el número, más grave es el evento
export const LOG_LEVELS = Object.freeze({
  fatal: 0,
  error: 1,
  warning: 2,
  info: 3,
  http: 4,
  debug: 5,
});

// Estados en los que un pedido se puede editar o eliminar
export const EDITABLE_ORDER_STATUSES = Object.freeze([ORDER_STATUS.PENDING]);
export const DELETABLE_ORDER_STATUSES = Object.freeze([ORDER_STATUS.PENDING, ORDER_STATUS.CANCELLED]);
