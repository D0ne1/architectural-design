import type { PurchaseRepository } from '../domain/ports.js';
import { Purchase } from '../domain/purchase.js';

/**
 * Реализация порта PurchaseRepository (компонент PlatformRepository из ЛР №2).
 * Хранит данные в памяти, повторяя таблицу purchases из docs/db-classes.
 * YAGNI: SQL-реализация (TypeORM / PostgreSQL) не пишется, пока сценарий
 * проверяется тестами; порт позволит подключить её без правок сервиса.
 */
export class InMemoryPurchaseRepository implements PurchaseRepository {
  private readonly rows = new Map<string, Purchase>();

  async save(purchase: Purchase): Promise<void> {
    // Сохраняем копию, как это сделала бы БД, а не ссылку на объект вызывающего.
    this.rows.set(
      purchase.id,
      Purchase.restore(
        purchase.id, purchase.playerId, purchase.itemId, purchase.amountMinor,
        purchase.currency, purchase.createdAt, purchase.status, purchase.paymentId,
      ),
    );
  }

  async findByPaymentId(paymentId: string): Promise<Purchase | undefined> {
    for (const row of this.rows.values()) {
      if (row.paymentId === paymentId) {
        return Purchase.restore(
          row.id, row.playerId, row.itemId, row.amountMinor,
          row.currency, row.createdAt, row.status, row.paymentId,
        );
      }
    }
    return undefined;
  }
}
