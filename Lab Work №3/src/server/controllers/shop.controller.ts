import { DomainError } from '../domain/errors.js';
import type { WebhookVerifier } from '../domain/ports.js';
import type { ShopService } from '../services/shop.service.js';
import {
  parseJsonObject, requireString, toHttpResponse,
  type HttpRequest, type HttpResponse,
} from './http-mapper.js';

/**
 * Контроллер (SRP): разбирает HTTP-запрос, проверяет подпись webhook,
 * вызывает ShopService и формирует ответ. Бизнес-правил здесь нет.
 *
 * Идентификатор игрока приходит в заголовке x-player-id: API Gateway уже
 * проверил JWT (ЛР №2, контейнер API Gateway).
 */
export class ShopController {
  constructor(
    private readonly shop: ShopService,
    private readonly verifier: WebhookVerifier,
  ) {}

  async handle(req: HttpRequest): Promise<HttpResponse> {
    try {
      if (req.method === 'POST' && req.path === '/shop/purchases') return await this.createPurchase(req);
      if (req.method === 'POST' && req.path === '/shop/payment-webhook') return await this.paymentWebhook(req);
      if (req.method === 'GET' && req.path === '/shop/items') return { status: 200, body: this.shop.listItems() };
      if (req.method === 'GET' && req.path === '/shop/inventory') return await this.inventory(req);
      return { status: 404, body: { error: 'NOT_FOUND' } };
    } catch (err) {
      return toHttpResponse(err);
    }
  }

  private async inventory(req: HttpRequest): Promise<HttpResponse> {
    const playerId = req.headers['x-player-id'];
    if (!playerId) throw new DomainError('VALIDATION', 'Нет заголовка x-player-id');
    return { status: 200, body: { itemIds: await this.shop.listOwned(playerId) } };
  }

  private async createPurchase(req: HttpRequest): Promise<HttpResponse> {
    const playerId = req.headers['x-player-id'];
    if (!playerId) throw new DomainError('VALIDATION', 'Нет заголовка x-player-id');
    const itemId = requireString(parseJsonObject(req.rawBody), 'itemId');

    const result = await this.shop.startPurchase(playerId, itemId);
    return { status: 201, body: result };
  }

  private async paymentWebhook(req: HttpRequest): Promise<HttpResponse> {
    const signature = req.headers['x-signature'] ?? '';
    if (!this.verifier.verify(req.rawBody, signature)) {
      throw new DomainError('INVALID_SIGNATURE', 'Неверная подпись webhook');
    }
    const body = parseJsonObject(req.rawBody);
    const paymentId = requireString(body, 'paymentId');
    const status = requireString(body, 'status');
    if (status !== 'succeeded' && status !== 'declined') {
      throw new DomainError('VALIDATION', 'status должен быть succeeded или declined');
    }

    await this.shop.confirmPayment(paymentId, status);
    return { status: 200, body: { ok: true } };
  }
}
