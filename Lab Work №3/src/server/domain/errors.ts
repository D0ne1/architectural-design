// Доменные ошибки знают только свой код. Соответствие коду HTTP-статусу
// задаётся в одном месте — controllers/http-mapper.ts (DRY, SRP).
export type ErrorCode =
  | 'VALIDATION'
  | 'INVALID_SIGNATURE'
  | 'ITEM_NOT_FOUND'
  | 'PURCHASE_NOT_FOUND'
  | 'ALREADY_OWNED'
  | 'PLAYER_BANNED'
  | 'INVALID_TRANSITION'
  | 'PAYMENT_UNAVAILABLE';

export class DomainError extends Error {
  constructor(readonly code: ErrorCode, message: string) {
    super(message);
    this.name = 'DomainError';
  }
}
