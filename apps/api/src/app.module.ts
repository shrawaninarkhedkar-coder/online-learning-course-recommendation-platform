import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AnalyticsController } from './analytics/analytics.controller';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { RedisService } from './cache/redis.service';
import { CoursesController } from './courses/courses.controller';
import { EnrollmentsController } from './enrollments/enrollments.controller';
import { InteractionsController } from './interactions/interactions.controller';
import { InteractionsService } from './interactions/interactions.service';
import { ProgressController } from './progress/progress.controller';
import { QuizzesController } from './quizzes/quizzes.controller';
import { RatingsController } from './ratings/ratings.controller';
import { RecoController } from './reco/reco.controller';
import { SearchController } from './search/search.controller';
import { SearchService } from './search/search.service';
import { DataStoreService } from './store/data-store.service';
import { WishlistsController } from './wishlists/wishlists.controller';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'change-me-super-secret-key',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [
    AuthController,
    CoursesController,
    EnrollmentsController,
    ProgressController,
    QuizzesController,
    RatingsController,
    WishlistsController,
    SearchController,
    InteractionsController,
    RecoController,
    AnalyticsController,
  ],
  providers: [
    DataStoreService,
    RedisService,
    SearchService,
    AuthService,
    InteractionsService,
    JwtAuthGuard,
    RolesGuard,
  ],
})
export class AppModule {}
