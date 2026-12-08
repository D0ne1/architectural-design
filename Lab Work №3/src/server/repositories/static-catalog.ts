import type { Item, ItemCatalog } from '../domain/item.js';

export class StaticItemCatalog implements ItemCatalog {
  private readonly items: ReadonlyMap<string, Item>;

  constructor(items: readonly Item[]) {
    this.items = new Map(items.map((i) => [i.id, i]));
  }

  find(itemId: string): Item | undefined {
    return this.items.get(itemId);
  }

  list(): readonly Item[] {
    return [...this.items.values()];
  }
}

export const DEFAULT_ITEMS: readonly Item[] = [
  { id: 'skill-sprint', name: 'Навык «Рывок»', kind: 'skill', priceMinor: 49900, currency: 'RUB', repeatable: false },
  { id: 'gear-armor-1', name: 'Броня «Страж»', kind: 'gear', priceMinor: 99900, currency: 'RUB', repeatable: false },
  { id: 'gear-medkit', name: 'Аптечка', kind: 'gear', priceMinor: 9900, currency: 'RUB', repeatable: true },
];
