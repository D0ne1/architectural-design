import { DomainError } from '../domain/errors.js';
import type { Item, ItemCatalog } from '../domain/item.js';
import type {
  EventPublisher, InventoryReader, InventoryWriter, PaymentGateway, PurchaseRepository,
} from '../domain/ports.js';
import type { PurchasePolicy } from '../domain/purchase-policy.js';
import { Purchase } from '../domain/purchase.js';

export interface ShopDeps {
  catalog: ItemCatalog;
  purchases: PurchaseRepository;
  inventory: InventoryWriter;
  ownedItems: InventoryReader;
  payments: PaymentGateway;
  events: EventPublisher;
  policies: readonly PurchasePolicy[];
  newId: () => string;
  now: () => Date;
}

export interface StartPurchaseResult {
  purchaseId: string;
  paymentUrl: string;
}

export type PaymentOutcome = 'succeeded' | 'declined';

/**
 * Прикладной сервис (SRP): только оркестрация сценария «купить предмет».
 * Правила состояния лежат в Purchase, правила допуска — в PurchasePolicy,
 * HTTP — в контроллере, хранение — в репозиториях.
 *
 * YAGNI: возвраты, корзина, промокоды и конвертация валют не реализованы —
 * их нет в ФТ-05.
 */
export class ShopService {
  constructor(private readonly d: ShopDeps) {}

  /** Каталог для витрины магазина. */
  listItems(): readonly Item[] {
    return this.d.catalog.list();
  }

  /** Идентификаторы предметов, которыми уже владеет игрок. */
  listOwned(playerId: string): Promise<string[]> {
    return this.d.ownedItems.listItemIds(playerId);
  }

  async startPurchase(playerId: string, itemId: string): Promise<StartPurchaseResult> {
    const item = this.d.catalog.find(itemId);
    if (!item) throw new DomainError('ITEM_NOT_FOUND', `Предмет ${itemId} не найден`);

    for (const policy of this.d.policies) await policy.check({ playerId, item });

    const purchase = Purchase.create(this.d.newId(), playerId, item, this.d.now());
    await this.d.purchases.save(purchase);

    try {
      const session = await this.d.payments.createPayment({
        purchaseId: purchase.id,
        amountMinor: purchase.amountMinor,
        currency: purchase.currency,
      });
      purchase.attachPayment(session.paymentId);
      await this.d.purchases.save(purchase);
      return { purchaseId: purchase.id, paymentUrl: session.paymentUrl };
    } catch (err) {
      purchase.markFailed();
      await this.d.purchases.save(purchase);
      if (err instanceof DomainError) throw err;
      throw new DomainError('PAYMENT_UNAVAILABLE', 'Платёжный провайдер недоступен');
    }
  }

  /** Обработка webhook: идемпотентна — повторное уведомление ничего не дублирует. */
  async confirmPayment(paymentId: string, outcome: PaymentOutcome): Promise<void> {
    const purchase = await this.d.purchases.findByPaymentId(paymentId);
    if (!purchase) throw new DomainError('PURCHASE_NOT_FOUND', `Платёж ${paymentId} не найден`);

    if (outcome === 'declined') {
      purchase.markFailed();
      await this.d.purchases.save(purchase);
      return;
    }
    if (purchase.status === 'PAID') return; // повторный webhook

    // Сначала выдаём предмет (операция идемпотентна по purchaseId), затем фиксируем
    // оплату: при сбое между шагами повторный webhook безопасно завершит операцию.
    await this.d.inventory.add(purchase.playerId, purchase.itemId, purchase.id);
    purchase.markPaid();
    await this.d.purchases.save(purchase);
    await this.d.events.publish({
      type: 'payment.confirmed',
      purchaseId: purchase.id,
      playerId: purchase.playerId,
      itemId: purchase.itemId,
    });
  }
}
