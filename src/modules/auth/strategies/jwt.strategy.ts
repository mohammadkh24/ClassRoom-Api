
import {
    Inject,
    Injectable,
    UnauthorizedException,
  } from '@nestjs/common';
  import { PassportStrategy } from '@nestjs/passport';
  import { ExtractJwt, Strategy } from 'passport-jwt';
  import type { ConfigType } from '@nestjs/config';
  import { InjectRepository } from '@nestjs/typeorm';
  import { Repository } from 'typeorm';
  
  import { JwtConfig } from 'src/config/config';
  import { User } from 'src/modules/user/entities/user.entity';
  
  @Injectable()
  export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
    constructor(
      @Inject(JwtConfig.KEY)
      jwtConfig: ConfigType<typeof JwtConfig>,
  
      @InjectRepository(User)
      private readonly userRepository: Repository<User>,
    ) {
      super({
        jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
        ignoreExpiration: false,
        secretOrKey: jwtConfig.accessTokenSecret,
      });
    }
  
    async validate(payload: { sub: string }) {
      const user = await this.userRepository.findOne({
        where: { id: payload.sub },
        select: {
          id: true,
          role: true,
        },
      });
  
      if (!user) {
        throw new UnauthorizedException();
      }
  
      return {
        userId: user.id,
        role: user.role,
      };
    }
  }
  