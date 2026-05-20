import { Router } from "express";
import type { Request, Response } from "express";
import { deductCredits, checkUserCredits, calculateCost } from "../lib/billing";
import { logger } from "../lib/logger";

const router = Router();

interface AuthRequest extends Request {
  userId?: string;
}

router.post("/openai/v1/chat/completions", async (req: AuthRequest, res: Response) => {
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
    const model = body.model || "gpt-4-turbo";

    // Check if user has enough credits
    // Estimate cost before making the call
    const estimatedTokens = Math.ceil(
      JSON.stringify(body.messages).length / 4,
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

    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        accept: (req.headers["accept"] as string) || "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (upstream.status === 200) {
      const responseData = await upstream.json();
      const usage = responseData.usage;

      if (usage) {
        // Calculate actual cost
        const actualCost = await calculateCost(model, {
          inputTokens: usage.prompt_tokens,
          outputTokens: usage.completion_tokens,
        });

        // Deduct credits
        await deductCredits(
          userId,
          actualCost.creditsUsed,
          model,
          req.body.session_id || null,
          usage.prompt_tokens,
          usage.completion_tokens,
          "success",
        );
      }

      res.status(upstream.status).json(responseData);
      return;
    }

    res.status(upstream.status);
    const contentType = upstream.headers.get("content-type");
    res.setHeader("Content-Type", contentType || "application/json");

    if (!upstream.body) {
      res.end();
      return;
    }

    const reader = upstream.body.getReader();
    const pump = async () => {
      const { value, done } = await reader.read();
      if (done) {
        res.end();
        return;
      }
      res.write(Buffer.from(value));
      pump();
    };
    pump();
  } catch (err: any) {
    logger.error(err, "Error calling OpenAI API");
    if (!res.headersSent) {
      res.status(502).json({ error: "Failed to reach OpenAI API" });
    }
  }
});

export default router;
