/**
 * Application configuration and constants
 */

export const CONFIG = {
  // Server
  SERVER: {
    DEFAULT_PORT: 3001,
    NODE_ENV: process.env.NODE_ENV || "development",
    IS_PRODUCTION: process.env.NODE_ENV === "production",
  },

  // Rate limiting
  RATE_LIMIT: {
    WINDOW_MS: 60 * 1000, // 1 minute
    MAX_REQUESTS_PER_MINUTE: 60,
    MAX_REQUESTS_PER_HOUR: 3000,
  },

  // Billing
  BILLING: {
    FREE_PLAN_ID: "plan_free",
    PRO_PLAN_ID: "plan_pro",
    ENTERPRISE_PLAN_ID: "plan_enterprise",
    CREDITS_PER_DOLLAR: 1000, // 1 credit = $0.001
    MIN_CREDITS_FOR_API_CALL: 1,
  },

  // API Configuration
  API: {
    TIMEOUT_MS: 30000, // 30 seconds
    MAX_PAYLOAD_SIZE: "10mb",
    API_VERSION: "v1",
  },

  // Default Models
  DEFAULT_MODELS: {
    ANTHROPIC: "claude-3-sonnet",
    OPENAI: "gpt-4-turbo",
    GOOGLE: "gemini-1.5-pro",
    COHERE: "command-r-v1",
  },

  // Feature Flags
  FEATURES: {
    ENABLE_RATE_LIMITING: true,
    ENABLE_CREDIT_TRACKING: true,
    ENABLE_USAGE_LOGGING: true,
    ENABLE_ERROR_TRACKING: process.env.NODE_ENV === "production",
  },

  // Security
  SECURITY: {
    ENABLE_CORS: true,
    ENABLE_HELMET: process.env.NODE_ENV === "production",
    ENABLE_REQUEST_LOGGING: true,
    MAX_REQUEST_SIZE: "10mb",
  },

  // Database
  DATABASE: {
    POOL_SIZE: parseInt(process.env.DB_POOL_SIZE || "10"),
    IDLE_TIMEOUT_MS: 30000,
    CONNECTION_TIMEOUT_MS: 5000,
  },

  // Logging
  LOGGING: {
    LEVEL: process.env.LOG_LEVEL || "info",
    FORMAT: process.env.LOG_FORMAT || "json",
    INCLUDE_STACK_TRACE: process.env.NODE_ENV !== "production",
  },

  // Cache
  CACHE: {
    ENABLED: true,
    DEFAULT_TTL_MS: 5 * 60 * 1000, // 5 minutes
    MODEL_LIST_TTL_MS: 60 * 60 * 1000, // 1 hour
  },

  // Error Handling
  ERROR_HANDLING: {
    INCLUDE_ERROR_DETAILS: process.env.NODE_ENV !== "production",
    LOG_STACK_TRACES: true,
    SEND_ERROR_NOTIFICATIONS: process.env.NODE_ENV === "production",
  },
} as const;

/**
 * HTTP Status Codes
 */
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYMENT_REQUIRED: 402,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

/**
 * Error Messages
 */
export const ERROR_MESSAGES = {
  INVALID_REQUEST: "Invalid request",
  MISSING_REQUIRED_FIELD: "Missing required field",
  UNAUTHORIZED: "Unauthorized",
  FORBIDDEN: "Forbidden",
  NOT_FOUND: "Not found",
  CONFLICT: "Conflict",
  INSUFFICIENT_CREDITS: "Insufficient credits for this operation",
  RATE_LIMIT_EXCEEDED: "Too many requests, please try again later",
  INTERNAL_ERROR: "Internal server error",
  DATABASE_ERROR: "Database error",
  INVALID_TOKEN: "Invalid or expired token",
  API_ERROR: "Error communicating with external API",
  VALIDATION_FAILED: "Validation failed",
} as const;

/**
 * Success Messages
 */
export const SUCCESS_MESSAGES = {
  OPERATION_SUCCESSFUL: "Operation successful",
  CREATED: "Resource created successfully",
  UPDATED: "Resource updated successfully",
  DELETED: "Resource deleted successfully",
} as const;

/**
 * Default Pagination
 */
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

/**
 * Model Provider Names
 */
export const PROVIDERS = {
  ANTHROPIC: "anthropic",
  OPENAI: "openai",
  GOOGLE: "google",
  COHERE: "cohere",
  HUGGINGFACE: "huggingface",
} as const;

/**
 * Validate that required config values are set
 */
export function validateConfig(): void {
  const requiredEnvVars = [
    "DATABASE_URL",
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
  ];

  const missing = requiredEnvVars.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`,
    );
  }
}
