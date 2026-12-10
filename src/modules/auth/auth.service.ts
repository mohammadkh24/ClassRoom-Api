import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';

import { User } from '../user/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { authMessages } from '../../common/enums/messages.enum';
import { UserRole } from '../user/enums/user-role.enum';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto) {
    const { name, email, password } = registerDto;

    return this.userRepository.manager.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);

      await manager.query('LOCK TABLE users IN EXCLUSIVE MODE');

      const existingUser = await userRepository.findOne({
        where: { email },
      });

      if (existingUser) {
        throw new ConflictException(authMessages.EMAIL_ALREADY_EXISTS);
      }

      const usersCount = await userRepository.count();

      const passwordHash = await bcrypt.hash(password, 12);

      const user = userRepository.create({
        name,
        email,
        passwordHash,
        role: usersCount === 0 ? UserRole.ADMIN : UserRole.USER,
      });

      await userRepository.save(user);

      const accessToken = await this.jwtService.signAsync({
        sub: user.id,
      });

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        accessToken,
      };
    });
  }

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    if (!user) {
      throw new UnauthorizedException(authMessages.INVALID_CREDENTIALS);
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException(authMessages.INVALID_CREDENTIALS);
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },

      accessToken,
    };
  }

  async getProfile(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException(authMessages.INVALID_CREDENTIALS);
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      role : user.role,
      createdAt: user.createdAt,
    };
  }
}
