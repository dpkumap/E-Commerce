import { ProductCategory } from '../products/schemas/product.schema';
import { getInStockSizes } from '../products/product-variants.util';

export interface ProductEmbeddingInput {
  name: string;
  category: ProductCategory | string;
  new_price: number;
  description?: string;
  tags?: string[];
  variants?: ReadonlyArray<{ size: string; stock: number }>;
}

const CATEGORY_LABELS: Record<string, string> = {
  men: "Men's apparel",
  women: "Women's apparel",
  kid: "Kids' apparel",
};

function getPriceBand(priceInInr: number): string {
  if (priceInInr < 700) {
    return 'budget-friendly';
  }
  if (priceInInr < 1800) {
    return 'mid-range';
  }
  return 'premium';
}

export function buildProductEmbeddingText(
  product: ProductEmbeddingInput,
): string {
  const categoryLabel = CATEGORY_LABELS[product.category] ?? product.category;
  const parts: string[] = [
    `Product: ${product.name.trim()}`,
    `Category: ${categoryLabel} (${product.category})`,
    `Price: INR ${product.new_price} (${getPriceBand(product.new_price)})`,
  ];

  const description = product.description?.trim();
  if (description) {
    parts.push(`Description: ${description}`);
  }

  const cleanTags = (product.tags ?? [])
    .map((tag) => tag.trim())
    .filter(Boolean);
  if (cleanTags.length > 0) {
    parts.push(`Tags: ${cleanTags.join(', ')}`);
  }

  const inStockSizes = getInStockSizes(product.variants);
  if (inStockSizes.length > 0) {
    parts.push(`Available sizes: ${inStockSizes.join(', ')}`);
  }

  return parts.join('\n');
}
