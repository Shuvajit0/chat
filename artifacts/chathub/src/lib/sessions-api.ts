import { TChatMessage, TChatSession } from "@/hooks/use-chat-session";
import { supabase } from "@workspace/replit-auth-web";

const API_BASE = "/api";

type DbMessage = {
  id: string;
  sessionId: string;
  rawHuman: string | null;
  rawAI: string | null;
  image: string | null;
  tools: unknown | null;
  inputProps: unknown | null;
  stop: boolean | null;
  stopReason: string | null;
  createdAt: string;
};

type DbSession = {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string | null;
  messages: DbMessage[];
};

type SessionsResponse = { sessions: DbSession[] };
type SessionIdResponse = { id: string };
type BulkResponse = { ok: boolean; count: number };

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers as Record<string, string> | undefined),
      ...authHeaders,
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `API ${options?.method || "GET"} ${path} failed: ${res.status} ${text}`,
    );
  }
  return res.json() as Promise<T>;
}

function dbMessageToTChatMessage(m: DbMessage): TChatMessage {
  return {
    id: m.id,
    sessionId: m.sessionId,
    rawHuman: m.rawHuman ?? undefined,
    rawAI: m.rawAI ?? undefined,
    image: m.image ?? undefined,
    tools: m.tools !== null ? (m.tools as TChatMessage["tools"]) : undefined,
    inputProps:
      m.inputProps !== null
        ? (m.inputProps as TChatMessage["inputProps"])
        : undefined,
    stop: m.stop ?? undefined,
    stopReason: (m.stopReason as TChatMessage["stopReason"]) ?? undefined,
    createdAt: m.createdAt,
  };
}

function dbSessionToTChatSession(s: DbSession): TChatSession {
  return {
    id: s.id,
    title: s.title ?? "Untitled",
    createdAt: s.createdAt,
    updatedAt: s.updatedAt ?? undefined,
    messages: s.messages.map(dbMessageToTChatMessage),
  };
}

export const sessionsApi = {
  async getSessions(): Promise<TChatSession[]> {
    const data = await apiFetch<SessionsResponse>("/sessions");
    return data.sessions.map(dbSessionToTChatSession);
  },

  async createSession(session: TChatSession): Promise<void> {
    await apiFetch<SessionIdResponse>("/sessions", {
      method: "POST",
      body: JSON.stringify({
        id: session.id,
        title: session.title,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      }),
    });
  },

  async updateSession(
    sessionId: string,
    updates: Partial<Omit<TChatSession, "id" | "messages">>,
  ): Promise<void> {
    await apiFetch<SessionIdResponse>(`/sessions/${sessionId}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    });
  },

  async deleteSession(sessionId: string): Promise<void> {
    await apiFetch<SessionIdResponse>(`/sessions/${sessionId}`, {
      method: "DELETE",
    });
  },

  async clearSessions(): Promise<void> {
    await apiFetch<{ ok: boolean }>("/sessions", { method: "DELETE" });
  },

  async upsertMessage(sessionId: string, message: TChatMessage): Promise<void> {
    await apiFetch<SessionIdResponse>(`/sessions/${sessionId}/messages`, {
      method: "POST",
      body: JSON.stringify(message),
    });
  },

  async deleteMessage(sessionId: string, messageId: string): Promise<void> {
    await apiFetch<SessionIdResponse>(
      `/sessions/${sessionId}/messages/${messageId}`,
      { method: "DELETE" },
    );
  },

  async bulkImport(sessions: TChatSession[]): Promise<void> {
    await apiFetch<BulkResponse>("/sessions/bulk", {
      method: "POST",
      body: JSON.stringify({ sessions }),
    });
  },
};
