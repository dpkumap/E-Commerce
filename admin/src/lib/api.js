const TOKEN_KEY = 'crownmode_admin_token';

export function getApiBaseUrl() {
  const envUrl = import.meta.env.VITE_API_URL;
  if (typeof envUrl === 'string' && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (import.meta.env.DEV) {
    return 'http://localhost:5000';
  }
  throw new Error(
    'VITE_API_URL is not configured. Set VITE_API_URL in your environment before building.',
  );
}

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function parseErrorMessage(response) {
  try {
    const data = await response.json();
    if (Array.isArray(data?.message) && data.message.length > 0) {
      return data.message.join('. ');
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message;
    }
    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Non-JSON body.
  }
  return `Request failed with status ${response.status}`;
}

export async function apiFetch(path, options = {}) {
  const {
    method = 'GET',
    body,
    auth = true,
    isFormData = false,
    skipUnauthorizedRedirect = false,
  } = options;

  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = {};

  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(url, {
    method,
    headers,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    if (
      (response.status === 401 || response.status === 403) &&
      !skipUnauthorizedRedirect &&
      typeof unauthorizedHandler === 'function'
    ) {
      unauthorizedHandler();
    }
    throw new ApiError(message, response.status);
  }

  return response.json();
}

// --- Auth ---
export function loginAdmin(email, password) {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
    skipUnauthorizedRedirect: true,
  });
}

export function fetchMe() {
  return apiFetch('/api/auth/me', {
    auth: true,
    skipUnauthorizedRedirect: true,
  });
}

// --- Uploads ---
export async function uploadProductImage(file) {
  const formData = new FormData();
  formData.append('product', file);
  const res = await apiFetch('/api/upload', {
    method: 'POST',
    body: formData,
    isFormData: true,
  });
  const imageUrl = res?.secure_url || res?.url;
  if (!imageUrl) {
    throw new Error('Upload succeeded but no image URL was returned.');
  }
  return imageUrl;
}

export async function uploadProductImages(files) {
  const formData = new FormData();
  for (const file of files) {
    formData.append('images', file);
  }
  const res = await apiFetch('/api/upload/multiple', {
    method: 'POST',
    body: formData,
    isFormData: true,
  });
  if (!Array.isArray(res?.image_urls) || res.image_urls.length === 0) {
    throw new Error('Upload succeeded but no image URLs were returned.');
  }
  return res.image_urls;
}

// --- Products ---
export function fetchProducts(category = '') {
  const suffix = category ? `?category=${encodeURIComponent(category)}` : '';
  return apiFetch(`/api/products${suffix}`, { auth: false });
}

export function createProduct(payload) {
  return apiFetch('/api/products', {
    method: 'POST',
    body: payload,
  });
}

export function updateProduct(id, payload) {
  return apiFetch(`/api/products/${id}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteProduct(id) {
  return apiFetch(`/api/products/${id}`, {
    method: 'DELETE',
  });
}

// --- Orders ---
export function fetchOrders({ page = 1, limit = 15, status = '' } = {}) {
  const sp = new URLSearchParams();
  sp.set('page', String(page));
  sp.set('limit', String(limit));
  if (status) sp.set('status', status);
  return apiFetch(`/api/orders?${sp.toString()}`);
}

export function expireStaleOrders() {
  return apiFetch('/api/orders/admin/expire-stale', {
    method: 'POST',
  });
}
