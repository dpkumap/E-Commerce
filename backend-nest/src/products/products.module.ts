import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EmbeddingsModule } from '../embeddings/embeddings.module';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { Counter, CounterSchema } from './schemas/counter.schema';
import { Product, ProductSchema } from './schemas/product.schema';

@Module({
  imports: [
    EmbeddingsModule,
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: Counter.name, schema: CounterSchema },
    ]),
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [MongooseModule, ProductsService],
})
export class ProductsModule {}
