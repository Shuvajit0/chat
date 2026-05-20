import { Response } from "express";
import { logger } from "./logger";

export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Validate email format
 */
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate API request body
 */
export function validateRequestBody(
  body: any,
  requiredFields: string[],
): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!body || typeof body !== "object") {
    errors.push({
      field: "body",
      message: "Request body must be a valid JSON object",
    });
    return errors;
  }

  for (const field of requiredFields) {
    if (!(field in body) || body[field] === undefined || body[field] === null) {
      errors.push({
        field,
        message: `Field "${field}" is required`,
      });
    }
  }

  return errors;
}

/**
 * Send validation error response
 */
export function sendValidationError(res: Response, errors: ValidationError[]) {
  res.status(400).json({
    error: "Validation failed",
    details: errors,
  });
}

/**
 * Validate token format (basic check)
 */
export function validateToken(token: string): boolean {
  return token && typeof token === "string" && token.length > 0;
}

/**
 * Sanitize user input to prevent XSS
 */
export function sanitizeInput(input: string): string {
  if (typeof input !== "string") return "";

  return input
    .replace(/[<>\"']/g, (char) => {
      const map: Record<string, string> = {
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#x27;",
      };
      return map[char] || char;
    })
    .trim();
}

/**
 * Validate pagination parameters
 */
export function validatePagination(page?: any, limit?: any) {
  const errors: ValidationError[] = [];

  if (page !== undefined) {
    const pageNum = parseInt(page);
    if (isNaN(pageNum) || pageNum < 1) {
      errors.push({
        field: "page",
        message: "Page must be a positive integer",
      });
    }
  }

  if (limit !== undefined) {
    const limitNum = parseInt(limit);
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      errors.push({
        field: "limit",
        message: "Limit must be between 1 and 100",
      });
    }
  }

  return errors;
}

/**
 * Wrap async route handlers with error catching
 */
export function asyncHandler(
  fn: (req: any, res: Response, next: any) => Promise<void>,
) {
  return (req: any, res: Response, next: any) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      logger.error(error, "Async handler error");
      if (!res.headersSent) {
        res.status(500).json({ error: "Internal server error" });
      }
    });
  };
}

/**
 * Validate object keys against allowed set
 */
export function validateObjectKeys(
  obj: any,
  allowedKeys: string[],
): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!obj || typeof obj !== "object") {
    return errors;
  }

  const invalidKeys = Object.keys(obj).filter(
    (key) => !allowedKeys.includes(key),
  );

  if (invalidKeys.length > 0) {
    errors.push({
      field: "body",
      message: `Invalid fields: ${invalidKeys.join(", ")}. Allowed fields: ${allowedKeys.join(", ")}`,
    });
  }

  return errors;
}

/**
 * Validate API key format
 */
export function validateApiKey(apiKey: string): boolean {
  // API keys should be strings between 20-256 characters
  return (
    typeof apiKey === "string" &&
    apiKey.length >= 20 &&
    apiKey.length <= 256
  );
}
