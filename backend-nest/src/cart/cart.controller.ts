import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../common/interfaces/auth.interface';
import { CartService } from './cart.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { SyncCartDto } from './dto/sync-cart.dto';

@Controller('cart')
@UseGuards(JwtAuthGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart(@CurrentUser() user: AuthenticatedUser) {
    return this.cartService.getCart(user.userId);
  }

  @Post('items')
  addItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddCartItemDto,
  ) {
    return this.cartService.addItem(user.userId, dto);
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  syncCart(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SyncCartDto,
  ) {
    return this.cartService.syncCart(user.userId, dto);
  }

  @Delete('items/:cartKey')
  removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cartKey') cartKey: string,
    @Query('decrement') decrement?: string,
    @Query('size') size?: string,
  ) {
    const shouldDecrement = decrement === 'true';
    return this.cartService.removeItem(
      user.userId,
      cartKey,
      shouldDecrement,
      size,
    );
  }
}
