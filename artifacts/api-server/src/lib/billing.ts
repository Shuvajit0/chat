import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@repo/db";

let _db: any = null;

function getDb() {
  if (_db) return _db;
  
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });
  
  _db = drizzle(pool, { schema });
  return _db;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export async function calculateCost(
  modelId: string,
  usage: TokenUsage,
): Promise<{ cost: number; creditsUsed: number }> {
  const db = getDb();
  
  const models = await db.query.aiModels.findFirst({
    where: (model, { eq }) => eq(model.id, modelId),
  });
  
  if (!models) {
    throw new Error(`Model ${modelId} not found`);
  }
  
  const inputCost = (Number(models.inputCostPer1kTokens) / 1000) * usage.inputTokens;
  const outputCost = (Number(models.outputCostPer1kTokens) / 1000) * usage.outputTokens;
  const totalCost = inputCost + outputCost;
  
  // Calculate credits used (1 credit = $0.001)
  const creditsUsed = Math.ceil(totalCost * 1000);
  
  return { cost: totalCost, creditsUsed };
}

export async function checkUserCredits(
  userId: string,
  requiredCredits: number,
): Promise<boolean> {
  const db = getDb();
  
  const subscription = await db.query.userSubscriptions.findFirst({
    where: (sub, { eq }) => eq(sub.userId, userId),
  });
  
  if (!subscription) {
    return false;
  }
  
  return subscription.currentCredits >= requiredCredits;
}

export async function deductCredits(
  userId: string,
  creditsUsed: number,
  modelId: string,
  sessionId: string | null,
  inputTokens: number,
  outputTokens: number,
  status: "success" | "failed",
  errorMessage?: string,
): Promise<void> {
  const db = getDb();
  
  // Update user subscription credits
  const subscription = await db.query.userSubscriptions.findFirst({
    where: (sub, { eq }) => eq(sub.userId, userId),
  });
  
  if (!subscription) {
    throw new Error(`Subscription not found for user ${userId}`);
  }
  
  const newCredits = Math.max(0, subscription.currentCredits - creditsUsed);
  const newUsedThisMonth = subscription.creditsUsedThisMonth + creditsUsed;
  
  await db
    .update(schema.userSubscriptions)
    .set({
      currentCredits: newCredits,
      creditsUsedThisMonth: newUsedThisMonth,
      updatedAt: new Date(),
    })
    .where((sub: any) => eq(sub.id, subscription.id));
  
  // Log the API usage
  const cost = (creditsUsed / 1000).toFixed(6);
  await db.insert(schema.apiUsageLog).values({
    id: `usage_${Date.now()}_${Math.random().toString(36).substring(7)}`,
    userId,
    modelId,
    sessionId: sessionId || null,
    inputTokens,
    outputTokens,
    totalCost: cost,
    creditsUsed,
    status,
    errorMessage: errorMessage || null,
    createdAt: new Date(),
  });
}

export async function getUserSubscription(userId: string) {
  const db = getDb();
  
  return await db.query.userSubscriptions.findFirst({
    where: (sub, { eq }) => eq(sub.userId, userId),
  });
}

export async function getPlanDetails(planId: string) {
  const db = getDb();
  
  return await db.query.subscriptionPlans.findFirst({
    where: (plan, { eq }) => eq(plan.id, planId),
  });
}

export function eq(a: any, b: any) {
  return a.equals(b);
}
