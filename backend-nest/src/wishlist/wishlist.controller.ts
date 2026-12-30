import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../common/interfaces/auth.interface';
import { AddWishlistItemDto, SyncWishlistDto } from './dto/wishlist.dto';
import { WishlistService } from './wishlist.service';

@Controller('wishlist')
@UseGuards(JwtAuthGuard)
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  getWishlist(@CurrentUser() user: AuthenticatedUser) {
    return this.wishlistService.getWishlist(user.userId);
  }

  @Post('items')
  @HttpCode(HttpStatus.OK)
  addItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddWishlistItemDto,
  ) {
    return this.wishlistService.addItem(user.userId, dto);
  }

  @Delete('items/:productId')
  removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', ParseIntPipe) productId: number,
  ) {
    if (productId < 1) {
      throw new BadRequestException('productId must be a positive integer');
    }
    return this.wishlistService.removeItem(user.userId, productId);
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  syncWishlist(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SyncWishlistDto,
  ) {
    return this.wishlistService.syncWishlist(user.userId, dto);
  }
}
