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

  // Reserved for Milestones 2 & 3 (optional in Milestone 1)
  GEMINI_API_KEY: Joi.string().allow('').optional(),
  REDIS_URL: Joi.string().allow('').optional(),
});
