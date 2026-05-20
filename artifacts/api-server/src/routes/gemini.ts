import { Router } from "express";
import type { Request, Response } from "express";
import { deductCredits, checkUserCredits, calculateCost } from "../lib/billing";
import { logger } from "../lib/logger";

const router = Router();

interface AuthRequest extends Request {
  userId?: string;
}

router.post("/gemini/v1/messages", async (req: AuthRequest, res: Response) => {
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
    const model = body.model || "gemini-1.5-pro";

    // Check if user has enough credits
    const estimatedTokens = Math.ceil(
      JSON.stringify(body.contents).length / 4,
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

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const upstream = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const responseData = await upstream.json();

    if (upstream.status === 200) {
      // Calculate usage from response
      const usage = responseData.usageMetadata;

      if (usage) {
        const actualCost = await calculateCost(model, {
          inputTokens: usage.promptTokenCount,
          outputTokens: usage.candidatesTokenCount,
        });

        await deductCredits(
          userId,
          actualCost.creditsUsed,
          model,
          req.body.session_id || null,
          usage.promptTokenCount,
          usage.candidatesTokenCount,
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
      responseData.error?.message || "Unknown error",
    );

    res.status(upstream.status).json(responseData);
  } catch (err: any) {
    logger.error(err, "Error calling Gemini API");
    if (!res.headersSent) {
      res.status(502).json({ error: "Failed to reach Gemini API" });
    }
  }
});

export default router;
