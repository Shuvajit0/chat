import { Router, type Request, Response } from "express";
import { getUserSubscription, getPlanDetails, calculateCost } from "../lib/billing";
import { supabase } from "../lib/supabase";
import { logger } from "../lib/logger";

const router = Router();

interface AuthRequest extends Request {
  userId?: string;
}

// Get user's current subscription and credit info
router.get("/billing/subscription", async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    
    const subscription = await getUserSubscription(userId);
    
    if (!subscription) {
      res.status(404).json({ error: "No subscription found" });
      return;
    }
    
    const plan = await getPlanDetails(subscription.planId);
    
    res.json({
      subscription: {
        id: subscription.id,
        planId: subscription.planId,
        planName: plan?.name,
        currentCredits: subscription.currentCredits,
        monthlyCredits: plan?.monthlyCredits,
        creditsUsedThisMonth: subscription.creditsUsedThisMonth,
        status: subscription.status,
        createdAt: subscription.createdAt,
        updatedAt: subscription.updatedAt,
      },
      plan: {
        name: plan?.name,
        monthlyPrice: plan?.monthlyPrice,
        monthlyCredits: plan?.monthlyCredits,
        maxRequestsPerDay: plan?.maxRequestsPerDay,
        features: plan?.features,
      },
    });
  } catch (error) {
    logger.error(error, "Error fetching subscription");
    res.status(500).json({ error: "Failed to fetch subscription" });
  }
});

// Get usage stats for the current month
router.get("/billing/usage", async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    
    const { data: usageLogs, error } = await supabase
      .from("api_usage_log")
      .select("*")
      .eq("user_id", userId)
      .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
    
    if (error) {
      logger.error(error, "Error fetching usage logs");
      res.status(500).json({ error: "Failed to fetch usage" });
      return;
    }
    
    const totalTokens = (usageLogs || []).reduce(
      (sum: number, log: any) => sum + log.input_tokens + log.output_tokens,
      0,
    );
    
    const totalCost = (usageLogs || []).reduce(
      (sum: number, log: any) => sum + parseFloat(log.total_cost),
      0,
    );
    
    const byModel = (usageLogs || []).reduce((acc: any, log: any) => {
      if (!acc[log.model_id]) {
        acc[log.model_id] = { calls: 0, tokens: 0, cost: 0 };
      }
      acc[log.model_id].calls += 1;
      acc[log.model_id].tokens += log.input_tokens + log.output_tokens;
      acc[log.model_id].cost += parseFloat(log.total_cost);
      return acc;
    }, {});
    
    res.json({
      totalLogs: usageLogs?.length || 0,
      totalTokens,
      totalCost: totalCost.toFixed(6),
      byModel,
      recentUsage: (usageLogs || []).slice(-10).reverse(),
    });
  } catch (error) {
    logger.error(error, "Error calculating usage");
    res.status(500).json({ error: "Failed to calculate usage" });
  }
});

// Get all available subscription plans
router.get("/billing/plans", async (_req: Request, res: Response) => {
  try {
    const { data: plans, error } = await supabase
      .from("subscription_plans")
      .select("*")
      .eq("is_active", true)
      .order("monthly_price", { ascending: true });
    
    if (error) {
      logger.error(error, "Error fetching plans");
      res.status(500).json({ error: "Failed to fetch plans" });
      return;
    }
    
    res.json({ plans });
  } catch (error) {
    logger.error(error, "Error fetching subscription plans");
    res.status(500).json({ error: "Failed to fetch subscription plans" });
  }
});

// Get available AI models
router.get("/billing/models", async (_req: Request, res: Response) => {
  try {
    const { data: models, error } = await supabase
      .from("ai_models")
      .select("*")
      .eq("is_active", true)
      .order("cost_per_1k_tokens", { ascending: true });
    
    if (error) {
      logger.error(error, "Error fetching models");
      res.status(500).json({ error: "Failed to fetch models" });
      return;
    }
    
    res.json({ models });
  } catch (error) {
    logger.error(error, "Error fetching AI models");
    res.status(500).json({ error: "Failed to fetch AI models" });
  }
});

// Upgrade subscription plan
router.post("/billing/upgrade", async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    const { planId } = req.body;
    
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    
    if (!planId) {
      res.status(400).json({ error: "Plan ID is required" });
      return;
    }
    
    // Get plan details
    const { data: plan, error: planError } = await supabase
      .from("subscription_plans")
      .select("*")
      .eq("id", planId)
      .single();
    
    if (planError || !plan) {
      res.status(404).json({ error: "Plan not found" });
      return;
    }
    
    // Update subscription
    const { error: updateError } = await supabase
      .from("user_subscriptions")
      .update({
        plan_id: planId,
        current_credits: plan.monthly_credits,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId);
    
    if (updateError) {
      logger.error(updateError, "Error upgrading subscription");
      res.status(500).json({ error: "Failed to upgrade subscription" });
      return;
    }
    
    res.json({
      success: true,
      message: "Subscription upgraded successfully",
      plan: {
        name: plan.name,
        monthlyPrice: plan.monthly_price,
        monthlyCredits: plan.monthly_credits,
      },
    });
  } catch (error) {
    logger.error(error, "Error upgrading subscription");
    res.status(500).json({ error: "Failed to upgrade subscription" });
  }
});

export default router;
