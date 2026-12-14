import { expect } from 'chai';
import {
  request,
  clearDatabase,
  clearUploads,
  countUploadedFiles,
  validOrderBody,
  TEST_FILES,
} from './helpers.js';

// Flujo principal de un envío, de punta a punta y solo a través de la API:
// alta de cliente y repartidor → pedido → asignación → preparación → envío → entrega con comprobante → seguimiento
describe('Flujo principal de un envío', () => {
  before(async () => {
    await clearDatabase();
    await clearUploads();
  });

  after(async () => {
    await clearDatabase();
    await clearUploads();
  });

  it('crea, actualiza y entrega un envío, y el seguimiento refleja cada paso', async () => {
    // 1. Alta de un cliente
    const clientRes = await request
      .post('/api/users')
      .send({ name: 'Cliente Flujo', email: 'cliente.flujo@test.com', password: '12345678' });
    expect(clientRes.status).to.equal(201);
    const client = clientRes.body.payload;

    // 2. Alta de un repartidor: la API crea usuarios con rol USER, así que se carga desde los mocks.
    // El dataset siempre incluye al menos un repartidor
    const seed = await request.post('/api/mocks/seed/dataset?qty=3');
    expect(seed.status).to.equal(201);
    const drivers = await request.get('/api/users?role=DRIVER&limit=1');
    expect(drivers.body.payload, 'los mocks tienen que generar al menos un repartidor').to.have.lengthOf(1);
    const driver = drivers.body.payload[0];

    // 3. El cliente hace un pedido
    const orderRes = await request.post('/api/orders').send(validOrderBody(client._id));
    expect(orderRes.status).to.equal(201);
    const order = orderRes.body.payload;
    expect(order).to.include({ status: 'PENDING', total: 3300 });

    // 4. El cliente cambia la dirección mientras está pendiente
    const edited = await request.put(`/api/orders/${order._id}`).send({ address: 'Nueva dirección 456' });
    expect(edited.status).to.equal(200);
    expect(edited.body.payload.address).to.equal('Nueva dirección 456');

    // 5. Se busca la entrega que se creó con el pedido
    const deliveries = await request.get('/api/deliveries?status=PENDING_ASSIGNMENT');
    const delivery = deliveries.body.payload.find((item) => item.order._id === order._id);
    expect(delivery, 'el pedido tiene que tener su entrega').to.exist;

    // 6. Avanzan el pedido y la entrega
    const steps = [
      [`/api/deliveries/${delivery._id}/status`, { status: 'ASSIGNED', driver: driver._id }],
      [`/api/orders/${order._id}/status`, { status: 'PREPARING' }],
      [`/api/orders/${order._id}/status`, { status: 'SHIPPED' }],
      [`/api/deliveries/${delivery._id}/status`, { status: 'IN_TRANSIT' }],
    ];
    for (const [url, body] of steps) {
      const res = await request.patch(url).send(body);
      expect(res.status, `${url} → ${body.status}`).to.equal(200);
    }

    // 7. Ya no se puede editar: está en camino
    const locked = await request.put(`/api/orders/${order._id}`).send({ address: 'Tarde' });
    expect(locked.status).to.equal(409);

    // 8. El repartidor sube el comprobante y marca la entrega
    const receipt = await request
      .post(`/api/deliveries/${delivery._id}/receipts`)
      .attach('file', TEST_FILES.png.buffer, { filename: 'firma.png', contentType: 'image/png' });
    expect(receipt.status).to.equal(201);
    expect(await countUploadedFiles('receipts')).to.equal(1);

    expect((await request.patch(`/api/deliveries/${delivery._id}/status`).send({ status: 'DELIVERED' })).status).to.equal(200);
    expect((await request.patch(`/api/orders/${order._id}/status`).send({ status: 'DELIVERED' })).status).to.equal(200);

    // 9. El seguimiento muestra todo en orden
    const tracking = await request.get(`/api/orders/${order._id}/tracking`);
    expect(tracking.status).to.equal(200);

    const { payload } = tracking.body;
    expect(payload.order).to.include({ status: 'DELIVERED', address: 'Nueva dirección 456' });
    expect(payload.delivery).to.include({ status: 'DELIVERED', receipts: 1 });
    expect(payload.delivery.driver).to.include({ _id: driver._id });
    expect(payload.delivery.deliveredAt).to.be.a('string');

    const orderSteps = payload.timeline.filter((e) => e.source === 'ORDER').map((e) => e.status);
    const deliverySteps = payload.timeline.filter((e) => e.source === 'DELIVERY').map((e) => e.status);
    expect(orderSteps).to.deep.equal(['PENDING', 'PREPARING', 'SHIPPED', 'DELIVERED']);
    expect(deliverySteps).to.deep.equal(['PENDING_ASSIGNMENT', 'ASSIGNED', 'IN_TRANSIT', 'DELIVERED']);

    // 10. Un pedido entregado no se puede borrar
    const remove = await request.delete(`/api/orders/${order._id}`);
    expect(remove.status).to.equal(409);
    expect(remove.body.code).to.equal('ORDER_NOT_MODIFIABLE');
  });
});
