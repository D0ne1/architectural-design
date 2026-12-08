import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PaymentGateway } from '../src/server/domain/ports.js';
import { FakePaymentGateway } from '../src/server/integrations/fake-payment.gateway.js';
import { LoggingPaymentGateway } from '../src/server/integrations/logging-payment.gateway.js';

// LSP: один и тот же контракт проверяется для каждой реализации PaymentGateway.
// Любую из них можно подставить вместо другой без изменения ShopService.
function contract(name: string, make: () => PaymentGateway): void {
  test(`PaymentGateway contract: ${name}`, async () => {
    const gateway = make();
    const a = await gateway.createPayment({ purchaseId: 'o1', amountMinor: 100, currency: 'RUB' });
    const b = await gateway.createPayment({ purchaseId: 'o2', amountMinor: 100, currency: 'RUB' });
    assert.ok(a.paymentId.length > 0);
    assert.ok(a.paymentUrl.startsWith('https://'));
    assert.notEqual(a.paymentId, b.paymentId, 'идентификаторы платежей уникальны');
  });
}

contract('FakePaymentGateway', () => new FakePaymentGateway());
contract('LoggingPaymentGateway(Fake)', () => new LoggingPaymentGateway(new FakePaymentGateway(), () => {}));
