import { Router } from "express";
import { createClient } from "@supabase/supabase-js";

const router = Router();

router.get("/bots", async (_req, res) => {
  const supabaseUrl = process.env.SUPABASE_URL || "";
  const supabaseKey = process.env.SUPABASE_ANON_KEY || "";

  if (!supabaseUrl || !supabaseKey) {
    res.json({ bots: [] });
    return;
  }

  const supabase = createClient(supabaseUrl, supabaseKey);
  const { data } = await supabase.from("bots").select();
  res.json({ bots: data || [] });
});

export default router;
