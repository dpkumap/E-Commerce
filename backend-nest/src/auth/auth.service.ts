import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { OAuth2Client, TokenPayload } from 'google-auth-library';
import { Model, Types } from 'mongoose';
import {
  AuthenticatedUser,
  JwtPayload,
} from '../common/interfaces/auth.interface';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { SavedAddress, User, UserDocument } from './schemas/user.schema';

const BCRYPT_SALT_ROUNDS = 10;
const MAX_SAVED_ADDRESSES = 10;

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

  private normalizePhone(raw: string): string {
    return raw.trim().replace(/[\s-]+/g, '');
  }

  private serializeAddresses(addresses?: SavedAddress[]) {
    if (!Array.isArray(addresses)) {
      return [];
    }
    return addresses.map((addr) => ({
      id: addr._id ? addr._id.toString() : '',
      label: addr.label ?? 'Home',
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      ...(addr.line2 ? { line2: addr.line2 } : {}),
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      isDefault: Boolean(addr.isDefault),
    }));
  }

  private serializeUser(user: UserDocument) {
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      ...(user.phone ? { phone: user.phone } : {}),
      ...(user.avatar ? { avatar: user.avatar } : {}),
      authProvider: user.authProvider ?? 'local',
      createdAt: (user.createdAt ?? user.date)?.toISOString?.() ?? undefined,
      addresses: this.serializeAddresses(user.addresses),
      wishlistCount: Array.isArray(user.wishlist) ? user.wishlist.length : 0,
    };
  }

  private assertValidObjectId(id: string): void {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid address ID');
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
      tokenVersion: 0,
      addresses: [],
      cartItems: new Map<string, number>(),
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userModel
      .findOne({ email: normalizedEmail })
      .select('+password +tokenVersion');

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
      const byGoogleId = await this.userModel
        .findOne({ googleId })
        .select('+tokenVersion');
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
        .select('+password +googleId +tokenVersion');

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
        tokenVersion: 0,
        addresses: [],
        cartItems: new Map<string, number>(),
      });
    };

    try {
      const user = await resolveOrCreate();
      return this.buildAuthResponse(user);
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        // Concurrent first-time Google sign-in race: retry lookup once.
        const retried = await this.userModel
          .findOne({
            $or: [{ googleId }, { email: normalizedEmail }],
          })
          .select('+tokenVersion');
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

  async getProfile(user: AuthenticatedUser) {
    const doc = await this.userModel.findById(user.userId);
    if (!doc) {
      throw new NotFoundException('User account not found');
    }
    return {
      success: true,
      user: this.serializeUser(doc),
    };
  }

  async updateProfile(user: AuthenticatedUser, dto: UpdateProfileDto) {
    const doc = await this.userModel.findById(user.userId);
    if (!doc) {
      throw new NotFoundException('User account not found');
    }

    if (dto.name !== undefined) {
      doc.name = dto.name.trim();
    }
    if (dto.phone !== undefined) {
      doc.phone = dto.phone === '' ? undefined : this.normalizePhone(dto.phone);
    }

    await doc.save();
    return {
      success: true,
      user: this.serializeUser(doc),
    };
  }

  async changePassword(user: AuthenticatedUser, dto: ChangePasswordDto) {
    const doc = await this.userModel
      .findById(user.userId)
      .select('+password +tokenVersion');
    if (!doc) {
      throw new NotFoundException('User account not found');
    }

    if (!doc.password) {
      throw new BadRequestException(
        'This account uses Google Sign-In and does not have a password set.',
      );
    }

    const isCurrentValid = await bcrypt.compare(
      dto.currentPassword,
      doc.password,
    );
    if (!isCurrentValid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        'New password must be different from your current password.',
      );
    }

    doc.password = await bcrypt.hash(dto.newPassword, BCRYPT_SALT_ROUNDS);
    doc.tokenVersion = (doc.tokenVersion ?? 0) + 1;
    await doc.save();

    const token = await this.signUserToken(doc);
    return {
      success: true,
      token,
      message: 'Password updated. Other sessions have been signed out.',
    };
  }

  async logoutAll(user: AuthenticatedUser) {
    await this.userModel.updateOne(
      { _id: user.userId },
      { $inc: { tokenVersion: 1 } },
    );
    return { success: true };
  }

  async getAddresses(user: AuthenticatedUser) {
    const doc = await this.userModel.findById(user.userId).select('addresses');
    if (!doc) {
      throw new NotFoundException('User account not found');
    }
    return {
      success: true,
      addresses: this.serializeAddresses(doc.addresses),
    };
  }

  async createAddress(user: AuthenticatedUser, dto: CreateAddressDto) {
    const doc = await this.userModel.findById(user.userId);
    if (!doc) {
      throw new NotFoundException('User account not found');
    }

    const current = Array.isArray(doc.addresses) ? doc.addresses : [];
    if (current.length >= MAX_SAVED_ADDRESSES) {
      throw new BadRequestException(
        `You can save up to ${MAX_SAVED_ADDRESSES} addresses.`,
      );
    }

    const shouldBeDefault = current.length === 0 || dto.isDefault === true;
    if (shouldBeDefault) {
      for (const addr of current) {
        addr.isDefault = false;
      }
    }

    current.push({
      label: dto.label ?? 'Home',
      fullName: dto.fullName.trim(),
      phone: this.normalizePhone(dto.phone),
      line1: dto.line1.trim(),
      ...(dto.line2?.trim() ? { line2: dto.line2.trim() } : {}),
      city: dto.city.trim(),
      state: dto.state.trim(),
      postalCode: dto.postalCode.trim(),
      isDefault: shouldBeDefault,
    });

    doc.addresses = current;
    await doc.save();

    return {
      success: true,
      addresses: this.serializeAddresses(doc.addresses),
    };
  }

  async updateAddress(
    user: AuthenticatedUser,
    addressId: string,
    dto: UpdateAddressDto,
  ) {
    this.assertValidObjectId(addressId);

    const doc = await this.userModel.findById(user.userId);
    if (!doc) {
      throw new NotFoundException('User account not found');
    }

    const target = doc.addresses.find(
      (addr) => addr._id?.toString() === addressId,
    );
    if (!target) {
      throw new NotFoundException('Address not found');
    }

    if (dto.label !== undefined) target.label = dto.label;
    if (dto.fullName !== undefined) target.fullName = dto.fullName.trim();
    if (dto.phone !== undefined) target.phone = this.normalizePhone(dto.phone);
    if (dto.line1 !== undefined) target.line1 = dto.line1.trim();
    if (dto.line2 !== undefined) {
      target.line2 = dto.line2.trim() ? dto.line2.trim() : undefined;
    }
    if (dto.city !== undefined) target.city = dto.city.trim();
    if (dto.state !== undefined) target.state = dto.state.trim();
    if (dto.postalCode !== undefined) target.postalCode = dto.postalCode.trim();

    if (dto.isDefault === true) {
      for (const addr of doc.addresses) {
        addr.isDefault = addr._id?.toString() === addressId;
      }
    }

    await doc.save();

    return {
      success: true,
      addresses: this.serializeAddresses(doc.addresses),
    };
  }

  async deleteAddress(user: AuthenticatedUser, addressId: string) {
    this.assertValidObjectId(addressId);

    const doc = await this.userModel.findById(user.userId);
    if (!doc) {
      throw new NotFoundException('User account not found');
    }

    const index = doc.addresses.findIndex(
      (addr) => addr._id?.toString() === addressId,
    );
    if (index === -1) {
      throw new NotFoundException('Address not found');
    }

    const wasDefault = Boolean(doc.addresses[index].isDefault);
    doc.addresses.splice(index, 1);

    if (wasDefault && doc.addresses.length > 0) {
      for (const addr of doc.addresses) {
        addr.isDefault = false;
      }
      doc.addresses[doc.addresses.length - 1].isDefault = true;
    }

    await doc.save();

    return {
      success: true,
      addresses: this.serializeAddresses(doc.addresses),
    };
  }

  private async signUserToken(user: UserDocument): Promise<string> {
    const payload: JwtPayload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      tv: user.tokenVersion ?? 0,
    };
    return this.jwtService.signAsync(payload);
  }

  private async buildAuthResponse(user: UserDocument) {
    const token = await this.signUserToken(user);

    return {
      success: true,
      token,
      user: this.serializeUser(user),
    };
  }
}
