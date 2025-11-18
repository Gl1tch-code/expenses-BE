import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  InternalServerErrorException,
  Inject,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UsersService } from 'src/user/users.service';
import { User } from 'generated/prisma/client';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto): Promise<User> {
    const { email, password, name } = registerDto;

    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) {
      throw new ConflictException('User with this email already exists.');
    }

    try {
      const user = await this.usersService.createUser({
        email,
        password,
        name,
      });

      return { ...user, password: '', name: user.name };
    } catch (error) {
      throw new InternalServerErrorException(
        'Registration failed due to server error.',
        error,
      );
    }
  }

  async login(
    loginDto: LoginDto,
  ): Promise<{ accessToken: string; name: string | null }> {
    const { email, password } = loginDto;

    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid email.');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid password.');
    }

    const payload = {
      email: user.email,
      sub: user.id,
      name: user.name,
    };

    const accessToken = this.jwtService.sign(payload);

    const ttlSeconds = 1000 * 60 * 60 * 24;

    await this.cacheManager.set(
      `user-session:${user.id}`,
      accessToken,
      ttlSeconds,
    );
    console.log(user);

    return {
      accessToken,
      name: user.name,
    };
  }
}
