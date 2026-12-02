import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DataStoreService } from '../store/data-store.service';

class ToggleWishlistDto {
  @IsString()
  courseId!: string;
}

@Controller('wishlists')
@UseGuards(JwtAuthGuard)
export class WishlistsController {
  constructor(private readonly store: DataStoreService) {}

  @Get()
  async list(@Req() req: any) {
    const courseIds = await this.store.getUserWishlists(req.user.sub);
    const courses = await this.store.listCourses();
    return courses.filter((c) => courseIds.includes(c.id));
  }

  @Post('toggle')
  toggle(@Req() req: any, @Body() dto: ToggleWishlistDto) {
    return this.store.toggleWishlist(req.user.sub, dto.courseId);
  }
}
