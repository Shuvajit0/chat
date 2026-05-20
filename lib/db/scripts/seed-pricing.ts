import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/schema";

/**
 * Seed the database with default pricing plans and AI models
 * Run: npx ts-node lib/db/scripts/seed-pricing.ts
 */

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const db = drizzle(pool, { schema });

  console.log("Starting database seeding...");

  try {
    // Clear existing data (optional)
    // await db.delete(schema.subscriptionPlans);
    // await db.delete(schema.aiModels);

    // Insert subscription plans
    const plans = [
      {
        id: "plan_free",
        name: "Free",
        description: "Perfect for testing and small projects",
        monthlyPrice: "0.00",
        monthlyCredits: 5000, // $5 worth
        maxRequestsPerDay: 100,
        allowedModels: ["gpt-4-mini", "claude-3-haiku", "gemini-1.5-flash"],
        features: [
          "5,000 monthly credits",
          "Limited model access",
          "Basic support",
          "Usage tracking",
        ],
        isActive: true,
      },
      {
        id: "plan_pro",
        name: "Pro",
        description: "For professional users and small teams",
        monthlyPrice: "29.00",
        monthlyCredits: 1000000, // $1,000 worth
        maxRequestsPerDay: 10000,
        allowedModels: [
          "gpt-4-turbo",
          "claude-3-sonnet",
          "gemini-1.5-pro",
          "command-r-v1",
          "gpt-4-mini",
          "claude-3-haiku",
          "gemini-1.5-flash",
        ],
        features: [
          "1,000,000 monthly credits",
          "Full model access",
          "Priority support",
          "Advanced analytics",
          "API access",
          "Webhook integrations",
        ],
        isActive: true,
      },
      {
        id: "plan_enterprise",
        name: "Enterprise",
        description: "For large-scale deployments",
        monthlyPrice: "299.00",
        monthlyCredits: 10000000, // $10,000 worth
        maxRequestsPerDay: 100000,
        allowedModels: [
          "gpt-4-turbo",
          "gpt-4",
          "claude-3-opus",
          "claude-3-sonnet",
          "gemini-1.5-pro",
          "command-r-v1",
          "gpt-4-mini",
          "claude-3-haiku",
          "gemini-1.5-flash",
        ],
        features: [
          "10,000,000 monthly credits",
          "Full model access including latest",
          "24/7 dedicated support",
          "Custom rate limits",
          "Advanced analytics",
          "API access",
          "Webhook integrations",
          "Custom SLA",
          "On-premises deployment option",
        ],
        isActive: true,
      },
    ];

    for (const plan of plans) {
      await db
        .insert(schema.subscriptionPlans)
        .values({
          id: plan.id,
          name: plan.name,
          description: plan.description,
          monthlyPrice: plan.monthlyPrice,
          monthlyCredits: plan.monthlyCredits,
          maxRequestsPerDay: plan.maxRequestsPerDay,
          allowedModels: plan.allowedModels,
          features: plan.features,
          isActive: plan.isActive,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoNothing();
    }

    console.log("✅ Subscription plans inserted");

    // Insert AI models
    const models = [
      {
        id: "gpt-4-turbo",
        name: "GPT-4 Turbo",
        provider: "openai",
        modelId: "gpt-4-turbo",
        inputCostPer1kTokens: "0.01",
        outputCostPer1kTokens: "0.03",
        costPer1kTokens: "0.02",
        isActive: true,
      },
      {
        id: "gpt-4",
        name: "GPT-4",
        provider: "openai",
        modelId: "gpt-4",
        inputCostPer1kTokens: "0.03",
        outputCostPer1kTokens: "0.06",
        costPer1kTokens: "0.045",
        isActive: true,
      },
      {
        id: "gpt-4-mini",
        name: "GPT-4 Mini",
        provider: "openai",
        modelId: "gpt-4-mini",
        inputCostPer1kTokens: "0.00015",
        outputCostPer1kTokens: "0.0006",
        costPer1kTokens: "0.00038",
        isActive: true,
      },
      {
        id: "claude-3-opus",
        name: "Claude 3 Opus",
        provider: "anthropic",
        modelId: "claude-3-opus-20240229",
        inputCostPer1kTokens: "0.015",
        outputCostPer1kTokens: "0.075",
        costPer1kTokens: "0.045",
        isActive: true,
      },
      {
        id: "claude-3-sonnet",
        name: "Claude 3 Sonnet",
        provider: "anthropic",
        modelId: "claude-3-sonnet-20240229",
        inputCostPer1kTokens: "0.003",
        outputCostPer1kTokens: "0.015",
        costPer1kTokens: "0.009",
        isActive: true,
      },
      {
        id: "claude-3-haiku",
        name: "Claude 3 Haiku",
        provider: "anthropic",
        modelId: "claude-3-haiku-20240307",
        inputCostPer1kTokens: "0.00025",
        outputCostPer1kTokens: "0.00125",
        costPer1kTokens: "0.000625",
        isActive: true,
      },
      {
        id: "gemini-1.5-pro",
        name: "Gemini 1.5 Pro",
        provider: "google",
        modelId: "gemini-1.5-pro",
        inputCostPer1kTokens: "0.0035",
        outputCostPer1kTokens: "0.0105",
        costPer1kTokens: "0.007",
        isActive: true,
      },
      {
        id: "gemini-1.5-flash",
        name: "Gemini 1.5 Flash",
        provider: "google",
        modelId: "gemini-1.5-flash",
        inputCostPer1kTokens: "0.000075",
        outputCostPer1kTokens: "0.0003",
        costPer1kTokens: "0.0001875",
        isActive: true,
      },
      {
        id: "command-r-v1",
        name: "Command R v1",
        provider: "cohere",
        modelId: "command-r-v1",
        inputCostPer1kTokens: "0.0005",
        outputCostPer1kTokens: "0.0015",
        costPer1kTokens: "0.001",
        isActive: true,
      },
    ];

    for (const model of models) {
      await db
        .insert(schema.aiModels)
        .values({
          id: model.id,
          name: model.name,
          provider: model.provider,
          modelId: model.modelId,
          inputCostPer1kTokens: model.inputCostPer1kTokens,
          outputCostPer1kTokens: model.outputCostPer1kTokens,
          costPer1kTokens: model.costPer1kTokens,
          isActive: model.isActive,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoNothing();
    }

    console.log("✅ AI models inserted");

    console.log("✅ Database seeding completed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Error seeding database:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
