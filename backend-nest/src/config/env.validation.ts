import * as Joi from 'joi';

export const DEFAULT_CORS_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'https://crownmode-fe.onrender.com',
  'https://admin-panel-phi1.onrender.com',
].join(',');

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().port().default(5000),

  MONGODB_URL: Joi.string()
    .uri({ scheme: ['mongodb', 'mongodb+srv'] })
    .required(),

  JWT_SECRET: Joi.string().min(16).required(),
  JWT_EXPIRES_IN: Joi.string().default('7d'),

  CORS_ORIGINS: Joi.string().default(DEFAULT_CORS_ORIGINS),

  CLOUDINARY_CLOUD_NAME: Joi.string().required(),
  CLOUDINARY_API_KEY: Joi.string().required(),
  CLOUDINARY_SECRET_KEY: Joi.string().required(),

  // Milestone 2 & 3 AI / Search configuration (optional so boot never fails without a key)
  GEMINI_API_KEY: Joi.string().allow('').optional(),
  GEMINI_EMBEDDING_MODEL: Joi.string().default('gemini-embedding-001'),
  GEMINI_EMBEDDING_DIMENSIONS: Joi.number()
    .integer()
    .valid(768, 1536, 3072)
    .default(768),
  GEMINI_TEXT_MODEL: Joi.string().default('gemini-3.5-flash-lite'),
  ATLAS_VECTOR_INDEX_NAME: Joi.string().default('product_vector_index'),
  SEARCH_SCORE_DROP: Joi.number().min(0).max(1).default(0.025),
  SEARCH_MIN_SCORE: Joi.number().min(0).max(1).default(0.8),

  // Milestone 3 Redis, Cache & Rate Limiting (REDIS_URL optional for graceful fallback)
  REDIS_URL: Joi.alternatives()
    .try(
      Joi.string().valid(''),
      Joi.string().uri({ scheme: ['redis', 'rediss'] }),
    )
    .optional(),
  CHAT_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(15),
  CHAT_RATE_LIMIT_WINDOW_SEC: Joi.number().integer().min(1).default(60),
  CHAT_CACHE_TTL_SEC: Joi.number().integer().min(1).default(900),
  CHAT_TOP_K: Joi.number().integer().min(1).max(10).default(5),

  // Milestone 4 Payments & Orders (Razorpay keys optional at boot; endpoints return 503 if unset)
  PAYMENT_PROVIDER: Joi.string().valid('razorpay').default('razorpay'),
  RAZORPAY_KEY_ID: Joi.string().allow('').optional(),
  RAZORPAY_KEY_SECRET: Joi.string().allow('').optional(),
  RAZORPAY_WEBHOOK_SECRET: Joi.string().allow('').optional(),
  ORDER_RESERVATION_TTL_MIN: Joi.number().integer().min(1).max(1440).default(15),

  // Google Sign-In (optional at boot; POST /api/auth/google returns 503 if unset)
  GOOGLE_CLIENT_ID: Joi.string().allow('').optional(),
});
