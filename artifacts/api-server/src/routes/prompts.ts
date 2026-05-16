import { Router } from "express";
import { createClient } from "@supabase/supabase-js";

const router = Router();

router.get("/prompts", async (_req, res) => {
  const supabaseUrl = process.env.SUPABASE_URL || "";
  const supabaseKey = process.env.SUPABASE_ANON_KEY || "";

  if (!supabaseUrl || !supabaseKey) {
    res.json({ prompts: [] });
    return;
  }

  const supabase = createClient(supabaseUrl, supabaseKey);
  const { data } = await supabase.from("prompts").select();
  res.json({ prompts: data || [] });
});

export default router;
