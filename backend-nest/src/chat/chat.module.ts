import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProductsModule } from '../products/products.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatRateLimitGuard } from './guards/chat-rate-limit.guard';

@Module({
  imports: [AuthModule, ProductsModule],
  controllers: [ChatController],
  providers: [ChatService, ChatRateLimitGuard],
})
export class ChatModule {}
