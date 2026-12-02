import { Controller, Get } from '@nestjs/common';
import { DataStoreService } from '../store/data-store.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly store: DataStoreService) {}

  @Get('summary')
  summary() {
    return this.store.getAnalyticsSummary();
  }
}
