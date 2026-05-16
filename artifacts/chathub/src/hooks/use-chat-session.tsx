import { PromptType, RoleType } from "@/lib/prompts";
import { sessionsApi } from "@/lib/sessions-api";
import { get, set } from "idb-keyval";
import moment from "moment";
import { v4 } from "uuid";
import { TModelKey } from "./use-model-list";

import { sortSessions } from "@/lib/helper";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

export enum ModelType {
  GPT3 = "gpt-3",
  GPT4 = "gpt-4",
  CLAUDE2 = "claude-2",
  CLAUDE3 = "claude-3",
}

export type TAssistantType = "base" | "custom";

export type TAssistant = {
  name: string;
  systemPrompt: string;
  baseModel: TModelKey;
  key: TModelKey | string;
  type: TAssistantType;
};

export type TLLMInputProps = {
  context?: string;
  input?: string;
  image?: string;
  sessionId: string;
  messageId?: string;
  assistant: TAssistant;
};

export type TToolResponse = {
  toolName: string;
  toolLoading?: boolean;
  toolArgs?: any;
  toolResponse?: any;
  toolRenderArgs?: any;
};

export type TChatMessage = {
  id: string;
  rawHuman?: string;
  rawAI?: string;
  sessionId: string;
  isLoading?: boolean;
  stop?: boolean;
  stopReason?: "error" | "cancel" | "apikey" | "recursion" | "finish";
  image?: string;
  inputProps?: TLLMInputProps;
  tools?: TToolResponse[];
  createdAt: string;
};

export type TChatSession = {
  messages: TChatMessage[];
  title?: string;
  id: string;
  createdAt: string;
  updatedAt?: string;
};

const MIGRATION_KEY = "chat-sessions-migrated-v1";

async function migrateFromIndexedDB(): Promise<void> {
  try {
    const alreadyMigrated = await get(MIGRATION_KEY);
    if (alreadyMigrated) return;

    const localSessions: TChatSession[] | undefined = await get("chat-sessions");
    if (localSessions && localSessions.length > 0) {
      await sessionsApi.bulkImport(localSessions);
    }

    await set(MIGRATION_KEY, true);
  } catch (err) {
    console.warn("[sessions] IndexedDB migration failed, will retry later:", err);
  }
}

export const useChatSession = (id?: string) => {
  const queryClient = useQueryClient();
  const migrationDone = useRef(false);

  useEffect(() => {
    if (migrationDone.current) return;
    migrationDone.current = true;
    migrateFromIndexedDB().then(() => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
    });
  }, []);

  const sessionsQuery = useQuery({
    queryKey: ["chat-sessions"],
    queryFn: () => sessionsApi.getSessions(),
    staleTime: 5_000,
  });

  const getSessionById = async (sessionId: string): Promise<TChatSession | undefined> => {
    const sessions = await sessionsApi.getSessions();
    return sessions.find((s) => s.id === sessionId);
  };

  const createNewSession = async (): Promise<TChatSession> => {
    const sessions = sessionsQuery.data ?? [];
    const latestSession = sortSessions(sessions, "createdAt")?.[0];
    if (latestSession && !latestSession?.messages?.length) {
      return latestSession;
    }

    const newSession: TChatSession = {
      id: v4(),
      messages: [],
      title: "Untitled",
      createdAt: moment().toISOString(),
    };

    await sessionsApi.createSession(newSession);
    return newSession;
  };

  const addMessageToSession = async (
    sessionId: string,
    chatMessage: TChatMessage
  ): Promise<void> => {
    await sessionsApi.upsertMessage(sessionId, chatMessage);
  };

  const updateSession = async (
    sessionId: string,
    updates: Partial<Omit<TChatSession, "id">>
  ): Promise<void> => {
    const { messages: _messages, ...rest } = updates;
    const sessionUpdates: Partial<Omit<TChatSession, "id" | "messages">> = rest;
    if (Object.keys(sessionUpdates).length > 0) {
      await sessionsApi.updateSession(sessionId, sessionUpdates);
    }
  };

  const removeSessionById = async (sessionId: string): Promise<void> => {
    await sessionsApi.deleteSession(sessionId);
  };

  const removeMessageById = async (
    sessionId: string,
    messageId: string
  ): Promise<void> => {
    await sessionsApi.deleteMessage(sessionId, messageId);
  };

  const clearSessions = async (): Promise<void> => {
    await sessionsApi.clearSessions();
  };

  const setSessionMutation = useMutation({
    mutationFn: async (session: TChatSession) => {
      await sessionsApi.createSession(session);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
    },
  });

  const addMessageToSessionMutation = useMutation({
    mutationFn: async ({
      sessionId,
      message,
    }: {
      sessionId: string;
      message: TChatMessage;
    }) => {
      await addMessageToSession(sessionId, message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
      if (id) {
        queryClient.invalidateQueries({ queryKey: ["chat-session", id] });
      }
    },
  });

  const updateSessionMutation = useMutation({
    mutationFn: async ({
      sessionId,
      session,
    }: {
      sessionId: string;
      session: Partial<Omit<TChatSession, "id">>;
    }) => {
      await updateSession(sessionId, session);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
    },
  });

  const removeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      await removeSessionById(sessionId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
    },
  });

  const removeSessionByIdMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      await removeSessionById(sessionId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
    },
  });

  const getSessionByIdQuery = useQuery({
    queryKey: ["chat-session", id],
    queryFn: async () => {
      if (!id) return undefined;
      return await getSessionById(id);
    },
    enabled: !!id,
  });

  const createNewSessionMutation = useMutation({
    mutationFn: async () => createNewSession(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
    },
  });

  const clearSessionsMutation = useMutation({
    mutationFn: async () => {
      await clearSessions();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
    },
  });

  const removeMessageByIdMutation = useMutation({
    mutationFn: async ({
      sessionId,
      messageId,
    }: {
      sessionId: string;
      messageId: string;
    }) => {
      await removeMessageById(sessionId, messageId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
      if (id) {
        queryClient.invalidateQueries({ queryKey: ["chat-session", id] });
      }
    },
  });

  const getSessionByIdMutation = useMutation({
    mutationFn: async (sessionId: string) => getSessionById(sessionId),
  });

  const addSessionsMutation = useMutation({
    mutationFn: async (sessions: TChatSession[]) => {
      await sessionsApi.bulkImport(sessions);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-sessions"] });
    },
  });

  return {
    sessionsQuery,
    setSessionMutation,
    addMessageToSessionMutation,
    updateSessionMutation,
    removeSessionMutation,
    removeSessionByIdMutation,
    getSessionByIdQuery,
    createNewSessionMutation,
    clearSessionsMutation,
    removeMessageByIdMutation,
    getSessionByIdMutation,
    addSessionsMutation,
  };
};
