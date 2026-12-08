import { DomainError, type ErrorCode } from '../domain/errors.js';

export interface HttpRequest {
  method: string;
  path: string;
  headers: Record<string, string | undefined>;
  rawBody: string;
}

export interface HttpResponse {
  status: number;
  body: unknown;
}

// DRY: единственное место, где доменные ошибки превращаются в HTTP-ответы,
// и единственный разбор JSON-тела. Контроллер не повторяет этот код.
const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION: 400,
  INVALID_SIGNATURE: 401,
  PLAYER_BANNED: 403,
  ITEM_NOT_FOUND: 404,
  PURCHASE_NOT_FOUND: 404,
  ALREADY_OWNED: 409,
  INVALID_TRANSITION: 409,
  PAYMENT_UNAVAILABLE: 502,
};

export function toHttpResponse(err: unknown): HttpResponse {
  if (err instanceof DomainError) {
    return { status: STATUS_BY_CODE[err.code], body: { error: err.code, message: err.message } };
  }
  return { status: 500, body: { error: 'INTERNAL', message: 'Внутренняя ошибка' } };
}

export function parseJsonObject(rawBody: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(rawBody);
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch { /* падаем в ошибку валидации ниже */ }
  throw new DomainError('VALIDATION', 'Тело запроса должно быть JSON-объектом');
}

export function requireString(source: Record<string, unknown>, field: string): string {
  const value = source[field];
  if (typeof value !== 'string' || value.length === 0) {
    throw new DomainError('VALIDATION', `Поле ${field} обязательно и должно быть строкой`);
  }
  return value;
}
