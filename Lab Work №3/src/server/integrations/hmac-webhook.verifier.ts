import { createHmac, timingSafeEqual } from 'node:crypto';
import type { WebhookVerifier } from '../domain/ports.js';

export class HmacWebhookVerifier implements WebhookVerifier {
  constructor(private readonly secret: string) {}

  sign(rawBody: string): string {
    return createHmac('sha256', this.secret).update(rawBody).digest('hex');
  }

  verify(rawBody: string, signature: string): boolean {
    const expected = Buffer.from(this.sign(rawBody));
    const actual = Buffer.from(signature);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }
}
