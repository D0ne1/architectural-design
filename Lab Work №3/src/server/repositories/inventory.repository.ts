import type { InventoryReader, InventoryWriter } from '../domain/ports.js';

/** Таблица inventory_items: уникальна пара (player_id, item_id) и purchase_id. */
export class InMemoryInventoryRepository implements InventoryReader, InventoryWriter {
  private readonly byPurchase = new Map<string, { playerId: string; itemId: string }>();

  async add(playerId: string, itemId: string, purchaseId: string): Promise<void> {
    if (!this.byPurchase.has(purchaseId)) this.byPurchase.set(purchaseId, { playerId, itemId });
  }

  async listItemIds(playerId: string): Promise<string[]> {
    const ids = new Set<string>();
    for (const row of this.byPurchase.values()) if (row.playerId === playerId) ids.add(row.itemId);
    return [...ids];
  }

  async has(playerId: string, itemId: string): Promise<boolean> {
    for (const row of this.byPurchase.values()) {
      if (row.playerId === playerId && row.itemId === itemId) return true;
    }
    return false;
  }
}
