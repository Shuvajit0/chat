import { Router } from "express";
import type { Request, Response } from "express";
import { deductCredits, checkUserCredits, calculateCost } from "../lib/billing";
import { logger } from "../lib/logger";

const router = Router();

interface AuthRequest extends Request {
  userId?: string;
}

router.post("/cohere/v1/generate", async (req: AuthRequest, res: Response) => {
  const apiKey = req.headers["x-api-key"] as string;
  const userId = req.userId;

  if (!apiKey) {
    res.status(401).json({ error: "No API key provided" });
    return;
  }

  if (!userId) {
    res.status(401).json({ error: "User not authenticated" });
    return;
  }

  try {
    const body = req.body;
    const model = body.model || "command-r-v1";

    // Check if user has enough credits
    const estimatedTokens = Math.ceil(
      (body.prompt?.length || 0) / 4,
    );
    const estimatedCost = await calculateCost(model, {
      inputTokens: estimatedTokens,
      outputTokens: estimatedTokens,
    });

    const hasCredits = await checkUserCredits(
      userId,
      estimatedCost.creditsUsed * 2,
    );

    if (!hasCredits) {
      res.status(402).json({
        error: "Insufficient credits",
        requiredCredits: estimatedCost.creditsUsed,
      });
      return;
    }

    const upstream = await fetch("https://api.cohere.ai/v1/generate", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const responseData = await upstream.json();

    if (upstream.status === 200) {
      // Calculate usage from response
      const usage = responseData.meta?.tokens;

      if (usage) {
        const actualCost = await calculateCost(model, {
          inputTokens: usage.input_tokens || 0,
          outputTokens: usage.output_tokens || 0,
        });

        await deductCredits(
          userId,
          actualCost.creditsUsed,
          model,
          req.body.session_id || null,
          usage.input_tokens || 0,
          usage.output_tokens || 0,
          "success",
        );
      }

      res.status(200).json(responseData);
      return;
    }

    // Log error and deduct minimal credits for failed attempt
    await deductCredits(
      userId,
      1,
      model,
      req.body.session_id || null,
      0,
      0,
      "failed",
      responseData.message || "Unknown error",
    );

    res.status(upstream.status).json(responseData);
  } catch (err: any) {
    logger.error(err, "Error calling Cohere API");
    if (!res.headersSent) {
      res.status(502).json({ error: "Failed to reach Cohere API" });
    }
  }
});

export default router;
