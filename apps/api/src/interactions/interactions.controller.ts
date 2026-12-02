import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { IsObject, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DataStoreService } from '../store/data-store.service';
import { InteractionsService } from './interactions.service';

class CreateInteractionDto {
  @IsString()
  courseId!: string;

  @IsString()
  event!: string; // view|wishlist|enroll|start_lesson|finish_lesson|rate|reco_click

  @IsObject()
  @IsOptional()
  meta?: Record<string, any>;
}

@Controller('interactions')
export class InteractionsController {
  constructor(
    private readonly store: DataStoreService,
    private readonly interactionsService: InteractionsService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Req() req: any, @Body() dto: CreateInteractionDto) {
    await this.store.recordInteraction(req.user.sub, dto.courseId, dto.event, dto.meta);
    return { ok: true };
  }

  @Get('export')
  exportData() {
    return this.store.exportForRecommender();
  }

  @Post('sync-reco')
  syncReco() {
    return this.interactionsService.syncToRecommender();
  }
}
