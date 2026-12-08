import type { BanChecker } from '../domain/ports.js';

export class InMemoryBanChecker implements BanChecker {
  constructor(private readonly banned: ReadonlySet<string> = new Set()) {}

  async isBanned(playerId: string): Promise<boolean> {
    return this.banned.has(playerId);
  }
}
