import { pgTable, text, integer, numeric, timestamp, boolean, jsonb, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// Available AI models with pricing info
export const aiModels = pgTable("ai_models", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  provider: text("provider").notNull(), // "openai", "anthropic", "google", "cohere", "huggingface"
  modelId: text("model_id").notNull(), // actual model identifier
  costPer1kTokens: numeric("cost_per_1k_tokens", { precision: 10, scale: 6 }).notNull(), // in dollars
  inputCostPer1kTokens: numeric("input_cost_per_1k_tokens", { precision: 10, scale: 6 }).notNull(),
  outputCostPer1kTokens: numeric("output_cost_per_1k_tokens", { precision: 10, scale: 6 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

// Subscription plans (Free, Pro, Enterprise)
export const subscriptionPlans = pgTable("subscription_plans", {
  id: text("id").primaryKey(),
  name: text("name").notNull(), // "Free", "Pro", "Enterprise"
  description: text("description"),
  monthlyPrice: numeric("monthly_price", { precision: 10, scale: 2 }).notNull(),
  monthlyCredits: integer("monthly_credits").notNull(), // total credits per month
  maxRequestsPerDay: integer("max_requests_per_day").notNull(),
  allowedModels: jsonb("allowed_models").notNull(), // array of model IDs allowed
  features: jsonb("features").notNull(), // array of feature strings
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

// User subscription details
export const userSubscriptions = pgTable("user_subscriptions", {
  id: text("id").primaryKey(),
  userId: varchar("user_id").notNull().unique(),
  planId: text("plan_id").notNull().references(() => subscriptionPlans.id),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  currentCredits: integer("current_credits").notNull().default(0),
  creditsUsedThisMonth: integer("credits_used_this_month").notNull().default(0),
  requestsUsedToday: integer("requests_used_today").notNull().default(0),
  lastResetDate: timestamp("last_reset_date", { withTimezone: true }).notNull().defaultNow(),
  status: text("status").notNull().default("active"), // "active", "inactive", "cancelled"
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

// Track API usage for billing
export const apiUsageLog = pgTable("api_usage_log", {
  id: text("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  modelId: text("model_id").notNull().references(() => aiModels.id),
  sessionId: text("session_id"),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  totalCost: numeric("total_cost", { precision: 10, scale: 6 }).notNull(),
  creditsUsed: integer("credits_used").notNull(),
  status: text("status").notNull(), // "success", "failed"
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Export schemas and types
export const insertAiModelSchema = createInsertSchema(aiModels).omit({ id: true });
export const insertSubscriptionPlanSchema = createInsertSchema(subscriptionPlans).omit({ id: true });
export const insertUserSubscriptionSchema = createInsertSchema(userSubscriptions).omit({ id: true });
export const insertApiUsageLogSchema = createInsertSchema(apiUsageLog).omit({ id: true });

export type AiModel = typeof aiModels.$inferSelect;
export type InsertAiModel = z.infer<typeof insertAiModelSchema>;
export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;
export type InsertSubscriptionPlan = z.infer<typeof insertSubscriptionPlanSchema>;
export type UserSubscription = typeof userSubscriptions.$inferSelect;
export type InsertUserSubscription = z.infer<typeof insertUserSubscriptionSchema>;
export type ApiUsageLog = typeof apiUsageLog.$inferSelect;
export type InsertApiUsageLog = z.infer<typeof insertApiUsageLogSchema>;
