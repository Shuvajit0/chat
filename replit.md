# ChatHub

A multi-provider AI chat client supporting OpenAI, Anthropic, and Gemini models, with plugin support for web search and image attachments.

## Run & Operate

- `pnpm --filter @workspace/chathub run dev` — run the frontend (Vite, proxied to port 80)
- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- Required env: `DATABASE_URL` — Postgres connection string (optional; sessions stored in IndexedDB)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 18 + Vite (artifact: `artifacts/chathub`)
- Routing: wouter
- UI: Tailwind CSS + shadcn/ui + Radix UI
- Rich text editor: TipTap
- AI: LangChain (`@langchain/classic`, `@langchain/openai`, `@langchain/anthropic`, `@langchain/google-genai`)
- Sessions: IndexedDB via `idb-keyval` (no server-side session store)
- Markdown: `marked-react`
- Icons: `lucide-react`
- API server: Express 5 (currently minimal, frontend is self-contained)

## Where things live

- `artifacts/chathub/src/` — all frontend source
  - `context/` — React context providers (chat, sessions, preferences, assistants, prompts)
  - `components/` — UI components (chat-input, messages, settings, sidebar, etc.)
  - `hooks/` — custom hooks (model list, tools, mdx, record-voice, image-attachment, etc.)
  - `lib/` — utilities (supabase stub, tiptap-extension, utils)
- `artifacts/api-server/src/` — Express API server (stub; frontend is self-contained)

## Architecture decisions

- Sessions are stored in browser IndexedDB via `idb-keyval` — no backend required for chat history.
- LangChain `AgentExecutor` + `createToolCallingAgent` from `@langchain/classic/agents` powers tool-using chat.
- All icon imports migrated from `@phosphor-icons/react` and `@hugeicons/react` to `lucide-react`.
- TipTap custom extensions are explicitly named to avoid duplicate extension warnings.
- Vite proxy routes `/api` to port 8080 (API server).

## Product

- Start conversations with GPT-3.5 Turbo, GPT-4, Claude, or Gemini models
- Switch models mid-session via the assistant picker
- Attach images to messages
- Use the Tavily web search plugin (requires Tavily API key in settings)
- Manage a prompt library and custom assistants
- Chat history persists locally in the browser (IndexedDB)

## User preferences

- Ollama is disabled by default (no local Ollama assumed in Replit environment)

## Gotchas

- API keys for OpenAI, Anthropic, Gemini, Tavily are entered by the user in the Settings panel and stored in browser preferences (not env vars).
- `lib/supabase.ts` is a stub — Supabase is not actively used.
- `selectedAssistant` can be undefined during initial render; always use optional chaining (`?.`) when accessing it.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- TipTap extensions: `artifacts/chathub/src/lib/tiptap-extension.ts`
- Model list + assistant icons: `artifacts/chathub/src/hooks/use-model-list.tsx`
