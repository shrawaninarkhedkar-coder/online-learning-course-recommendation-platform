import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RedisService } from '../cache/redis.service';
import { DataStoreService } from '../store/data-store.service';

class CreateRatingDto {
  @IsString()
  courseId!: string;

  @IsInt()
  @Min(1)
  @Max(5)
  stars!: number;

  @IsString()
  @IsOptional()
  comment?: string;
}

@Controller('ratings')
export class RatingsController {
  constructor(
    private readonly store: DataStoreService,
    private readonly redis: RedisService,
  ) {}

  @Get('course/:courseId')
  getForCourse(@Param('courseId') courseId: string) {
    return this.store.getCourseRatings(courseId);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@Req() req: any, @Body() dto: CreateRatingDto) {
    const rating = await this.store.addRating(req.user.sub, dto.courseId, dto.stars, dto.comment);
    await this.redis.delPrefix('courses:');
    return rating;
  }
}
