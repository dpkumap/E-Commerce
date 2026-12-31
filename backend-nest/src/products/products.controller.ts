import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CatalogQueryDto } from './dto/catalog-query.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { SemanticSearchDto } from './dto/semantic-search.dto';
import { SuggestionsQueryDto } from './dto/suggestions-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(@Query() query: QueryProductsDto) {
    return this.productsService.findAll(query);
  }

  // Static routes MUST be declared before parameterized `:id` routes.
  @Get('catalog')
  findCatalog(@Query() query: CatalogQueryDto) {
    return this.productsService.findCatalogPage(query);
  }

  @Get('suggestions')
  getSuggestions(@Query() query: SuggestionsQueryDto) {
    return this.productsService.getSuggestions(query.q ?? '');
  }

  @Get('new-collections')
  findNewCollections() {
    return this.productsService.findNewCollections();
  }

  @Get('popular/men')
  findPopularInMen() {
    return this.productsService.findPopularInMen();
  }

  @Get('semantic-search')
  semanticSearch(@Query() query: SemanticSearchDto) {
    return this.productsService.semanticSearch(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.findByNumericId(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.remove(id);
  }
}
