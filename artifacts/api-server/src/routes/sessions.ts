import { Router, Request, Response, NextFunction } from "express";
import { supabase } from "../lib/supabase";

const router = Router();

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

router.use("/sessions", requireAuth);

function getUserId(req: Request): string {
  return req.user!.id;
}

type SupabaseSession = {
  id: string;
  user_id: string;
  title: string | null;
  created_at: string;
  updated_at: string | null;
};

type SupabaseMessage = {
  id: string;
  session_id: string;
  raw_human: string | null;
  raw_ai: string | null;
  image: string | null;
  tools: unknown | null;
  input_props: unknown | null;
  stop: boolean | null;
  stop_reason: string | null;
  created_at: string;
};

function formatMessage(m: SupabaseMessage) {
  return {
    id: m.id,
    sessionId: m.session_id,
    rawHuman: m.raw_human,
    rawAI: m.raw_ai,
    image: m.image,
    tools: m.tools,
    inputProps: m.input_props,
    stop: m.stop,
    stopReason: m.stop_reason,
    createdAt: m.created_at,
  };
}

router.get("/sessions", async (req, res) => {
  const userId = getUserId(req);

  const { data: sessions, error } = await supabase
    .from("chat_sessions")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    req.log.error({ error }, "Failed to fetch sessions");
    res.status(500).json({ error: "Failed to fetch sessions" });
    return;
  }

  const sessionsWithMessages = await Promise.all(
    (sessions as SupabaseSession[]).map(async (session) => {
      const { data: messages } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("session_id", session.id)
        .order("created_at", { ascending: true });

      return {
        id: session.id,
        title: session.title,
        createdAt: session.created_at,
        updatedAt: session.updated_at,
        messages: ((messages ?? []) as SupabaseMessage[]).map(formatMessage),
      };
    }),
  );

  res.json({ sessions: sessionsWithMessages });
});

router.post("/sessions", async (req, res) => {
  const userId = getUserId(req);
  const { id, title, createdAt, updatedAt } = req.body;

  if (!id) {
    res.status(400).json({ error: "id is required" });
    return;
  }

  const { data: existing } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    res.status(409).json({ error: "Session already exists" });
    return;
  }

  const { error } = await supabase.from("chat_sessions").insert({
    id,
    user_id: userId,
    title: title ?? "Untitled",
    created_at: createdAt ?? new Date().toISOString(),
    updated_at: updatedAt ?? null,
  });

  if (error) {
    req.log.error({ error }, "Failed to create session");
    res.status(500).json({ error: "Failed to create session" });
    return;
  }

  res.status(201).json({ id });
});

router.patch("/sessions/:id", async (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;
  const { title, updatedAt } = req.body;

  const { data: existing } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (!existing) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const updates: Record<string, unknown> = {
    updated_at: updatedAt ?? new Date().toISOString(),
  };
  if (title !== undefined) updates.title = title;

  const { error } = await supabase
    .from("chat_sessions")
    .update(updates)
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    req.log.error({ error }, "Failed to update session");
    res.status(500).json({ error: "Failed to update session" });
    return;
  }

  res.json({ id });
});

router.delete("/sessions/:id", async (req, res) => {
  const userId = getUserId(req);
  const { id } = req.params;

  const { data: existing } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (!existing) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  await supabase
    .from("chat_sessions")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  res.json({ id });
});

router.delete("/sessions", async (req, res) => {
  const userId = getUserId(req);

  const { data: userSessions } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("user_id", userId);

  if (userSessions && userSessions.length > 0) {
    const ids = (userSessions as { id: string }[]).map((s) => s.id);
    await supabase.from("chat_messages").delete().in("session_id", ids);
    await supabase.from("chat_sessions").delete().eq("user_id", userId);
  }

  res.json({ ok: true });
});

router.post("/sessions/bulk", async (req, res) => {
  const userId = getUserId(req);
  const { sessions } = req.body;

  if (!Array.isArray(sessions)) {
    res.status(400).json({ error: "sessions must be an array" });
    return;
  }

  for (const session of sessions) {
    if (!session?.id) continue;

    const { data: existing } = await supabase
      .from("chat_sessions")
      .select("id")
      .eq("id", session.id)
      .eq("user_id", userId)
      .maybeSingle();

    if (!existing) {
      await supabase.from("chat_sessions").insert({
        id: session.id,
        user_id: userId,
        title: session.title ?? "Untitled",
        created_at: session.createdAt ?? new Date().toISOString(),
        updated_at: session.updatedAt ?? null,
      });

      if (Array.isArray(session.messages)) {
        for (const message of session.messages) {
          if (!message?.id) continue;
          const { data: msgExists } = await supabase
            .from("chat_messages")
            .select("id")
            .eq("id", message.id)
            .maybeSingle();

          if (!msgExists) {
            await supabase.from("chat_messages").insert({
              id: message.id,
              session_id: session.id,
              raw_human: message.rawHuman ?? null,
              raw_ai: message.rawAI ?? null,
              image: message.image ?? null,
              tools: message.tools ?? null,
              input_props: message.inputProps ?? null,
              stop: message.stop ?? null,
              stop_reason: message.stopReason ?? null,
              created_at: message.createdAt ?? new Date().toISOString(),
            });
          }
        }
      }
    }
  }

  res.json({ ok: true, count: sessions.length });
});

router.post("/sessions/:sessionId/messages", async (req, res) => {
  const userId = getUserId(req);
  const { sessionId } = req.params;
  const message = req.body;

  if (!message?.id) {
    res.status(400).json({ error: "message.id is required" });
    return;
  }

  const { data: sessionExists } = await supabase
    .from("chat_sessions")
    .select("id, updated_at, title")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!sessionExists) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  const { data: existingMsg } = await supabase
    .from("chat_messages")
    .select("id")
    .eq("id", message.id)
    .eq("session_id", sessionId)
    .maybeSingle();

  if (existingMsg) {
    await supabase
      .from("chat_messages")
      .update({
        raw_human: message.rawHuman ?? null,
        raw_ai: message.rawAI ?? null,
        image: message.image ?? null,
        tools: message.tools ?? null,
        input_props: message.inputProps ?? null,
        stop: message.stop ?? null,
        stop_reason: message.stopReason ?? null,
      })
      .eq("id", message.id)
      .eq("session_id", sessionId);
  } else {
    await supabase.from("chat_messages").insert({
      id: message.id,
      session_id: sessionId,
      raw_human: message.rawHuman ?? null,
      raw_ai: message.rawAI ?? null,
      image: message.image ?? null,
      tools: message.tools ?? null,
      input_props: message.inputProps ?? null,
      stop: message.stop ?? null,
      stop_reason: message.stopReason ?? null,
      created_at: message.createdAt ?? new Date().toISOString(),
    });
  }

  const sessionUpdates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  const isFirstMessage = !sessionExists.updated_at;
  if (isFirstMessage && message.rawHuman) {
    sessionUpdates.title = String(message.rawHuman).slice(0, 120);
  }

  await supabase
    .from("chat_sessions")
    .update(sessionUpdates)
    .eq("id", sessionId)
    .eq("user_id", userId);

  res.json({ id: message.id });
});

router.delete("/sessions/:sessionId/messages/:messageId", async (req, res) => {
  const userId = getUserId(req);
  const { sessionId, messageId } = req.params;

  const { data: sessionExists } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!sessionExists) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  await supabase
    .from("chat_messages")
    .delete()
    .eq("id", messageId)
    .eq("session_id", sessionId);

  const { data: remaining } = await supabase
    .from("chat_messages")
    .select("id")
    .eq("session_id", sessionId);

  if (!remaining || remaining.length === 0) {
    await supabase
      .from("chat_sessions")
      .delete()
      .eq("id", sessionId)
      .eq("user_id", userId);
  }

  res.json({ id: messageId });
});

export default router;
