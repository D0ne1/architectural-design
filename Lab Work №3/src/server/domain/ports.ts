import type { Purchase } from './purchase.js';

// Порты — интерфейсы, от которых зависит прикладной слой (DIP).
// Они маленькие и разделены по назначению (ISP): чтение и запись инвентаря,
// создание платежа и проверка подписи webhook — разные интерфейсы.

export interface PurchaseRepository {
  save(purchase: Purchase): Promise<void>;
  findByPaymentId(paymentId: string): Promise<Purchase | undefined>;
}

export interface InventoryReader {
  has(playerId: string, itemId: string): Promise<boolean>;
  listItemIds(playerId: string): Promise<string[]>;
}

export interface InventoryWriter {
  /** Идемпотентно по purchaseId: повторный вызов не создаёт дубликат. */
  add(playerId: string, itemId: string, purchaseId: string): Promise<void>;
}

export interface BanChecker {
  isBanned(playerId: string): Promise<boolean>;
}

export interface PaymentRequest {
  readonly purchaseId: string;
  readonly amountMinor: number;
  readonly currency: string;
}

export interface PaymentSession {
  readonly paymentId: string;
  readonly paymentUrl: string;
}

export interface PaymentGateway {
  createPayment(request: PaymentRequest): Promise<PaymentSession>;
}

export interface WebhookVerifier {
  verify(rawBody: string, signature: string): boolean;
}

export interface PaymentConfirmed {
  readonly type: 'payment.confirmed';
  readonly purchaseId: string;
  readonly playerId: string;
  readonly itemId: string;
}

export interface EventPublisher {
  publish(event: PaymentConfirmed): Promise<void>;
}
