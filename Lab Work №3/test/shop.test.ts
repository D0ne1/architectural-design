import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../src/server/composition.js';

function setup(options = {}) {
  const app = createApp({ webhookSecret: 's3cret', ...options });
  const buy = (itemId: string, playerId = 'p1') =>
    app.controller.handle({
      method: 'POST', path: '/shop/purchases',
      headers: { 'x-player-id': playerId }, rawBody: JSON.stringify({ itemId }),
    });
  const webhook = (paymentId: string, status: string, signWith = app.verifier.sign.bind(app.verifier)) => {
    const rawBody = JSON.stringify({ paymentId, status });
    return app.controller.handle({
      method: 'POST', path: '/shop/payment-webhook',
      headers: { 'x-signature': signWith(rawBody) }, rawBody,
    });
  };
  return { app, buy, webhook };
}

test('успешная покупка: платёж → предмет в инвентаре → событие', async () => {
  const { app, buy, webhook } = setup();
  const created = await buy('skill-sprint');
  assert.equal(created.status, 201);
  const body = created.body as { purchaseId: string; paymentUrl: string };
  assert.match(body.paymentUrl, /^https:\/\/pay\.example\.test\//);

  assert.equal((await webhook('pay_1', 'succeeded')).status, 200);
  assert.equal(await app.inventory.has('p1', 'skill-sprint'), true);
  assert.deepEqual(app.events.published.map((e) => e.type), ['payment.confirmed']);
});

test('повторный webhook идемпотентен: одно событие, без ошибок', async () => {
  const { app, buy, webhook } = setup();
  await buy('gear-armor-1');
  assert.equal((await webhook('pay_1', 'succeeded')).status, 200);
  assert.equal((await webhook('pay_1', 'succeeded')).status, 200);
  assert.equal(app.events.published.length, 1);
});

test('нельзя купить уже купленный неповторяемый предмет (alt-ветка, 409)', async () => {
  const { buy, webhook } = setup();
  await buy('skill-sprint');
  await webhook('pay_1', 'succeeded');
  const second = await buy('skill-sprint');
  assert.equal(second.status, 409);
  assert.equal((second.body as { error: string }).error, 'ALREADY_OWNED');
});

test('повторяемый предмет можно купить дважды', async () => {
  const { buy, webhook } = setup();
  await buy('gear-medkit');
  await webhook('pay_1', 'succeeded');
  assert.equal((await buy('gear-medkit')).status, 201);
});

test('неверная подпись webhook → 401, предмет не выдан', async () => {
  const { app, buy, webhook } = setup();
  await buy('skill-sprint');
  const res = await webhook('pay_1', 'succeeded', () => 'bad-signature');
  assert.equal(res.status, 401);
  assert.equal(await app.inventory.has('p1', 'skill-sprint'), false);
});

test('платёж отклонён: предмет не выдаётся, событие не публикуется', async () => {
  const { app, buy, webhook } = setup();
  await buy('skill-sprint');
  assert.equal((await webhook('pay_1', 'declined')).status, 200);
  assert.equal(await app.inventory.has('p1', 'skill-sprint'), false);
  assert.equal(app.events.published.length, 0);
});

test('неизвестный предмет → 404; заблокированный игрок → 403', async () => {
  const { buy } = setup({ bannedPlayers: ['bad'] });
  assert.equal((await buy('nope')).status, 404);
  assert.equal((await buy('skill-sprint', 'bad')).status, 403);
});

test('провайдер недоступен → 502, повторная попытка возможна', async () => {
  const { app, buy } = setup({ payments: undefined });
  app.fakePayments.failNext = true;
  const res = await buy('skill-sprint');
  assert.equal(res.status, 502);
  assert.equal((await buy('skill-sprint')).status, 201);
});

test('неверное тело запроса → 400', async () => {
  const { app } = setup();
  const res = await app.controller.handle({
    method: 'POST', path: '/shop/purchases', headers: { 'x-player-id': 'p1' }, rawBody: '{}',
  });
  assert.equal(res.status, 400);
});

test('витрина: каталог и инвентарь игрока', async () => {
  const { app, buy, webhook } = setup();
  const items = await app.controller.handle({ method: 'GET', path: '/shop/items', headers: {}, rawBody: '' });
  assert.equal(items.status, 200);
  assert.equal((items.body as unknown[]).length, 3);

  await buy('skill-sprint');
  await webhook('pay_1', 'succeeded');
  const inv = await app.controller.handle({ method: 'GET', path: '/shop/inventory', headers: { 'x-player-id': 'p1' }, rawBody: '' });
  assert.deepEqual(inv.body, { itemIds: ['skill-sprint'] });
});
