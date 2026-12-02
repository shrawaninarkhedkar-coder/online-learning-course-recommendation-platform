import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { IsArray, IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { DataStoreService } from '../store/data-store.service';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}

class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;

  @IsString()
  @MinLength(2)
  name!: string;
}

class UpdateGoalsDto {
  @IsString()
  @IsOptional()
  targetRole?: string;

  @IsArray()
  @IsString({ each: true })
  targetSkills!: string[];
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly store: DataStoreService,
  ) {}

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto.email, dto.password, dto.name);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: any) {
    return this.authService.getProfile(req.user.sub);
  }

  @Patch('goals')
  @UseGuards(JwtAuthGuard)
  updateGoals(@Req() req: any, @Body() dto: UpdateGoalsDto) {
    return this.store.updateUserGoals(req.user.sub, dto.targetRole || 'Custom Goal', dto.targetSkills);
  }
}
