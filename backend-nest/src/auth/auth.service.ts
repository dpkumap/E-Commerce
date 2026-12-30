import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { OAuth2Client, TokenPayload } from 'google-auth-library';
import { Model } from 'mongoose';
import {
  AuthenticatedUser,
  JwtPayload,
} from '../common/interfaces/auth.interface';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';
import { User, UserDocument } from './schemas/user.schema';

const BCRYPT_SALT_ROUNDS = 10;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly googleClientId: string;
  private readonly googleClient: OAuth2Client | null = null;

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.googleClientId = (
      this.configService.get<string>('GOOGLE_CLIENT_ID') ?? ''
    ).trim();

    if (this.googleClientId) {
      this.googleClient = new OAuth2Client(this.googleClientId);
    } else {
      this.logger.warn(
        'GOOGLE_CLIENT_ID is not configured; POST /api/auth/google will return 503 until set.',
      );
    }
  }

  private sanitizeAvatarUrl(raw?: string): string | undefined {
    if (!raw || typeof raw !== 'string') {
      return undefined;
    }
    try {
      const parsed = new URL(raw.trim());
      return parsed.protocol === 'https:' ? parsed.toString() : undefined;
    } catch {
      return undefined;
    }
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      Number((error as { code?: unknown }).code) === 11000
    );
  }

  async signup(dto: SignupDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.userModel
      .findOne({ email: normalizedEmail })
      .select('_id')
      .lean();

    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    // Role is always forced to 'user'; admins are promoted via `npm run seed:admin`.
    const user = await this.userModel.create({
      name: dto.name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      authProvider: 'local',
      role: 'user',
      cartItems: new Map<string, number>(),
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userModel
      .findOne({ email: normalizedEmail })
      .select('+password');

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.password) {
      throw new UnauthorizedException(
        'This account uses Google Sign-In. Please continue with Google.',
      );
    }

    // Strict bcrypt check — no plaintext fallback.
    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildAuthResponse(user);
  }

  async googleLogin(dto: GoogleAuthDto) {
    if (!this.googleClient || !this.googleClientId) {
      throw new ServiceUnavailableException(
        'Google Sign-In is unavailable because GOOGLE_CLIENT_ID is not configured.',
      );
    }

    let payload: TokenPayload | undefined;
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: dto.credential,
        audience: this.googleClientId,
      });
      payload = ticket.getPayload();
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Invalid token';
      this.logger.warn(`Google ID token verification failed: ${detail}`);
      throw new UnauthorizedException('Invalid or expired Google sign-in token.');
    }

    if (!payload?.sub || !payload?.email) {
      throw new UnauthorizedException(
        'Google token is missing required account information.',
      );
    }

    if (payload.email_verified !== true) {
      throw new ForbiddenException(
        'Your Google account email must be verified to sign in.',
      );
    }

    const googleId = payload.sub;
    const normalizedEmail = payload.email.trim().toLowerCase();
    const safeAvatar = this.sanitizeAvatarUrl(payload.picture);
    const fallbackName = normalizedEmail.split('@')[0] || 'CrownMode User';
    const sanitizedName = (payload.name?.trim() || fallbackName).slice(0, 80);

    const resolveOrCreate = async (): Promise<UserDocument> => {
      const byGoogleId = await this.userModel.findOne({ googleId });
      if (byGoogleId) {
        if (byGoogleId.role === 'admin') {
          throw new ForbiddenException(
            'Admin accounts must sign in with email and password.',
          );
        }
        if (safeAvatar && !byGoogleId.avatar) {
          byGoogleId.avatar = safeAvatar;
          await byGoogleId.save();
        }
        return byGoogleId;
      }

      const byEmail = await this.userModel
        .findOne({ email: normalizedEmail })
        .select('+password +googleId');

      if (byEmail) {
        if (byEmail.role === 'admin') {
          throw new ForbiddenException(
            'Admin accounts must sign in with email and password.',
          );
        }

        byEmail.googleId = googleId;
        byEmail.authProvider = byEmail.password ? 'both' : 'google';
        if (safeAvatar && !byEmail.avatar) {
          byEmail.avatar = safeAvatar;
        }
        await byEmail.save();
        return byEmail;
      }

      return this.userModel.create({
        name: sanitizedName,
        email: normalizedEmail,
        googleId,
        authProvider: 'google',
        ...(safeAvatar ? { avatar: safeAvatar } : {}),
        role: 'user',
        cartItems: new Map<string, number>(),
      });
    };

    try {
      const user = await resolveOrCreate();
      return this.buildAuthResponse(user);
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        // Concurrent first-time Google sign-in race: retry lookup once.
        const retried = await this.userModel.findOne({
          $or: [{ googleId }, { email: normalizedEmail }],
        });
        if (retried) {
          if (retried.role === 'admin') {
            throw new ForbiddenException(
              'Admin accounts must sign in with email and password.',
            );
          }
          return this.buildAuthResponse(retried);
        }
      }
      throw error;
    }
  }

  getProfile(user: AuthenticatedUser) {
    return {
      success: true,
      user: {
        id: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  private async buildAuthResponse(user: UserDocument) {
    const payload: JwtPayload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    };

    const token = await this.jwtService.signAsync(payload);

    return {
      success: true,
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}
