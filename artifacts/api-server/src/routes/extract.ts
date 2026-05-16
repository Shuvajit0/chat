import { Router } from "express";
import TurndownService from "turndown";
import { validatePublicUrl } from "../lib/url-validator";

const router = Router();
const turndownService = new TurndownService();

router.post("/extract", async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== "string") {
    res.status(400).json({ error: "No URL provided" });
    return;
  }

  const validationError = await validatePublicUrl(url);
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; ChatHub/1.0; +https://replit.com)",
      },
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      res.status(500).json({ error: "Failed to fetch URL" });
      return;
    }

    const contentLength = response.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > 5 * 1024 * 1024) {
      res.status(400).json({ error: "Response too large" });
      return;
    }

    const html = await response.text();

    const cleanedHtml = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, "")
      .replace(/<iframe[^>]*>[\s\S]*?<\/iframe>/gi, "")
      .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
      .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
      .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "");

    const markdownContent = turndownService.turndown(cleanedHtml);
    res.json({ text: markdownContent });
  } catch (err) {
    res.status(500).json({ error: "Failed to extract content" });
  }
});

export default router;
