import { randomUUID } from 'node:crypto';
import { ShopController } from './controllers/shop.controller.js';
import { AlreadyOwnedPolicy, PlayerNotBannedPolicy } from './domain/purchase-policy.js';
import type { PaymentGateway } from './domain/ports.js';
import { InMemoryBanChecker } from './integrations/in-memory-ban-checker.js';
import { FakePaymentGateway } from './integrations/fake-payment.gateway.js';
import { HmacWebhookVerifier } from './integrations/hmac-webhook.verifier.js';
import { InMemoryEventPublisher } from './integrations/event-publisher.js';
import { LoggingPaymentGateway } from './integrations/logging-payment.gateway.js';
import { InMemoryInventoryRepository } from './repositories/inventory.repository.js';
import { InMemoryPurchaseRepository } from './repositories/purchase.repository.js';
import { DEFAULT_ITEMS, StaticItemCatalog } from './repositories/static-catalog.js';
import { ShopService } from './services/shop.service.js';

export interface AppOptions {
  webhookSecret?: string;
  bannedPlayers?: string[];
  payments?: PaymentGateway;
}

/**
 * Корень композиции (DIP): единственное место, где конкретные классы
 * связываются с интерфейсами. Остальной код знает только порты.
 */
export function createApp(options: AppOptions = {}) {
  const inventory = new InMemoryInventoryRepository();
  const events = new InMemoryEventPublisher();
  const verifier = new HmacWebhookVerifier(options.webhookSecret ?? 'dev-secret');
  const fakePayments = new FakePaymentGateway();
  const payments = options.payments ?? new LoggingPaymentGateway(fakePayments);

  const shop = new ShopService({
    catalog: new StaticItemCatalog(DEFAULT_ITEMS),
    purchases: new InMemoryPurchaseRepository(),
    inventory,
    ownedItems: inventory,
    payments,
    events,
    policies: [
      new PlayerNotBannedPolicy(new InMemoryBanChecker(new Set(options.bannedPlayers ?? []))),
      new AlreadyOwnedPolicy(inventory),
    ],
    newId: randomUUID,
    now: () => new Date(),
  });

  return { controller: new ShopController(shop, verifier), verifier, inventory, events, fakePayments };
}
