import { Controller, Get, Query } from '@nestjs/common';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get('courses')
  searchCourses(
    @Query('q') q = '',
    @Query('level') level?: string,
    @Query('skill') skill?: string,
    @Query('minRating') minRating?: string,
  ) {
    return this.searchService.searchCourses({
      q,
      level,
      skill,
      minRating: minRating ? Number(minRating) : undefined,
    });
  }
}
