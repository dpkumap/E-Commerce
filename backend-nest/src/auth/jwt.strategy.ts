import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { PassportStrategy } from '@nestjs/passport';
import { Model } from 'mongoose';
import { ExtractJwt, Strategy } from 'passport-jwt';
import {
  AuthenticatedUser,
  JwtPayload,
} from '../common/interfaces/auth.interface';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const user = await this.userModel
      .findById(payload.sub)
      .select('email name role +tokenVersion')
      .lean();

    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }

    // Backward-compatible: treat missing tv claim or stored tokenVersion as 0.
    const tokenTv = payload.tv ?? 0;
    const storedTv = user.tokenVersion ?? 0;
    if (tokenTv !== storedTv) {
      throw new UnauthorizedException(
        'Session has been revoked. Please sign in again.',
      );
    }

    return {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    };
  }
}
