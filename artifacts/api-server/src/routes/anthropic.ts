import { Router } from "express";
import type { Request, Response } from "express";

const router = Router();

router.post("/anthropic/v1/messages", async (req: Request, res: Response) => {
  const apiKey = req.headers["x-api-key"] as string;

  if (!apiKey) {
    res.status(401).json({ error: "No API key provided" });
    return;
  }

  try {
    const body = req.body;

    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        accept: (req.headers["accept"] as string) || "application/json",
        "accept-encoding": "gzip, deflate, br, zstd",
        "anthropic-version":
          (req.headers["anthropic-version"] as string) || "2023-06-01",
        "content-type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify(body),
    });

    res.status(upstream.status);
    const upstreamContentType = upstream.headers.get("content-type");
    res.setHeader("Content-Type", upstreamContentType || "application/json");
    res.setHeader("Transfer-Encoding", "chunked");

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
    if (!res.headersSent) {
      res.status(502).json({ error: "Failed to reach Anthropic API" });
    }
  }
});

export default router;
