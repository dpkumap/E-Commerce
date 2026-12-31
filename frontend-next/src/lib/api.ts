import type {
  AddressLabel,
  AddressesResponse,
  AuthResponse,
  CartResponse,
  CartSyncResponse,
  CatalogSortMode,
  ChangePasswordResponse,
  CheckoutResponse,
  Order,
  OrdersListResponse,
  PaginatedCatalogResponse,
  Product,
  ProductCategory,
  ProfileResponse,
  SearchSuggestionsResponse,
  SemanticSearchResponse,
  ShippingAddress,
  VerifyPaymentResponse,
  WishlistMutationResponse,
  WishlistResponse,
  WishlistSyncResponse,
} from './types';

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:5000';
  return raw.replace(/\/+$/, '');
}

export function getProductGallery(product: {
  image: string;
  images?: string[];
}): string[] {
  const raw =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : [];
  const clean: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const trimmed = typeof item === 'string' ? item.trim() : '';
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
    if (clean.length >= 6) break;
  }
  return clean;
}

export class ApiError extends Error {
  readonly status: number;
  readonly retryAfterSec?: number;

  constructor(message: string, status: number, retryAfterSec?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  headers?: Record<string, string>;
  timeoutMs?: number;
  cache?: RequestCache;
  signal?: AbortSignal;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const json = (await response.json()) as { message?: string | string[]; error?: string };
    if (Array.isArray(json.message) && json.message.length > 0) {
      return json.message.join('. ');
    }
    if (typeof json.message === 'string' && json.message.trim()) {
      return json.message;
    }
    if (typeof json.error === 'string' && json.error.trim()) {
      return json.error;
    }
  } catch {
    // Response was not JSON.
  }
  return `Request failed with status ${response.status}`;
}

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: Record<string, string> = {
    ...(options.headers ?? {}),
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const controller = new AbortController();
  const timeout = options.timeoutMs ?? 12_000;
  const timer = setTimeout(() => controller.abort(), timeout);

  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener('abort', () => controller.abort(), {
        once: true,
      });
    }
  }

  try {
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: options.cache ?? 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      const retryHeader = response.headers.get('Retry-After');
      const retryAfterSec = retryHeader ? Number(retryHeader) : undefined;
      const message = await parseErrorMessage(response);
      throw new ApiError(
        message,
        response.status,
        Number.isFinite(retryAfterSec) ? retryAfterSec : undefined,
      );
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function safeServerFetch<T>(
  path: string,
  fallback: T,
  timeoutMs = 5_000,
): Promise<{ data: T; unavailable: boolean }> {
  try {
    const data = await apiFetch<T>(path, { timeoutMs, cache: 'no-store' });
    return { data, unavailable: false };
  } catch {
    return { data: fallback, unavailable: true };
  }
}

// --- Products ---
export const fetchProducts = (category?: ProductCategory) =>
  apiFetch<Product[]>(
    category ? `/api/products?category=${category}` : '/api/products',
  );

export const fetchProductsByIds = (ids: number[]) => {
  const uniqueIds = Array.from(
    new Set(ids.filter((id) => Number.isInteger(id) && id > 0)),
  ).slice(0, 50);
  if (uniqueIds.length === 0) {
    return Promise.resolve<Product[]>([]);
  }
  return apiFetch<Product[]>(`/api/products?ids=${uniqueIds.join(',')}`);
};

export interface CatalogFetchParams {
  category?: ProductCategory;
  available?: boolean;
  sort?: CatalogSortMode;
  page?: number;
  limit?: number;
}

function buildCatalogQuery(params: CatalogFetchParams): string {
  const sp = new URLSearchParams();
  if (params.category) sp.set('category', params.category);
  if (typeof params.available === 'boolean') {
    sp.set('available', String(params.available));
  }
  if (params.sort) sp.set('sort', params.sort);
  if (params.page !== undefined) sp.set('page', String(params.page));
  if (params.limit !== undefined) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return qs ? `/api/products/catalog?${qs}` : '/api/products/catalog';
}

export const fetchCatalogPage = (params: CatalogFetchParams) =>
  apiFetch<PaginatedCatalogResponse>(buildCatalogQuery(params));

export const safeServerFetchCatalog = (params: CatalogFetchParams) =>
  safeServerFetch<PaginatedCatalogResponse>(buildCatalogQuery(params), {
    items: [],
    page: params.page ?? 1,
    limit: params.limit ?? 12,
    total: 0,
    totalPages: 0,
    hasMore: false,
    minPrice: null,
  });

export const fetchNewCollections = () =>
  safeServerFetch<Product[]>('/api/products/new-collections', []);

export const fetchPopularInMen = () =>
  safeServerFetch<Product[]>('/api/products/popular/men', []);

export const fetchProductById = (id: number) =>
  safeServerFetch<Product | null>(`/api/products/${id}`, null);

export const semanticSearchProducts = (params: {
  q: string;
  category?: ProductCategory;
  minPrice?: number;
  maxPrice?: number;
  limit?: number;
  inStockOnly?: boolean;
}) => {
  const sp = new URLSearchParams();
  sp.set('q', params.q);
  if (params.category) sp.set('category', params.category);
  if (params.minPrice !== undefined) sp.set('minPrice', String(params.minPrice));
  if (params.maxPrice !== undefined) sp.set('maxPrice', String(params.maxPrice));
  if (params.limit !== undefined) sp.set('limit', String(params.limit));
  if (params.inStockOnly !== undefined) {
    sp.set('inStockOnly', String(params.inStockOnly));
  }
  return apiFetch<SemanticSearchResponse>(
    `/api/products/semantic-search?${sp.toString()}`,
    { timeoutMs: 20_000 },
  );
};

export const fetchSearchSuggestions = (q: string, signal?: AbortSignal) => {
  const sp = new URLSearchParams();
  sp.set('q', q);
  return apiFetch<SearchSuggestionsResponse>(
    `/api/products/suggestions?${sp.toString()}`,
    { signal, timeoutMs: 5_000 },
  );
};

// --- Auth ---
export const signupRequest = (payload: {
  name: string;
  email: string;
  password: string;
}) =>
  apiFetch<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: payload,
  });

export const loginRequest = (payload: { email: string; password: string }) =>
  apiFetch<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
  });

export const loginWithGoogleRequest = (credential: string) =>
  apiFetch<AuthResponse>('/api/auth/google', {
    method: 'POST',
    body: { credential },
  });

export const fetchMe = (token: string) =>
  apiFetch<ProfileResponse>('/api/auth/me', { token });

export const updateProfile = (
  token: string,
  payload: { name?: string; phone?: string },
) =>
  apiFetch<ProfileResponse>('/api/auth/me', {
    method: 'PATCH',
    body: payload,
    token,
  });

export const changePassword = (
  token: string,
  payload: { currentPassword: string; newPassword: string },
) =>
  apiFetch<ChangePasswordResponse>('/api/auth/password', {
    method: 'PATCH',
    body: payload,
    token,
  });

export const logoutAllDevices = (token: string) =>
  apiFetch<{ success: boolean }>('/api/auth/logout-all', {
    method: 'POST',
    token,
  });

export interface AddressInput {
  label?: AddressLabel;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault?: boolean;
}

export const getAddresses = (token: string) =>
  apiFetch<AddressesResponse>('/api/auth/me/addresses', { token });

export const createAddress = (token: string, payload: AddressInput) =>
  apiFetch<AddressesResponse>('/api/auth/me/addresses', {
    method: 'POST',
    body: payload,
    token,
  });

export const updateAddress = (
  token: string,
  addressId: string,
  payload: Partial<AddressInput>,
) =>
  apiFetch<AddressesResponse>(`/api/auth/me/addresses/${addressId}`, {
    method: 'PATCH',
    body: payload,
    token,
  });

export const deleteAddress = (token: string, addressId: string) =>
  apiFetch<AddressesResponse>(`/api/auth/me/addresses/${addressId}`, {
    method: 'DELETE',
    token,
  });

// --- Cart ---
export const fetchCart = (token: string) =>
  apiFetch<CartResponse>('/api/cart', { token });

export const addCartItem = (
  token: string,
  payload: { productId: number; size?: string; quantity?: number },
) =>
  apiFetch<CartResponse>('/api/cart/items', {
    method: 'POST',
    body: payload,
    token,
  });

export const syncCartItems = (
  token: string,
  payload: {
    items?: Array<{ productId: number; size?: string; quantity: number }>;
    cartItems?: Record<string, number>;
  },
) =>
  apiFetch<CartSyncResponse>('/api/cart/sync', {
    method: 'POST',
    body: payload,
    token,
  });

export const removeCartItem = (
  token: string,
  cartKey: string,
  decrement = false,
) =>
  apiFetch<CartResponse>(
    `/api/cart/items/${encodeURIComponent(cartKey)}${decrement ? '?decrement=true' : ''}`,
    {
      method: 'DELETE',
      token,
    },
  );

// --- Orders ---
export const checkoutOrder = (
  token: string,
  payload: {
    shippingAddress: ShippingAddress;
    items?: Array<{ productId: number; size?: string; quantity: number }>;
  },
  idempotencyKey: string,
) =>
  apiFetch<CheckoutResponse>('/api/orders/checkout', {
    method: 'POST',
    body: payload,
    token,
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
    timeoutMs: 20_000,
  });

export const verifyOrderPayment = (
  token: string,
  payload: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  },
) =>
  apiFetch<VerifyPaymentResponse>('/api/orders/verify', {
    method: 'POST',
    body: payload,
    token,
  });

export const fetchMyOrders = (token: string, page = 1, limit = 10) =>
  apiFetch<OrdersListResponse>(`/api/orders/my?page=${page}&limit=${limit}`, {
    token,
  });

export const fetchOrderById = (token: string, orderId: string) =>
  apiFetch<Order>(`/api/orders/${orderId}`, { token });

export const cancelOrderById = (token: string, orderId: string) =>
  apiFetch<{ success: boolean; order: Order }>(`/api/orders/${orderId}/cancel`, {
    method: 'POST',
    token,
  });

// --- Wishlist ---
export const getWishlist = (token: string) =>
  apiFetch<WishlistResponse>('/api/wishlist', { token });

export const addToWishlist = (token: string, productId: number) =>
  apiFetch<WishlistMutationResponse>('/api/wishlist/items', {
    method: 'POST',
    body: { productId },
    token,
  });

export const removeFromWishlist = (token: string, productId: number) =>
  apiFetch<WishlistMutationResponse>(`/api/wishlist/items/${productId}`, {
    method: 'DELETE',
    token,
  });

export const syncWishlist = (token: string, productIds: number[]) =>
  apiFetch<WishlistSyncResponse>('/api/wishlist/sync', {
    method: 'POST',
    body: { productIds },
    token,
  });
