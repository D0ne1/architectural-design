import { DomainError } from './errors.js';
import type { Item } from './item.js';
import type { BanChecker, InventoryReader } from './ports.js';

export interface PurchaseContext {
  readonly playerId: string;
  readonly item: Item;
}

/**
 * OCP: новое правило покупки (лимит трат, возрастное ограничение, акция)
 * добавляется новым классом и строкой в composition.ts. ShopService не меняется.
 */
export interface PurchasePolicy {
  check(ctx: PurchaseContext): Promise<void>;
}

export class AlreadyOwnedPolicy implements PurchasePolicy {
  constructor(private readonly inventory: InventoryReader) {}

  async check({ playerId, item }: PurchaseContext): Promise<void> {
    if (!item.repeatable && (await this.inventory.has(playerId, item.id))) {
      throw new DomainError('ALREADY_OWNED', `Предмет ${item.id} уже куплен`);
    }
  }
}

export class PlayerNotBannedPolicy implements PurchasePolicy {
  constructor(private readonly bans: BanChecker) {}

  async check({ playerId }: PurchaseContext): Promise<void> {
    if (await this.bans.isBanned(playerId)) {
      throw new DomainError('PLAYER_BANNED', `Игрок ${playerId} заблокирован`);
    }
  }
}
