# Лабораторная работа №3. Принципы проектирования на уровне методов и классов

## Титульный блок

| Поле | Значение |
|---|---|
| **Учащийся** | Панфилов Даниил Сергеевич |
| **Группа** | РИС-23-4 |
| **Вариант** | №20 — Браузерная MMORPG от первого лица |
| **Ссылка на работу №1** | [LAB_1_REPORT.md](../Lab%20Work%20%E2%84%961/docs/LAB_1_REPORT.md) |
| **Ссылка на работу №2** | [LAB_2_REPORT.md](../Lab%20Work%20%E2%84%962/LAB_2_REPORT.md) |
| **Хранилище** | [ссылка на GitHub](https://github.com/D0ne1/architectural-design/tree/main/Lab%20Work%20%E2%84%961) |
| **Выбранный вариант использования** | ВИ-05 [ФТ-05] Купить навык / снаряжение (в ЛР №1: `UC-05 [FR-05]`) |

**Тема:** Использование принципов проектирования на уровне методов и классов.

**Цель:** Получить опыт проектирования и реализации модулей с использованием принципов KISS, YAGNI, DRY, SOLID и других.

---

## Краткое описание выбранного варианта использования

Игрок выбирает навык или снаряжение, система проверяет, что покупка допустима, создаёт платёж у внешнего провайдера, а после подписанного webhook выдаёт предмет в инвентарь и публикует событие. Сценарий выбран потому, что в нём больше всего деловой логики: правила допуска, жизненный цикл покупки, внешняя интеграция, идемпотентность и событие. Он напрямую даёт доход компании (NFR-04 из ЛР №1). В нём участвуют компоненты контейнера Platform API: ShopController, ShopService, Purchase, PurchasePolicy, репозитории, PaymentClient и EventPublisher.

Весь код лежит в этой папке (`src/`, `test/`) и написан на TypeScript без веб-фреймворка. Контроллер получает запрос в виде обычного объекта, поэтому сценарий проверяется тестами без запуска сервера.

### Запуск и проверка

```bash
npm install
npm test        # сборка tsc + 12 тестов (node:test)
npm start       # сервер + витрина магазина на http://localhost:3000
```

После `npm start` откройте в браузере **http://localhost:3000**: это учебная витрина магазина (`public/index.html`). Можно купить предмет, нажать «Оплатить (песочница)» или «Отклонить платёж», повторно отправить webhook и увидеть ошибку 409 при повторной покупке. Внизу страницы виден журнал всех запросов и ответов, который удобно показывать на защите. Кнопки оплаты вызывают служебный маршрут `/dev/pay`, который заменяет платёжного провайдера и сам подписывает webhook.

Тот же сценарий можно вызвать из консоли (подпись webhook считается как HMAC-SHA256 от тела с секретом `dev-secret`):

```bash
curl -X POST localhost:3000/shop/purchases -H 'x-player-id: p1' -d '{"itemId":"skill-sprint"}'
# 201 {"purchaseId":"…","paymentUrl":"https://pay.example.test/checkout/pay_1?order=…"}
```

Результат `npm test`: **12 тестов, 12 успешно** (успешная покупка, идемпотентность webhook, повторная покупка, неверная подпись, отклонённый платёж, неизвестный предмет, бан, недоступный провайдер, неверное тело, витрина и инвентарь, контракт PaymentGateway для двух реализаций).

---

## Оглавление

1. [Диаграмма контейнеров](#1-диаграмма-контейнеров)
2. [Диаграмма компонентов](#2-диаграмма-компонентов)
3. [Диаграмма последовательности](#3-диаграмма-последовательности)
4. [Модель базы данных](#4-модель-базы-данных)
5. [Применение основных принципов разработки](#5-применение-основных-принципов-разработки)
6. [Дополнительные принципы разработки](#6-дополнительные-принципы-разработки)

---

## 1. Диаграмма контейнеров

Это диаграмма контейнеров из [ЛР №2](../Lab%20Work%20%E2%84%962/LAB_2_REPORT.md), на которой цветом выделен контейнер **Platform API** (Node.js / TypeScript): именно его код приведён в работе. Исходник: [`docs/c4/02-containers.puml`](./docs/c4/02-containers.puml).

![Диаграмма контейнеров](./docs/c4/02-containers.png)

Детализируется контейнер **Platform API**: в нём реализован сценарий ВИ-05.

---

## 2. Диаграмма компонентов

Диаграмма из ЛР №2 уточнена до уровня, на котором сценарий ВИ-05 реализован в коде: компонент PlatformRepository разделён на репозитории покупок и инвентаря, а доменная часть ShopService показана отдельными компонентами. Исходник: [`docs/c4/03-components.puml`](./docs/c4/03-components.puml).

![Диаграмма компонентов](./docs/c4/03-components.png)

| № | Компонент | Роль | Функциональное требование | Файл с кодом |
|---|---|---|---|---|
| [1] | `ShopController` | Контроллер | ФТ-05 | `src/server/controllers/shop.controller.ts`, `src/server/controllers/http-mapper.ts` |
| [2] | `ShopService` | Прикладная служба | ФТ-05 | `src/server/services/shop.service.ts` |
| [3] | `Purchase` | Предметная область (модель) | ФТ-05 | `src/server/domain/purchase.ts` |
| [4] | `PurchasePolicy` (`AlreadyOwnedPolicy`, `PlayerNotBannedPolicy`) | Предметная область (служба) | ФТ-05 (запрет бана — связь с ФТ-15) | `src/server/domain/purchase-policy.ts` |
| [5] | `PurchaseRepository` | Хранилище | — | `src/server/domain/ports.ts` (порт), `src/server/repositories/purchase.repository.ts` |
| [6] | `InventoryRepository` | Хранилище | ФТ-05 (выдача предмета; экипировка — ФТ-06 вне среза) | `src/server/repositories/inventory.repository.ts` |
| [7] | `ItemCatalog` | Хранилище | ФТ-05 | `src/server/domain/item.ts` (порт), `src/server/repositories/static-catalog.ts` |
| [8] | `PaymentClient` (`PaymentGateway`) | Интеграция | ФТ-05 | `src/server/integrations/fake-payment.gateway.ts`, `src/server/integrations/logging-payment.gateway.ts` |
| [9] | `WebhookVerifier` | Интеграция | ФТ-05 | `src/server/integrations/hmac-webhook.verifier.ts` |
| [10] | `EventPublisher` | События | ФТ-05 | `src/server/integrations/event-publisher.ts` |

Корень композиции — `src/server/composition.ts`, точка входа HTTP — `src/server/main.ts`.

---

## 3. Диаграмма последовательности

Показан вариант использования ВИ-05 [ФТ-05] целиком: фаза 1 — создание покупки и платежа, фаза 2 — подтверждение оплаты по webhook. Участники — компоненты и контейнеры из диаграмм выше, у каждого вызова указаны метод и параметры. Исходник: [`docs/sequence.puml`](./docs/sequence.puml).

![Диаграмма последовательности](./docs/sequence.png)

**Пояснения к сценарию:**

Клиент вызывает `POST /shop/purchases`, Gateway передаёт запрос в `ShopController`, тот вызывает `ShopService.startPurchase`. Первая точка ветвления (`alt`) — предмет не найден (404). Затем для каждого правила `PurchasePolicy.check` выполняются проверки; вторая ветка — предмет уже куплен и не повторяем (409). Если покупка допустима, создаётся `Purchase` в статусе PENDING, она сохраняется в БД, и `PaymentClient` создаёт платёж у провайдера; третья ветка — провайдер недоступен (покупка получает статус FAILED, клиенту уходит 502). Клиенту возвращается `201 {purchaseId, paymentUrl}`. После оплаты провайдер вызывает webhook: контроллер проверяет подпись (неверная — 401), сервис находит покупку и либо отклоняет её, либо игнорирует повторное уведомление, либо выдаёт предмет, переводит покупку в PAID и публикует событие `payment.confirmed` в брокер.

---

## 4. Модель базы данных

Задание не предусматривает БД, поэтому хранилище спроектировано самостоятельно: в ЛР №2 для данных платформы выбран PostgreSQL 16 (контейнер Platform DB). Реляционная модель подходит потому, что покупки и платежи требуют транзакционности и ссылочной целостности. На диаграмме 5 таблиц, нужных для ВИ-05. Исходник: [`docs/db-classes.mmd`](./docs/db-classes.mmd).

![Базы данных](./docs/db-classes.png)

```mermaid
erDiagram
    PLAYER ||--o{ PURCHASE : "совершает"
    ITEM ||--o{ PURCHASE : "покупается в"
    PURCHASE ||--o| PAYMENT : "оплачивается через"
    PURCHASE ||--o| INVENTORY_ITEM : "порождает"
    PLAYER ||--o{ INVENTORY_ITEM : "владеет"
    ITEM ||--o{ INVENTORY_ITEM : "хранится как"

    PLAYER {
        uuid id PK
        varchar email UK "NOT NULL"
        varchar display_name "NOT NULL"
        boolean is_banned "NOT NULL, по умолчанию false"
        timestamptz created_at "NOT NULL"
    }
    ITEM {
        varchar id PK "например skill-sprint"
        varchar name "NOT NULL"
        varchar kind "NOT NULL, skill или gear"
        int price_minor "NOT NULL, больше 0"
        char3 currency "NOT NULL"
        boolean repeatable "NOT NULL"
    }
    PURCHASE {
        uuid id PK
        uuid player_id FK "NOT NULL"
        varchar item_id FK "NOT NULL"
        int amount_minor "NOT NULL"
        char3 currency "NOT NULL"
        varchar status "NOT NULL, PENDING PAID FAILED"
        timestamptz created_at "NOT NULL"
    }
    PAYMENT {
        uuid id PK
        uuid purchase_id FK, UK "NOT NULL"
        varchar provider_payment_id UK "NOT NULL"
        timestamptz created_at "NOT NULL"
        timestamptz confirmed_at "NULL до подтверждения"
    }
    INVENTORY_ITEM {
        uuid id PK
        uuid player_id FK "NOT NULL"
        varchar item_id FK "NOT NULL"
        uuid purchase_id FK, UK "NOT NULL"
        timestamptz granted_at "NOT NULL"
    }
```

**Пояснения:**

Игрок и предмет связаны «многие ко многим» через `INVENTORY_ITEM` (игрок владеет многими предметами, предмет есть у многих игроков). Покупка принадлежит ровно одному игроку и ровно одному предмету (1 к 0..*). Платёж и строка инвентаря связаны с покупкой как 0..1: платёж создаётся уже после покупки, а предмет выдаётся только после оплаты. Уникальность `purchase_id` в `INVENTORY_ITEM` и `PAYMENT` гарантирует, что повторный webhook не выдаст предмет дважды. Запрет повторной покупки неповторяемых предметов проверяется правилом `AlreadyOwnedPolicy`, а не ограничением БД, потому что расходники (`repeatable = true`) можно покупать многократно.

---

## 5. Применение основных принципов разработки

### 5.1 KISS — «делай проще»

**Где:** `src/server/domain/purchase.ts`.

```typescript
// KISS: состояние покупки — обычная строка из трёх значений,
// а переходы — несколько явных проверок, без библиотек конечных автоматов.
export type PurchaseStatus = 'PENDING' | 'PAID' | 'FAILED';

  /** Возвращает false, если покупка уже оплачена (повторный webhook — не ошибка). */
  markPaid(): boolean {
    if (this._status === 'PAID') return false;
    if (this._status === 'FAILED') this.invalid('оплатить');
    this._status = 'PAID';
    return true;
  }
```

**Что даёт:** Жизненный цикл покупки читается за полминуты и не требует знать ни библиотек, ни паттерна «состояние». Недопустимые переходы запрещены явными проверками.

### 5.2 YAGNI — «не понадобится — не делай»

**Где:** сознательно не реализовано то, чего нет в ФТ-05: возвраты, корзина, промокоды, конвертация валют, SQL-репозиторий и клиент RabbitMQ. Комментарии в `src/server/services/shop.service.ts` и `src/server/repositories/purchase.repository.ts`.

```typescript
 * YAGNI: возвраты, корзина, промокоды и конвертация валют не реализованы —
 * их нет в ФТ-05.

 * YAGNI: SQL-реализация (TypeORM / PostgreSQL) не пишется, пока сценарий
 * проверяется тестами; порт позволит подключить её без правок сервиса.
```

**Что даёт:** Срез остаётся небольшим (около 700 строк вместе с тестами) и полностью проверяемым. Порты (`PurchaseRepository`, `EventPublisher`) оставляют место для настоящих реализаций, когда они понадобятся, без переделки сервиса.

### 5.3 DRY — «не повторяйся»

**Где:** `src/server/controllers/http-mapper.ts` и его использование в `shop.controller.ts`.

```typescript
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

export function toHttpResponse(err: unknown): HttpResponse { /* ... */ }
export function parseJsonObject(rawBody: string): Record<string, unknown> { /* ... */ }
export function requireString(source: Record<string, unknown>, field: string): string { /* ... */ }
```

**Что даёт:** Соответствие «ошибка → HTTP-статус», разбор JSON и проверка обязательных полей записаны один раз и используются обоими маршрутами (`/shop/purchases` и `/shop/payment-webhook`). Новый код ошибки TypeScript заставит добавить в таблицу (тип `Record<ErrorCode, number>`).

### 5.4 SRP — принцип единственной ответственности

**Где:** `controllers/shop.controller.ts` (HTTP), `services/shop.service.ts` (сценарий), `domain/purchase.ts` (правила состояния), `domain/purchase-policy.ts` (правила допуска), `repositories/*` (хранение).

```typescript
// ShopController: только HTTP — разбор, подпись, вызов сервиса, ответ
const result = await this.shop.startPurchase(playerId, itemId);
return { status: 201, body: result };

// ShopService: только оркестрация сценария
await this.d.inventory.add(purchase.playerId, purchase.itemId, purchase.id);
purchase.markPaid();
await this.d.purchases.save(purchase);
```

**Что даёт:** Каждый класс меняется по одной причине: смена формата HTTP не трогает сервис, смена правил статуса не трогает контроллер. Правила проверяются отдельными быстрыми тестами.

### 5.5 OCP — принцип открытости/закрытости

**Где:** `src/server/domain/purchase-policy.ts` и список правил в `src/server/composition.ts`.

```typescript
export interface PurchasePolicy {
  check(ctx: PurchaseContext): Promise<void>;
}

// composition.ts
policies: [
  new PlayerNotBannedPolicy(new InMemoryBanChecker(new Set(options.bannedPlayers ?? []))),
  new AlreadyOwnedPolicy(inventory),
],

// shop.service.ts — цикл не знает, какие правила в списке
for (const policy of this.d.policies) await policy.check({ playerId, item });
```

**Что даёт:** Новое правило (дневной лимит трат, возрастное ограничение) — это новый класс и одна строка в `composition.ts`; `ShopService` и существующие правила не меняются.

### 5.6 LSP — принцип подстановки Барбары Лисков

**Где:** `src/server/integrations/logging-payment.gateway.ts`, `src/server/integrations/fake-payment.gateway.ts`, тест `test/payment-gateway.contract.test.ts`.

```typescript
export class LoggingPaymentGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly log = console.log) {}

  async createPayment(request: PaymentRequest): Promise<PaymentSession> {
    const session = await this.inner.createPayment(request);
    this.log(`payment created: ${session.paymentId} …`);
    return session;
  }
}

// контрактный тест проверяет каждую реализацию одинаково
contract('FakePaymentGateway', () => new FakePaymentGateway());
contract('LoggingPaymentGateway(Fake)', () => new LoggingPaymentGateway(new FakePaymentGateway(), () => {}));
```

**Что даёт:** Декоратор не ужесточает входные условия и не ломает результат, поэтому подставляется вместо любой реализации `PaymentGateway`. Контрактный тест фиксирует это правило для будущих реализаций (HTTP-клиент настоящего провайдера должен пройти тот же тест).

### 5.7 ISP — принцип разделения интерфейсов

**Где:** `src/server/domain/ports.ts`.

```typescript
export interface InventoryReader { has(playerId: string, itemId: string): Promise<boolean>; }
export interface InventoryWriter { add(playerId: string, itemId: string, purchaseId: string): Promise<void>; }
export interface WebhookVerifier { verify(rawBody: string, signature: string): boolean; }
export interface PaymentGateway { createPayment(request: PaymentRequest): Promise<PaymentSession>; }

// AlreadyOwnedPolicy зависит только от чтения
constructor(private readonly inventory: InventoryReader) {}
// ShopDeps.inventory — только запись
inventory: InventoryWriter;
```

**Что даёт:** Политика проверки не получает права выдавать предметы, а сервис — не может случайно использовать лишние методы. Один класс `InMemoryInventoryRepository` реализует оба узких интерфейса, а проверка подписи и создание платежа не смешаны в одном «толстом» интерфейсе.

### 5.8 DIP — принцип инверсии зависимостей

**Где:** `src/server/domain/ports.ts`, `src/server/services/shop.service.ts`, `src/server/composition.ts`.

```typescript
// shop.service.ts: зависимости — только интерфейсы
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

// composition.ts: единственное место, где выбраны конкретные классы
const shop = new ShopService({ purchases: new InMemoryPurchaseRepository(), payments, events, /* … */ });
```

**Что даёт:** Сервис не импортирует ни БД, ни HTTP-клиент, ни брокер. Время и генератор идентификаторов тоже внедряются, поэтому тесты детерминированы. Замена `InMemoryPurchaseRepository` на SQL-реализацию меняет одну строку в `composition.ts`.

---

## 6. Дополнительные принципы разработки

### 6.1 BDUF — масштабное проектирование прежде всего

**Что это:** Подробное проектирование всей системы до начала разработки, по принципу «водопада».
**Применимость в проекте:** Для MMORPG с миллионной аудиторией часть решений дорого менять потом: выбор авторитативного сервера, протоколов реального времени, границ между Game Server и платформой. Но требования игры (баланс, контент, режимы) будут уточняться по мере тестов с игроками, а полная проработка всех 16 ФТ заранее заняла бы месяцы.
**Заключение:** отклоняем полный BDUF, но оставляем ограниченное проектирование фундамента (ЛР №1–2: стейкхолдеры, NFR, контейнеры), потому что дорогие к изменению решения нужно принять сразу, а детали ФТ — итерациями.

### 6.2 SoC — разделение ответственности

**Что это:** Разделение системы на части, каждая из которых отвечает за свою область интересов.
**Применимость в проекте:** На уровне архитектуры: Game Server (симуляция матча), Matchmaking (подбор), Platform API (магазин, контент), Worker (письма). На уровне кода: контроллер, сервис, домен, репозитории и интеграции в `src/server/` лежат в отдельных папках и связаны только через порты.
**Заключение:** применяем, потому что это необходимо для NFR-02 (независимое масштабирование игровых серверов и магазина) и позволяет менять платёжного провайдера или хранилище без правок бизнес-логики.

### 6.3 MVP — минимально жизнеспособный продукт

**Что это:** Версия продукта с минимальным набором функций, достаточным, чтобы проверить ценность на реальных пользователях.
**Применимость в проекте:** В ЛР №1 уже расставлены приоритеты MoSCoW. MVP — это все Must: вход, выбор карты, подбор по рейтингу, обновление рейтинга, покупка и экипировка, чат по радиусу. Турниры, режим призрака, редакторы и отчёты (Should/Could) переносятся на следующие релизы, а игровая основа для продажи (FR-17) вообще Won't. Самые большие расходы проекта — художники, поэтому в MVP достаточно небольшого набора карт и снаряжения.
**Заключение:** применяем, потому что он снижает расходы на художников до подтверждения интереса игроков и быстрее приносит доход от продаж (ФТ-05).

### 6.4 PoC — доказательство концепции

**Что это:** Небольшой эксперимент, проверяющий, что самая рискованная техническая идея вообще работает.
**Применимость в проекте:** Главные риски — частота обновлений 30 тиков/с и отклик ≤ 50 мс в браузере (NFR-01), 60 FPS в WebGL2/WebGPU на среднем ноутбуке и нагрузка в миллион одновременных игроков (NFR-02). До разработки всего Platform API нужны PoC: (1) один Game Server на Rust + браузерный клиент с одной картой и 16 ботами; (2) нагрузочный тест подбора матчей; (3) создание платежа в песочнице провайдера. Срез ВИ-05 в этой работе — PoC для платёжного сценария: он доказывает, что идемпотентный webhook и выдача предмета работают на заглушке провайдера.
**Заключение:** применяем к игровому циклу и платежам, потому что это самые дорогие по риску и по стоимости исправления решения; для остальных функций (турниры, отчёты) PoC не нужен — достаточно MVP.

---

## Чек-лист самопроверки

- [x] Диаграммы модели C4 из работы №2 присутствуют, детализируемый контейнер обозначен
- [x] Диаграмма последовательностей: действительные контейнеры и компоненты модели C4, ветвь alt
- [x] Модель базы данных: 5 сущностей, атрибуты с типами и обязательностью, связи в нотации Crow's Foot, первичные и внешние ключи
- [x] Код: сквозной срез одного варианта использования через все слои
- [x] Таблица «принцип → где → фрагмент → что даёт» заполнена для восьми принципов
- [x] По каждому дополнительному принципу — заключение с привязкой к проекту
- [x] Исходные тексты диаграмм зафиксированы в репозитории
- [x] Код собирается и запускается (`npm test`: 12 из 12)
