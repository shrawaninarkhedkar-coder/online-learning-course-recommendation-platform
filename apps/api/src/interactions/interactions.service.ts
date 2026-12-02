import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DataStoreService } from '../store/data-store.service';

@Injectable()
export class InteractionsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(InteractionsService.name);
  private syncTimer: NodeJS.Timeout | null = null;

  constructor(private readonly store: DataStoreService) {}

  onModuleInit() {
    // Sync initial catalog + interactions to recommender after startup, then periodically (hourly/nightly job)
    setTimeout(() => {
      this.syncToRecommender().catch(() => undefined);
    }, 1500);
    this.syncTimer = setInterval(() => {
      this.syncToRecommender().catch(() => undefined);
    }, 6 * 60 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.syncTimer) clearInterval(this.syncTimer);
  }

  async syncToRecommender() {
    const recoUrl = process.env.RECO_URL || 'http://localhost:8000';
    const payload = await this.store.exportForRecommender();
    try {
      const res = await fetch(`${recoUrl}/_load`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const body = await res.json();
        this.logger.log(`Synced ${body.courses} courses & ${body.events} events to FastAPI recommender`);
        return { ok: true, ...body };
      }
      return { ok: false, status: res.status };
    } catch (err) {
      this.logger.warn(`Recommender sync skipped (${(err as Error).message})`);
      return { ok: false, reason: 'recommender_unreachable' };
    }
  }
}
