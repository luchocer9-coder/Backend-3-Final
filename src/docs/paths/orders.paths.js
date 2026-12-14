import { ref, param, listOf, paginated, listErrors, payloadTooLarge, body, success, errorResponse, internalError, EXAMPLES } from '../helpers.js';

const notFound = errorResponse('No existe el pedido', [EXAMPLES.ORDER_NOT_FOUND]);

export const ordersPaths = {
  '/api/orders': {
    get: {
      tags: ['Orders'],
      summary: 'Listar pedidos',
      description: 'Devuelve los pedidos paginados, del más nuevo al más viejo, con los datos del cliente.',
      parameters: [
        param('PageParam'),
        param('LimitParam'),
        param('OrderStatusFilter'),
        param('PriorityFilter'),
        param('UserFilter'),
      ],
      responses: {
        200: paginated('Página de pedidos', 'Order'),
        400: listErrors,
        500: internalError,
      },
    },
    post: {
      tags: ['Orders'],
      summary: 'Crear un pedido',
      description:
        'Crea un pedido en estado PENDING para un usuario con rol USER. El total se calcula a partir de los items. ' +
        'También crea su entrega en estado PENDING_ASSIGNMENT, sin repartidor.',
      requestBody: body('OrderInput'),
      responses: {
        413: payloadTooLarge,
        201: success('Pedido creado', ref('Order')),
        400: errorResponse('Datos inválidos', [
          EXAMPLES.INVALID_ID,
          EXAMPLES.INVALID_ORDER_USER,
          EXAMPLES.INVALID_ORDER_ITEMS,
          EXAMPLES.VALIDATION_ERROR,
          EXAMPLES.INVALID_JSON,
        ]),
        404: errorResponse('No existe el usuario', [EXAMPLES.USER_NOT_FOUND]),
        500: internalError,
      },
    },
  },
  '/api/orders/{id}': {
    put: {
      tags: ['Orders'],
      summary: 'Editar un pedido',
      description:
        'Cambia dirección, prioridad o items de un pedido en estado PENDING. Si cambian los items, se recalcula el total.',
      parameters: [param('IdParam')],
      requestBody: body('OrderUpdateInput'),
      responses: {
        413: payloadTooLarge,
        200: success('Pedido actualizado', ref('Order')),
        400: errorResponse('Datos o id inválidos', [
          EXAMPLES.INVALID_ID,
          EXAMPLES.INVALID_ORDER_ITEMS,
          EXAMPLES.VALIDATION_ERROR,
          EXAMPLES.INVALID_JSON,
        ]),
        404: notFound,
        409: errorResponse('El pedido ya no está PENDING', [EXAMPLES.ORDER_NOT_MODIFIABLE]),
        500: internalError,
      },
    },
    delete: {
      tags: ['Orders'],
      summary: 'Eliminar un pedido',
      description:
        'Elimina un pedido en estado PENDING o CANCELLED, junto con su entrega y los comprobantes guardados en el servidor.',
      parameters: [param('IdParam')],
      responses: {
        204: { description: 'Pedido eliminado. No devuelve contenido' },
        400: errorResponse('Id inválido', [EXAMPLES.INVALID_ID]),
        404: notFound,
        409: errorResponse('El pedido está en preparación, en camino o entregado', [EXAMPLES.ORDER_NOT_MODIFIABLE]),
        500: internalError,
      },
    },
    get: {
      tags: ['Orders'],
      summary: 'Obtener un pedido',
      parameters: [param('IdParam')],
      responses: {
        200: success('Pedido encontrado', ref('Order')),
        400: errorResponse('Id inválido', [EXAMPLES.INVALID_ID]),
        404: notFound,
        500: internalError,
      },
    },
  },
  '/api/orders/{id}/status': {
    patch: {
      tags: ['Orders'],
      summary: 'Cambiar el estado de un pedido',
      description:
        'Solo se permiten estos cambios: PENDING → PREPARING o CANCELLED; PREPARING → SHIPPED o CANCELLED; ' +
        'SHIPPED → DELIVERED. DELIVERED y CANCELLED son estados finales.',
      parameters: [param('IdParam')],
      requestBody: body('OrderStatusInput'),
      responses: {
        413: payloadTooLarge,
        200: success('Estado actualizado', ref('Order')),
        400: errorResponse('Estado o id inválido', [
          EXAMPLES.INVALID_ORDER_STATUS,
          EXAMPLES.INVALID_ID,
          EXAMPLES.INVALID_JSON,
        ]),
        404: notFound,
        500: internalError,
      },
    },
  },
  '/api/orders/{id}/tracking': {
    get: {
      tags: ['Orders'],
      summary: 'Seguimiento de un envío',
      description:
        'Devuelve el estado del pedido, el de su entrega (con el repartidor) y una línea de tiempo ' +
        'con todos los cambios de estado de ambos, del más viejo al más nuevo.',
      parameters: [param('IdParam')],
      responses: {
        200: success('Seguimiento del envío', ref('Tracking')),
        400: errorResponse('Id inválido', [EXAMPLES.INVALID_ID]),
        404: notFound,
        500: internalError,
      },
    },
  },
};
