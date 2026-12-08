export type ItemKind = 'skill' | 'gear';

export interface Item {
  readonly id: string;
  readonly name: string;
  readonly kind: ItemKind;
  /** Цена в минимальных единицах валюты (копейки, центы) — без дробных чисел. */
  readonly priceMinor: number;
  readonly currency: string;
  /** Можно ли купить предмет повторно (расходники — да, навыки — нет). */
  readonly repeatable: boolean;
}

/** Узкий интерфейс: сервису нужен только поиск по id (ISP). */
export interface ItemCatalog {
  find(itemId: string): Item | undefined;
  list(): readonly Item[];
}
