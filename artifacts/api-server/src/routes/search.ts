import { Router } from "express";
import { DuckDuckGoSearch } from "@langchain/community/tools/duckduckgo_search";

const router = Router();

router.post("/search", async (req, res) => {
  const { query } = req.body;

  if (!query) {
    res.status(401).json({ error: "No query provided" });
    return;
  }

  try {
    const tool = new DuckDuckGoSearch({ maxResults: 5 });
    const results = await tool.invoke(query);
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: "Search failed" });
  }
});

export default router;
