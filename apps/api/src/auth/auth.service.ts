import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DataStoreService } from '../store/data-store.service';
import { RoleType } from '../store/types';

@Injectable()
export class AuthService {
  constructor(
    private readonly store: DataStoreService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.store.findUserByEmail(email);
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const token = this.jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      { secret: process.env.JWT_SECRET || 'change-me-super-secret-key', expiresIn: '7d' },
    );
    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        targetRole: user.targetRole,
        targetSkills: user.targetSkills,
      },
    };
  }

  async register(email: string, password: string, name: string, role?: RoleType) {
    const existing = await this.store.findUserByEmail(email);
    if (existing) throw new ConflictException('Email already registered');
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.store.createUser({ email, passwordHash, name, role: role || 'STUDENT' });
    const token = this.jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      { secret: process.env.JWT_SECRET || 'change-me-super-secret-key', expiresIn: '7d' },
    );
    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        targetRole: user.targetRole,
        targetSkills: user.targetSkills,
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this.store.findUserById(userId);
    if (!user) throw new UnauthorizedException('User not found');
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      targetRole: user.targetRole,
      targetSkills: user.targetSkills,
    };
  }
}
