import type { PaymentGateway, PaymentRequest, PaymentSession } from '../domain/ports.js';

/** Заглушка платёжного провайдера для разработки и тестов. */
export class FakePaymentGateway implements PaymentGateway {
  private counter = 0;
  failNext = false;

  async createPayment(request: PaymentRequest): Promise<PaymentSession> {
    if (this.failNext) {
      this.failNext = false;
      throw new Error('provider unavailable');
    }
    this.counter += 1;
    const paymentId = `pay_${this.counter}`;
    return { paymentId, paymentUrl: `https://pay.example.test/checkout/${paymentId}?order=${request.purchaseId}` };
  }
}
