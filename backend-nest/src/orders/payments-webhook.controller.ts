import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { OrdersService } from './orders.service';

@Controller('payments')
export class PaymentsWebhookController {
  constructor(private readonly ordersService: OrdersService) {}

  // Public endpoint verified strictly by Razorpay HMAC-SHA256 webhook signature.
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature?: string,
    @Headers('x-razorpay-event-id') eventId?: string,
  ) {
    return this.ordersService.handleRazorpayWebhook(
      req.rawBody,
      signature,
      eventId,
    );
  }
}
