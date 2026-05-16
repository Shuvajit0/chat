import { Router } from "express";
// @ts-ignore
import ogs from "open-graph-scraper";
import { validatePublicUrl } from "../lib/url-validator";

const router = Router();

router.post("/og", async (req, res) => {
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
    const { result } = await ogs({ url, timeout: 10_000 });
    res.json({ status: "ok", result });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch OG data" });
  }
});

export default router;
