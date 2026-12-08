import type { EventPublisher, PaymentConfirmed } from '../domain/ports.js';

/**
 * Реализация порта EventPublisher. В ЛР №2 событие уходит в RabbitMQ (AMQP);
 * здесь события складываются в память. YAGNI: клиент amqplib подключим,
 * когда появится Notification Worker.
 */
export class InMemoryEventPublisher implements EventPublisher {
  readonly published: PaymentConfirmed[] = [];

  async publish(event: PaymentConfirmed): Promise<void> {
    this.published.push(event);
  }
}
