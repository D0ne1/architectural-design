import type { PaymentGateway, PaymentRequest, PaymentSession } from '../domain/ports.js';

/**
 * Декоратор: добавляет журнал и ничего не меняет в контракте PaymentGateway,
 * поэтому подставляется вместо любой реализации (LSP, проверено в test/payment-gateway.contract.test.ts).
 */
export class LoggingPaymentGateway implements PaymentGateway {
  constructor(
    private readonly inner: PaymentGateway,
    private readonly log: (line: string) => void = console.log,
  ) {}

  async createPayment(request: PaymentRequest): Promise<PaymentSession> {
    const session = await this.inner.createPayment(request);
    this.log(`payment created: ${session.paymentId} purchase=${request.purchaseId} amount=${request.amountMinor} ${request.currency}`);
    return session;
  }
}
