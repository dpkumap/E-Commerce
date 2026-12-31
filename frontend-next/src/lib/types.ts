export type ProductCategory = 'men' | 'women' | 'kid';

export type SizeType =
  | 'alpha'
  | 'numeric'
  | 'footwear'
  | 'kids'
  | 'one-size'
  | 'none';

export interface ProductVariant {
  size: string;
  stock: number;
  sku?: string;
}

export interface Product {
  _id?: string;
  id: number;
  name: string;
  image: string;
  images?: string[];
  category: ProductCategory;
  new_price: number;
  old_price: number;
  date?: string;
  available: boolean;
  description?: string;
  tags?: string[];
  stock: number;
  sizeType?: SizeType;
  variants?: ProductVariant[];
  score?: number | null;
}

export type CatalogSortMode = 'newest' | 'price-asc' | 'price-desc';

export interface PaginatedCatalogResponse {
  items: Product[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
  minPrice: number | null;
}

export interface SemanticSearchAppliedFilters {
  category?: ProductCategory;
  minPrice?: number;
  maxPrice?: number;
}

export interface SemanticSearchResponse {
  query: string;
  count: number;
  appliedFilters?: SemanticSearchAppliedFilters;
  results: Product[];
}

export interface SearchSuggestionItem {
  label: string;
  query: string;
  category?: ProductCategory;
}

export interface SearchSuggestionProduct {
  id: number;
  name: string;
  category: ProductCategory;
  image: string;
  new_price: number;
}

export interface SearchSuggestionsResponse {
  suggestions: SearchSuggestionItem[];
  products: SearchSuggestionProduct[];
}

export type UserRole = 'user' | 'admin';

export type AuthProvider = 'local' | 'google' | 'both';

export type AddressLabel = 'Home' | 'Work' | 'Other';

export interface SavedAddress {
  id: string;
  label: AddressLabel;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
  authProvider?: AuthProvider;
  createdAt?: string;
  addresses?: SavedAddress[];
  wishlistCount?: number;
}

export interface AuthResponse {
  success: boolean;
  token: string;
  user: AuthUser;
}

export interface ProfileResponse {
  success: boolean;
  user: AuthUser;
}

export interface ChangePasswordResponse {
  success: boolean;
  token: string;
  message: string;
}

export interface AddressesResponse {
  success: boolean;
  addresses: SavedAddress[];
}

export interface WishlistProduct {
  id: number;
  name: string;
  image: string;
  category: ProductCategory;
  new_price: number;
  old_price: number;
  stock: number;
  available: boolean;
}

export interface WishlistResponse {
  success: boolean;
  productIds: number[];
  items: WishlistProduct[];
}

export interface WishlistMutationResponse {
  success: boolean;
  productIds: number[];
}

export interface WishlistSyncResponse extends WishlistResponse {
  skippedCount: number;
}

export interface EnrichedCartLine {
  cartKey: string;
  productId: number;
  size?: string;
  sku?: string;
  name: string;
  image: string;
  category: string;
  quantity: number;
  unitPrice: number;
  availableStock: number;
  lineSubtotal: number;
  available: boolean;
}

export interface CartResponse {
  success: boolean;
  cartItems: Record<string, number>;
  items?: EnrichedCartLine[];
}

export interface CartSyncResponse extends CartResponse {
  skipped?: string[];
  clamped?: string[];
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

export interface OrderItemSnapshot {
  productId: number;
  size?: string;
  sku?: string;
  name: string;
  image: string;
  category: ProductCategory;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'expired'
  | 'refunded';

export type OrderStockState = 'reserved' | 'deducted' | 'released';

export interface Order {
  _id: string;
  orderNumber: string;
  userId: string;
  items: OrderItemSnapshot[];
  currency: string;
  subtotal: number;
  totalAmount: number;
  amountInPaise: number;
  shippingAddress: ShippingAddress;
  status: OrderStatus;
  stockState: OrderStockState;
  paymentProvider: string;
  providerOrderId?: string;
  providerPaymentId?: string;
  paidAt?: string;
  failureReason?: string;
  expiresAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CheckoutPaymentPayload {
  provider: string;
  keyId: string | null;
  orderId: string;
  amount: number;
  currency: string;
}

export interface CheckoutResponse {
  order: Order;
  payment: CheckoutPaymentPayload | null;
}

export interface VerifyPaymentResponse {
  success: boolean;
  order: Order;
}

export interface OrdersListResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  orders: Order[];
}

export interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

export interface ChatSourceSummary {
  id: number;
  name: string;
  image: string;
  category: string;
  new_price: number;
  old_price: number;
  stock: number;
  score: number | null;
}

export interface ChatDoneEvent {
  cached: boolean;
  model: string;
  productCount: number;
}
