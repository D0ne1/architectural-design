import { DomainError } from './errors.js';
import type { Item } from './item.js';

// KISS: состояние покупки — обычная строка из трёх значений,
// а переходы — несколько явных проверок, без библиотек конечных автоматов.
export type PurchaseStatus = 'PENDING' | 'PAID' | 'FAILED';

export class Purchase {
  private constructor(
    readonly id: string,
    readonly playerId: string,
    readonly itemId: string,
    readonly amountMinor: number,
    readonly currency: string,
    readonly createdAt: Date,
    private _status: PurchaseStatus,
    private _paymentId: string | undefined,
  ) {}

  static create(id: string, playerId: string, item: Item, now: Date): Purchase {
    return new Purchase(id, playerId, item.id, item.priceMinor, item.currency, now, 'PENDING', undefined);
  }

  /** Восстановление из хранилища. */
  static restore(
    id: string, playerId: string, itemId: string, amountMinor: number,
    currency: string, createdAt: Date, status: PurchaseStatus, paymentId: string | undefined,
  ): Purchase {
    return new Purchase(id, playerId, itemId, amountMinor, currency, createdAt, status, paymentId);
  }

  get status(): PurchaseStatus { return this._status; }
  get paymentId(): string | undefined { return this._paymentId; }

  attachPayment(paymentId: string): void {
    if (this._status !== 'PENDING') this.invalid('привязать платёж');
    this._paymentId = paymentId;
  }

  /** Возвращает false, если покупка уже оплачена (повторный webhook — не ошибка). */
  markPaid(): boolean {
    if (this._status === 'PAID') return false;
    if (this._status === 'FAILED') this.invalid('оплатить');
    this._status = 'PAID';
    return true;
  }

  markFailed(): void {
    if (this._status === 'PAID') this.invalid('отклонить');
    this._status = 'FAILED';
  }

  private invalid(action: string): never {
    throw new DomainError('INVALID_TRANSITION', `Нельзя ${action} покупку ${this.id} в статусе ${this._status}`);
  }
}
