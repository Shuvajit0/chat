import { logger } from "./logger";

interface EnvConfig {
  NODE_ENV?: "development" | "production" | "test";
  PORT?: string;
  DATABASE_URL?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  OPENAI_API_KEY?: string;
  GOOGLE_API_KEY?: string;
  COHERE_API_KEY?: string;
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validate environment variables for production
 */
export function validateEnvironment(): ValidationResult {
  const result: ValidationResult = {
    valid: true,
    errors: [],
    warnings: [],
  };

  // Required environment variables
  const required: (keyof EnvConfig)[] = [
    "PORT",
    "DATABASE_URL",
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
  ];

  for (const key of required) {
    if (!process.env[key]) {
      result.errors.push(`Missing required environment variable: ${key}`);
      result.valid = false;
    }
  }

  // Validate PORT
  if (process.env.PORT) {
    const port = Number(process.env.PORT);
    if (isNaN(port) || port <= 0 || port > 65535) {
      result.errors.push(`Invalid PORT value: ${process.env.PORT}`);
      result.valid = false;
    }
  }

  // Validate DATABASE_URL
  if (process.env.DATABASE_URL) {
    if (!process.env.DATABASE_URL.startsWith("postgresql://")) {
      result.warnings.push("DATABASE_URL should use postgresql:// protocol");
    }
  }

  // Validate URLs
  const urlEnvs = ["SUPABASE_URL"];
  for (const key of urlEnvs) {
    if (process.env[key]) {
      try {
        new URL(process.env[key]!);
      } catch (e) {
        result.errors.push(`Invalid URL format for ${key}`);
        result.valid = false;
      }
    }
  }

  // Validate NODE_ENV
  const validEnvs = ["development", "production", "test"];
  const nodeEnv = process.env.NODE_ENV || "development";
  if (!validEnvs.includes(nodeEnv)) {
    result.warnings.push(
      `NODE_ENV="${nodeEnv}" is not recommended. Use one of: ${validEnvs.join(", ")}`,
    );
  }

  // Check for API keys in development
  if (nodeEnv === "production") {
    const apiKeyVars = [
      "ANTHROPIC_API_KEY",
      "OPENAI_API_KEY",
      "GOOGLE_API_KEY",
      "COHERE_API_KEY",
    ];

    // At least one API key should be configured
    const hasApiKey = apiKeyVars.some((key) => process.env[key]);
    if (!hasApiKey) {
      result.warnings.push(
        "No AI provider API keys configured. Some features may not work.",
      );
    }
  }

  return result;
}

/**
 * Log environment validation results
 */
export function logValidationResults(result: ValidationResult) {
  if (result.errors.length > 0) {
    logger.error("Environment validation FAILED");
    result.errors.forEach((error) => {
      logger.error(`  ❌ ${error}`);
    });
  }

  if (result.warnings.length > 0) {
    logger.warn("Environment validation WARNINGS");
    result.warnings.forEach((warning) => {
      logger.warn(`  ⚠️  ${warning}`);
    });
  }

  if (result.valid && result.warnings.length === 0) {
    logger.info("✅ Environment validation passed");
  }
}

/**
 * Check if running in production
 */
export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Get a required environment variable
 */
export function getRequiredEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Required environment variable not found: ${key}`);
  }
  return value;
}

/**
 * Get an optional environment variable with default
 */
export function getOptionalEnv(key: string, defaultValue: string = ""): string {
  return process.env[key] || defaultValue;
}

/**
 * Mask sensitive values in logs
 */
export function maskSensitiveValue(value: string, showChars: number = 4): string {
  if (value.length <= showChars) {
    return "*".repeat(value.length);
  }
  return value.substring(0, showChars) + "*".repeat(value.length - showChars);
}

/**
 * Validate and get database connection config
 */
export function getDatabaseConfig() {
  const url = getRequiredEnv("DATABASE_URL");

  try {
    const urlObj = new URL(url);
    return {
      connectionString: url,
      host: urlObj.hostname,
      port: parseInt(urlObj.port || "5432"),
      database: urlObj.pathname.slice(1),
      user: urlObj.username,
      password: urlObj.password,
    };
  } catch (error) {
    throw new Error(`Invalid DATABASE_URL format: ${error}`);
  }
}
