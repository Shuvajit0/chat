import { Request, Response, NextFunction } from "express";
import { logger } from "../lib/logger";

interface RateLimitStore {
  [userId: string]: {
    count: number;
    resetTime: number;
  };
}

const store: RateLimitStore = {};
const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS = 60; // 60 requests per minute

/**
 * Rate limiting middleware to prevent abuse
 * Limits to MAX_REQUESTS per WINDOW_MS per user
 */
export function rateLimitMiddleware(
  req: Request & { userId?: string },
  res: Response,
  next: NextFunction,
) {
  const userId = req.userId;

  if (!userId) {
    next();
    return;
  }

  const now = Date.now();
  const userLimit = store[userId];

  if (!userLimit || now > userLimit.resetTime) {
    // Reset window
    store[userId] = {
      count: 1,
      resetTime: now + WINDOW_MS,
    };
    next();
    return;
  }

  if (userLimit.count >= MAX_REQUESTS) {
    logger.warn({ userId }, "Rate limit exceeded");
    res.status(429).json({
      error: "Too many requests",
      retryAfter: Math.ceil((userLimit.resetTime - now) / 1000),
    });
    return;
  }

  userLimit.count += 1;
  res.setHeader("X-RateLimit-Remaining", MAX_REQUESTS - userLimit.count);
  res.setHeader(
    "X-RateLimit-Reset",
    new Date(userLimit.resetTime).toISOString(),
  );

  next();
}

/**
 * Clean up old entries from store (run periodically)
 */
export function cleanupRateLimitStore() {
  const now = Date.now();
  Object.entries(store).forEach(([userId, data]) => {
    if (now > data.resetTime) {
      delete store[userId];
    }
  });
}

// Run cleanup every 5 minutes
setInterval(cleanupRateLimitStore, 5 * 60 * 1000);
