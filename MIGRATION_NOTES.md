# ChatHub — Migration Notes

Complete record of every change made to migrate ChatHub from a Next.js/Vercel project to a Replit pnpm workspace running Vite + React + Express.

---

## Table of Contents

1. [Why These Changes Were Necessary](#why-these-changes-were-necessary)
2. [Project Structure Overview](#project-structure-overview)
3. [Package & Dependency Changes](#package--dependency-changes)
4. [Next.js to Vite Conversion](#nextjs-to-vite-conversion)
5. [Express Backend Setup](#express-backend-setup)
6. [API Proxy Configuration](#api-proxy-configuration)
7. [Database & Authentication](#database--authentication)
8. [LangChain Migration Changes](#langchain-migration-changes)
9. [Icon Library Replacements](#icon-library-replacements)
10. [TipTap / Editor Fixes](#tiptap--editor-fixes)
11. [Routing Fixes](#routing-fixes)
12. [CSS & Global Style Fixes](#css--global-style-fixes)
13. [Environment Variable Changes](#environment-variable-changes)
14. [Security Fixes](#security-fixes)
15. [Code Quality Fixes](#code-quality-fixes)
16. [Ollama Fixes](#ollama-fixes)
17. [Files Edited](#files-edited)
18. [Known Remaining Issues](#known-remaining-issues)
19. [How to Run Locally (Windows)](#how-to-run-locally-windows)
20. [How to Deploy on Replit](#how-to-deploy-on-replit)

---

## Why These Changes Were Necessary

The original ChatHub was built for **Next.js on Vercel**. That environment is fundamentally different from Replit:

| Concern | Original (Next.js/Vercel) | Replit (Vite/Express) |
|---|---|---|
| Runtime | Next.js App Router (server + client) | Vite dev server (client only) + Express API |
| Routing | File-system routes (`/app/chat/[sessionId]`) | Client-side via `wouter` |
| Environment variables | `NEXT_PUBLIC_*` prefix | `VITE_*` prefix (or `import.meta.env`) |
| CSS entrypoint | `app/globals.css` auto-imported | Must be manually imported in `main.tsx` |
| Icons | `@phosphor-icons/react` + `@hugeicons/react` | Replaced with `lucide-react` (Replit catalog) |
| Backend | Vercel serverless functions / Supabase | Express 5 server in `artifacts/api-server` |
| Session storage | Supabase (cloud) | PostgreSQL + Replit Auth (OIDC) |
| Build | `next build` | `vite build` |

Additionally, several packages from the original project were either incompatible, renamed, or required significant API changes (especially LangChain, which released a major breaking refactor).

---

## Project Structure Overview

```
/
├── artifacts/
│   ├── chathub/          # Vite + React frontend (was Next.js)
│   │   ├── src/
│   │   │   ├── app/          # Next.js page files kept as components
│   │   │   ├── components/   # UI components
│   │   │   ├── context/      # React context providers
│   │   │   ├── hooks/        # Custom hooks
│   │   │   ├── lib/          # Utilities
│   │   │   ├── pages/        # Wouter route pages
│   │   │   ├── tools/        # LangChain tool definitions
│   │   │   ├── App.tsx       # Root component + router
│   │   │   ├── main.tsx      # Vite entry point
│   │   │   └── index.css     # Global styles (merged from globals.css)
│   │   └── vite.config.ts
│   └── api-server/       # Express 5 backend (new)
│       └── src/
│           ├── lib/
│           │   ├── auth.ts           # Replit OIDC session management
│           │   └── url-validator.ts  # SSRF protection
│           ├── middlewares/
│           │   └── authMiddleware.ts
│           └── routes/
│               ├── sessions.ts   # Chat history CRUD
│               ├── anthropic.ts  # Anthropic API proxy
│               ├── og.ts         # Open Graph scraper
│               ├── extract.ts    # URL-to-markdown extractor
│               ├── search.ts     # DuckDuckGo search
│               └── ...
└── lib/
    ├── db/               # Drizzle ORM schema + migrations
    │   └── src/schema/
    │       ├── auth.ts   # sessions + users tables (Replit Auth)
    │       └── chat.ts   # chat_sessions + chat_messages tables
    ├── api-spec/         # OpenAPI spec (source of truth for API types)
    ├── api-zod/          # Auto-generated Zod schemas
    ├── api-client-react/ # Auto-generated React Query hooks
    └── replit-auth-web/  # Browser useAuth() hook (Replit OIDC)
```

---

## Package & Dependency Changes

### New Packages Installed (frontend — `artifacts/chathub`)

```bash
pnpm --filter @workspace/chathub add lucide-react wouter next-themes \
  idb-keyval marked-react selection-popover boring-avatars formik \
  react-image-file-resizer lottie-web moment js-tiktoken uuid \
  @tiptap/core @tiptap/react @tiptap/extension-document \
  @tiptap/extension-paragraph @tiptap/extension-text \
  @tiptap/extension-placeholder @tiptap/extension-hard-break \
  @tiptap/extension-highlight @tiptap/extensions @tiptap/pm \
  @langchain/openai @langchain/anthropic @langchain/google-genai \
  @langchain/ollama @langchain/tavily @langchain/classic \
  @langchain/core @langchain/community @langchain/langgraph \
  langchain openai axios highlight.js @supabase/supabase-js \
  @radix-ui/react-icons
```

### New Packages Installed (backend — `artifacts/api-server`)

```bash
pnpm --filter @workspace/api-server add \
  openid-client turndown open-graph-scraper \
  duck-duck-scrape openai @supabase/supabase-js \
  @langchain/core @langchain/community
```

### Packages Removed / Replaced

| Removed | Replaced With | Reason |
|---|---|---|
| `@phosphor-icons/react` | `lucide-react` | Not available in Replit package catalog |
| `@hugeicons/react` | `lucide-react` | Named exports incompatible; only `HugeiconsIcon` exported |
| `next` | `vite` + `@vitejs/plugin-react` | Framework migration |
| `next/navigation` (router) | `wouter` | Client-side routing replacement |
| `next/image` | Standard `<img>` tags | Not applicable outside Next.js |
| `next/link` | `wouter` `<Link>` | Client-side link replacement |
| Vercel serverless functions | Express 5 routes | Backend migration |
| Supabase (session storage) | PostgreSQL + Drizzle ORM | Self-hosted database |
| `process.env.NEXT_PUBLIC_*` | `import.meta.env.VITE_*` | Vite env variable convention |

### Version Notes

- **React**: pinned to `19.1.0` (workspace catalog — required by Expo compatibility)
- **Vite**: `^7.3.2` (workspace catalog)
- **TipTap**: v3 (`^3.23.1`) — significant API changes from v2 (see TipTap section)
- **LangChain**: v1 packages — completely restructured from v0.x (see LangChain section)
- **Express**: v5 (not v4 — `express.json()` middleware behaves differently)
- **Zod**: `^3.25.76` with `zod/v4` import path used throughout

---

## Next.js to Vite Conversion

### Entry Point

**Before (Next.js):** The framework auto-bootstrapped React. No explicit entry point needed.

**After (Vite):** Created `artifacts/chathub/src/main.tsx`:

```tsx
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";  // ← critical: must import styles here

createRoot(document.getElementById("root")!).render(<App />);
```

Also created `artifacts/chathub/index.html` as the Vite HTML shell:

```html
<!DOCTYPE html>
<html lang="en">
  <head><meta charset="UTF-8" /><title>ChatHub</title></head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

### `vite.config.ts`

Key settings added:
- `base: basePath` — required for Replit's path-based routing (e.g., `/chathub/`)
- `server.allowedHosts: true` — required because Replit proxies the dev server through an iframe
- `server.proxy` — routes `/api` requests to the Express server on port 8080
- `resolve.dedupe: ["react", "react-dom"]` — prevents multiple React copies from LangChain's deep dependency tree

### `tsconfig.json`

Changed `"moduleResolution"` from `"node"` to `"bundler"` (required by Vite). Added path alias:

```json
"paths": { "@/*": ["./src/*"] }
```

### App Router → Wouter

Next.js App Router pages were kept as plain React components and wired into wouter:

```
/app/page.tsx              → Route path="/"
/app/chat/[sessionId]/page.tsx → Route path="/chat/:sessionId"
/app/chat/layout.tsx       → ChatLayout wrapper component
```

`useRouter()` / `useParams()` / `useSearchParams()` from `next/navigation` replaced with `useLocation()` / `useParams()` from `wouter`.

`window.open("/chat/${id}", "_self")` replaced with:
```tsx
const [, navigate] = useLocation();
navigate(`/chat/${id}`);
```

---

## Express Backend Setup

The original app had no standalone backend — it used Vercel functions and Supabase directly from the browser.

A new Express 5 server was created at `artifacts/api-server/` with:

### Routes Added

| Route | Purpose |
|---|---|
| `GET /api/health` | Health check |
| `POST /api/anthropic/v1/messages` | Proxy to Anthropic API (avoids CORS) |
| `GET/POST/PATCH/DELETE /api/sessions` | Chat history CRUD (requires auth) |
| `POST /api/sessions/bulk` | Bulk import from IndexedDB (migration) |
| `POST /api/sessions/:id/messages` | Upsert a message |
| `DELETE /api/sessions/:id/messages/:messageId` | Delete a message |
| `GET /api/bots` | Fetch community bots (Supabase, optional) |
| `GET /api/prompts` | Fetch community prompts (Supabase, optional) |
| `POST /api/search` | DuckDuckGo web search |
| `POST /api/og` | Open Graph metadata scraper |
| `POST /api/extract` | URL-to-markdown content extractor |
| `POST /api/speechToText` | OpenAI Whisper transcription |
| `GET /api/auth/login` | Replit OIDC login redirect |
| `GET /api/auth/callback` | OIDC callback handler |
| `POST /api/auth/logout` | Clear session |
| `GET /api/auth/user` | Current user info |

### Build Process

The API server uses `esbuild` to bundle into a single `dist/index.mjs` file:

```bash
pnpm --filter @workspace/api-server run build
```

Dev mode runs build then starts the bundled output (no ts-node):

```bash
pnpm --filter @workspace/api-server run dev
```

---

## API Proxy Configuration

The Vite dev server proxies all `/api` requests to the Express backend so the frontend never needs to know the backend port:

```ts
// artifacts/chathub/vite.config.ts
server: {
  proxy: {
    "/api": {
      target: `http://localhost:${process.env.API_PORT || 8080}`,
      changeOrigin: true,
    },
  },
},
```

The frontend always calls `/api/sessions`, `/api/search`, etc. — never hard-coded ports.

The **Anthropic proxy** (`/api/anthropic/v1/messages`) was necessary because Anthropic's API does not allow direct browser calls (CORS policy). The Express server forwards requests on behalf of the browser, passing through the user's API key from the `x-api-key` header.

Fix applied: the proxy now forwards Anthropic's upstream `content-type` header instead of hard-coding `text/plain`:

```ts
const upstreamContentType = upstream.headers.get("content-type");
res.setHeader("Content-Type", upstreamContentType || "application/json");
```

---

## Database & Authentication

### Database Schema

Two new schema files were created in `lib/db/src/schema/`:

**`auth.ts`** — Required tables for Replit Auth:
```ts
// sessions table — stores OIDC session data
// users table — stores Replit user profiles
```

**`chat.ts`** — Chat history tables:
```ts
// chat_sessions: id (PK), userId (FK→users), title, createdAt, updatedAt
// chat_messages: id (PK), sessionId (FK→chat_sessions, CASCADE DELETE),
//   rawHuman, rawAI, image, tools (jsonb), inputProps (jsonb),
//   stop, stopReason, createdAt
```

Apply schema to the database with:
```bash
pnpm --filter @workspace/db run push
```

### Replit Auth (OIDC)

The original app used Supabase for auth. This was replaced with **Replit's built-in OIDC provider**:

- `artifacts/api-server/src/lib/auth.ts` — OIDC configuration, session CRUD using `openid-client`
- `artifacts/api-server/src/middlewares/authMiddleware.ts` — reads session cookie on every request, attaches `req.user`, handles token refresh automatically
- `lib/replit-auth-web/` — browser-side `useAuth()` hook: `{ isLoading, isAuthenticated, login, logout, user }`

Sessions are stored in PostgreSQL (not in-memory), so auth survives server restarts.

### Frontend Auth Gate

`artifacts/chathub/src/App.tsx` wraps the entire router in an `AuthGate` component:

```tsx
function AuthGate({ children }) {
  const { isLoading, isAuthenticated, login } = useAuth();
  if (isLoading) return <LoadingScreen />;
  if (!isAuthenticated) return <LoginScreen onLogin={login} />;
  return <>{children}</>;
}
```

### IndexedDB → PostgreSQL Migration

When a user logs in for the first time, `use-chat-session.tsx` automatically migrates their existing browser-stored sessions to the database using the `/api/sessions/bulk` endpoint. This is a one-time migration per user.

---

## LangChain Migration Changes

LangChain underwent a complete package restructuring between v0.x and v1.x. The original app imported from monolithic packages that no longer exist.

### Package Name Changes

| Original import | New import |
|---|---|
| `langchain/agents` | `@langchain/classic/agents` |
| `langchain/chat_models/openai` | `@langchain/openai` |
| `langchain/chat_models/anthropic` | `@langchain/anthropic` |
| `langchain/chat_models/google` | `@langchain/google-genai` |
| `langchain/tools/tavily` | `@langchain/tavily` |
| `langchain/tools/calculator` | `@langchain/community/tools/calculator` |
| `langchain/schema` | `@langchain/core/messages` |

### Key API Changes

- `AgentExecutor` and `createToolCallingAgent` now live in `@langchain/classic/agents`
- `TavilySearchResults` was renamed to `TavilySearch` in `@langchain/tavily`
- The Tavily tool is now only initialized when `apiKeys.tavilyApiKey` exists (conditional init):

```ts
// artifacts/chathub/src/hooks/use-tools.tsx
if (apiKeys.tavilyApiKey) {
  tools.push(new TavilySearch({ apiKey: apiKeys.tavilyApiKey }));
}
```

- `HumanMessage`, `AIMessage`, `SystemMessage` now imported from `@langchain/core/messages`
- Streaming callbacks (`handleLLMNewToken`, `handleToolStart`, etc.) are unchanged in API shape

---

## Icon Library Replacements

The original app used two icon libraries that were incompatible with the Replit environment:

### `@phosphor-icons/react` → `lucide-react`

Every import was replaced with a `lucide-react` equivalent. Example:

```tsx
// Before
import { ArrowLeft, Trash } from "@phosphor-icons/react";

// After
import { ArrowLeft, Trash2 as Trash } from "lucide-react";
```

**Important:** Phosphor icons accept a `weight` prop (`"bold"`, `"regular"`, `"fill"`). Lucide does not. All `weight="..."` props were removed across every file.

### `@hugeicons/react` → `lucide-react`

`@hugeicons/react` only exports a single `HugeiconsIcon` generic component — it does not export named icons. The original code tried to use named exports (e.g., `import { Search02Icon } from "@hugeicons/react"`), which silently fails.

All HugeIcons imports were replaced with lucide equivalents. Any `variant="stroke"` or `variant="solid"` props were removed.

### Common Icon Mappings Used

| Original | Lucide equivalent |
|---|---|
| `ArrowLeft02Icon` | `ArrowLeft` |
| `Delete01Icon` | `Trash2` |
| `Edit02Icon` | `Pencil` |
| `Search01Icon` | `Search` |
| `Settings01Icon` | `Settings` |
| `Navigation03Icon` | `Navigation` |
| `Stop` | `Square` |
| `ArrowDown02Icon` | `ArrowDown` |
| `SidebarLeftIcon` | `PanelLeft` |
| `PlusSignIcon` | `Plus` |
| `Copy01Icon` | `Copy` |
| `Tick01Icon` | `Check` |
| `ArrowClockwise` | `RotateCcw` |
| `ArrowElbowDownRight` | `CornerDownRight` |

---

## TipTap / Editor Fixes

### Version

TipTap v3 (`^3.23.1`) has several breaking changes from v2.

### Custom Extension Naming (Duplicate Extension Warning)

TipTap v3 warns when two extensions share the same internal name. Custom extensions **must** declare a `name` property explicitly:

```ts
// artifacts/chathub/src/lib/tiptap-extension.ts

export const ShiftEnterToLineBreak = Extension.create({
  name: "shiftEnterToLineBreak",  // ← required in v3
  addKeyboardShortcuts() { ... }
});

export const DisableEnter = Extension.create({
  name: "disableEnter",           // ← required in v3
  addKeyboardShortcuts() { ... }
});
```

Without these names, TipTap throws a console warning and one extension silently overrides the other.

### Import Path Change

`Extension` must be imported from `@tiptap/react` (not `@tiptap/core`) when used in a React project:

```ts
// Before
import { Extension } from "@tiptap/core";

// After
import { Extension } from "@tiptap/react";
```

---

## Routing Fixes

### `SessionsProvider` Outside Router Context (Critical Bug)

**Problem:** `SessionsProvider` uses `useParams()` from `wouter` to read the current `sessionId`. It was originally mounted *outside* the `<WouterRouter>` component, so `useParams()` always returned `undefined`. This caused `currentSession` to never load, which made `sendMessage()` return early and blocked all chat functionality.

**Fix:** `SessionsProvider` was moved *inside* the `Router()` function, which is nested inside `<WouterRouter>`:

```tsx
// artifacts/chathub/src/App.tsx

function Router() {
  return (
    <SessionsProvider>   {/* ← now inside router context */}
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/chat/:sessionId">...</Route>
      </Switch>
    </SessionsProvider>
  );
}

function App() {
  return (
    <WouterRouter base={...}>
      <AuthGate>
        <Router />
      </AuthGate>
    </WouterRouter>
  );
}
```

### Navigation Fix

Replaced `window.open("/chat/${id}", "_self")` with proper wouter navigation:

```tsx
// artifacts/chathub/src/context/sessions.tsx
const [, navigate] = useLocation();
navigate(`/chat/${data.id}`);
```

---

## CSS & Global Style Fixes

### Missing Global Styles (Visual Parity Bug)

**Problem:** The original app auto-imported `app/globals.css` via Next.js's `layout.tsx`. Vite does not do this automatically. The file existed in the migrated project but was never loaded, causing:
- `.no-scrollbar` utility class not working (scrollbars visible everywhere)
- Code blocks (`.hljs-*`) rendered without syntax highlighting colors
- TipTap placeholder text invisible
- Prompt highlight marks unstyled
- Chat "greeting bubble" tail missing

**Fix:** All unique CSS rules from `src/app/globals.css` were merged into `src/index.css`, which *is* imported by `main.tsx`. Rules were deduplicated to avoid conflicts with Tailwind's existing `@layer base` block.

Rules merged:
- `.no-scrollbar` (hide scrollbars cross-browser)
- All `.hljs-*` syntax highlighting rules (Atom One Dark theme)
- `.hljs-copy`, `.hljs-lang` code block UI classes
- `mark.prompt-highlight` (dark/light mode variants)
- `.tiptap .is-editor-empty::before` (placeholder text)
- `.greeting-bubble::before` / `::after` (chat bubble tail)
- `p { margin: 0 !important; }` (paragraph reset)

### Duplicate Toaster

The `<Toaster>` component was rendered in both `App.tsx` and `MainLayout`. This caused duplicate toast notifications. The one in `MainLayout` was removed; only `App.tsx` keeps the single instance.

---

## Environment Variable Changes

### Frontend (`artifacts/chathub`)

| Old (Next.js) | New (Vite) | Usage |
|---|---|---|
| `process.env.NEXT_PUBLIC_SUPABASE_URL` | `import.meta.env.VITE_SUPABASE_URL` | Supabase (stub, unused) |
| `process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY` | `import.meta.env.VITE_SUPABASE_ANON_KEY` | Supabase (stub, unused) |
| *(set by framework)* | `PORT` | Vite dev server port (set by Replit) |
| *(set by framework)* | `BASE_PATH` | URL base path (set by Replit) |

> **Note:** User API keys (OpenAI, Anthropic, Gemini, Tavily) are entered via the Settings panel and stored in the browser's IndexedDB — they are **never** environment variables.

### Backend (`artifacts/api-server`)

| Variable | Purpose | Required |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `PORT` | Express server port (default: 8080) | Yes (set by Replit) |
| `REPL_ID` | Used as OAuth client ID by Replit Auth | Yes (set by Replit) |
| `REPLIT_DOMAINS` | Allowed redirect origins for OIDC | Yes (set by Replit) |
| `ISSUER_URL` | OIDC issuer (default: `https://replit.com/oidc`) | No |
| `SESSION_SECRET` | Cookie signing secret | Recommended |
| `SUPABASE_URL` | Only needed if using community bots/prompts | No |
| `SUPABASE_ANON_KEY` | Only needed if using community bots/prompts | No |

---

## Security Fixes

### SSRF Vulnerability in `/api/extract` and `/api/og`

**Problem:** Both routes accepted arbitrary URLs from the client and made server-side HTTP requests to them. An attacker could point these at:
- `http://localhost/` — access the server itself
- `http://169.254.169.254/` — AWS/GCP instance metadata (credentials)
- `http://192.168.x.x/` — internal network services

**Fix:** Created `artifacts/api-server/src/lib/url-validator.ts` which is called before any outbound fetch:

```ts
export async function validatePublicUrl(url): Promise<string | null> {
  // 1. Must be valid URL
  // 2. Protocol must be http or https (blocks file://, ftp://, etc.)
  // 3. Hostname must not be localhost / 127.x / ::1 / 0.0.0.0
  // 4. Must not be a private CIDR (10.x, 172.16-31.x, 192.168.x)
  // 5. Must not be link-local (169.254.x — cloud metadata)
  // 6. DNS is resolved and all returned IPs are also checked (blocks DNS rebinding)
  return null; // null = safe to proceed
}
```

Additional protections:
- 10-second request timeout on all outbound fetches
- 5 MB response size cap on `/api/extract`

### IDOR (Insecure Direct Object Reference) Prevention

The `/api/sessions` routes verify ownership before any read/write/delete operation. A user cannot access or modify another user's sessions or messages:

```ts
// Always checks: session.userId === req.user.id
const sessionExists = await db.select().from(chatSessions)
  .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.userId, userId)));
```

Messages are also validated to belong to the session (prevents cross-session message injection):
```ts
.where(and(eq(chatMessages.id, messageId), eq(chatMessages.sessionId, sessionId)))
```

---

## Code Quality Fixes

### Malformed State Variable in `use-clipboard.tsx`

A destructuring bug caused a component to export a `strokeWidth` string instead of `showCopied` boolean:

```ts
// Before (broken — was in components/messages/use-clipboard.tsx)
const [strokeWidth = "2", setShowCopied] = useState<boolean>(false);
return { copiedText, copy, strokeWidth };  // wrong!

// After (fixed)
const [showCopied, setShowCopied] = useState<boolean>(false);
return { copiedText, copy, showCopied };   // correct
```

### Non-null Assertion Crash in `chat-input.tsx`

```tsx
// Before (crashed when selectedAssistant was undefined during initial render)
{selectedAssistant!.assistant.key && getAssistantIcon(...)}

// After (safe)
{selectedAssistant?.assistant.key && getAssistantIcon(selectedAssistant.assistant.key)}
```

### `process.env` in Browser Code

```ts
// Before (crashes in browser — no process.env)
const SUPABASE_URL = process.env.SUPABASE_URL || "";

// After (uses Vite's env system)
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
```

### Debug `console.log` Removal

Approximately 15 debug `console.log` statements were removed from production code:
- `context/chat.tsx` — agent/tool debug logs
- `hooks/use-chat-session.tsx` — session mutation logs
- `hooks/use-preferences.tsx` — "refetching" log
- `components/settings/data.tsx` — import JSON logs
- `components/settings/models/ollama.tsx` — response log
- `tools/memory.ts` — chain/response logs

### Removed Debug Side Effect

`context/preferences.tsx` had a `updateApiKey("ollama", "dsdsdsdsds")` call that ran on every mount, overwriting the user's Ollama URL. This was removed.

### Unused Import

`AlertTitle` was imported but never used in `components/settings/models/anthropic.tsx`. Removed.

---

## Ollama Fixes

- Ollama is **disabled by default** in the model list (`use-model-list.tsx`). Replit's environment has no local Ollama instance, so showing it as an option and having it fail is confusing.
- The Ollama settings panel (`components/settings/models/ollama.tsx`) still exists and works — users can enter a remote Ollama URL and enable it manually.
- The debug `console.log(response)` after a successful Ollama URL verification was removed.

---

## Files Edited

### New Files Created

| File | Purpose |
|---|---|
| `artifacts/chathub/src/main.tsx` | Vite entry point |
| `artifacts/chathub/src/App.tsx` | Root component, wouter router, AuthGate |
| `artifacts/chathub/src/pages/not-found.tsx` | 404 page |
| `artifacts/chathub/src/lib/sessions-api.ts` | Typed fetch client for session API |
| `artifacts/chathub/index.html` | Vite HTML shell |
| `artifacts/chathub/vite.config.ts` | Vite configuration |
| `artifacts/chathub/tsconfig.json` | TypeScript config (bundler mode) |
| `artifacts/api-server/src/lib/url-validator.ts` | SSRF protection utility |
| `artifacts/api-server/src/lib/auth.ts` | Replit OIDC session management |
| `artifacts/api-server/src/middlewares/authMiddleware.ts` | Auth middleware |
| `artifacts/api-server/src/routes/sessions.ts` | Chat history API |
| `artifacts/api-server/src/routes/auth.ts` | Auth endpoints |
| `artifacts/api-server/src/routes/anthropic.ts` | Anthropic proxy |
| `artifacts/api-server/src/routes/og.ts` | Open Graph scraper |
| `artifacts/api-server/src/routes/extract.ts` | URL-to-markdown |
| `artifacts/api-server/src/routes/search.ts` | DuckDuckGo search |
| `artifacts/api-server/src/routes/speechToText.ts` | Whisper transcription |
| `lib/db/src/schema/auth.ts` | Auth DB tables |
| `lib/db/src/schema/chat.ts` | Chat history DB tables |
| `lib/replit-auth-web/` | Browser useAuth() hook |

### Significantly Modified Files

| File | What Changed |
|---|---|
| `src/index.css` | Merged all styles from `app/globals.css` |
| `src/lib/tiptap-extension.ts` | Added `name:` to custom extensions |
| `src/lib/supabase.ts` | `process.env` → `import.meta.env` |
| `src/context/sessions.tsx` | `window.open` → wouter `navigate()`; rewired to use API |
| `src/context/preferences.tsx` | Removed debug `updateApiKey` side effect |
| `src/context/chat.tsx` | Updated LangChain imports; removed debug logs |
| `src/hooks/use-chat-session.tsx` | All CRUD via sessions API; IndexedDB migration logic |
| `src/hooks/use-tools.tsx` | `TavilySearchResults` → `TavilySearch`; conditional init |
| `src/hooks/use-model-list.tsx` | Ollama disabled by default |
| `src/hooks/use-record-voice.tsx` | `console.log` → `console.warn` |
| `src/components/chat-input.tsx` | `!.assistant.key` → `?.assistant.key` (null safety) |
| `src/components/messages/use-clipboard.tsx` | Fixed broken state variable |
| `src/components/layout/main-layout.tsx` | Removed duplicate `<Toaster>` |
| `src/components/settings/models/anthropic.tsx` | Removed unused `AlertTitle` import |
| `src/components/settings/models/ollama.tsx` | Removed debug console.log |
| `src/components/settings/data.tsx` | Removed debug console.log statements |
| `src/tools/memory.ts` | Removed debug console.log statements |
| All icon files (25+) | `@phosphor-icons` / `@hugeicons` → `lucide-react`; removed `weight=` props |
| `artifacts/api-server/src/routes/anthropic.ts` | Forward upstream content-type; add try/catch |
| `artifacts/api-server/src/routes/extract.ts` | Added SSRF validation + timeout + size cap |
| `artifacts/api-server/src/routes/og.ts` | Added SSRF validation |
| `artifacts/api-server/src/routes/speechToText.ts` | Added try/catch error handling |

---

## Known Remaining Issues

1. **Supabase community bots/prompts** — `lib/supabase.ts` is a stub. The `/api/bots` and `/api/prompts` routes return empty arrays unless `SUPABASE_URL` and `SUPABASE_ANON_KEY` are configured. This is intentional — these are optional community features.

2. **Ollama** — Disabled by default. Users with a remote Ollama instance can enable it via Settings → Models → Ollama. No local Ollama is available in the Replit container.

3. **Voice recording** — Works in Chrome/Edge. May not work in Safari due to `MediaRecorder` API limitations. The `use-record-voice.tsx` hook catches errors gracefully.

4. **Image attachments** — Requires an OpenAI API key. Images are resized client-side via `react-image-file-resizer` before being sent to the API.

5. **Tavily web search** — Requires a Tavily API key entered in Settings. Without it, the web search plugin button shows but does nothing.

6. **`src/app/` directory** — The Next.js `app/` folder structure was kept as plain React component files. This is slightly non-standard for a Vite project but works fine and avoids unnecessary restructuring.

---

## How to Run Locally (Windows)

### Prerequisites

Install these before starting:

- **Node.js 20+** — download from https://nodejs.org (choose LTS)
- **pnpm** — open a terminal and run:
  ```
  npm install -g pnpm
  ```
- **PostgreSQL** — download from https://www.postgresql.org/download/windows/ (or use a cloud database like Neon.tech)
- **Git** — https://git-scm.com/download/win

### Step 1: Clone and Install

```bash
git clone <your-repo-url>
cd <project-folder>
pnpm install
```

### Step 2: Set Up Environment Variables

Create a file called `.env` in the project root:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/chathub
PORT=3000
API_PORT=8080
BASE_PATH=/
NODE_ENV=development
```

- Replace `username`, `password`, and `chathub` with your PostgreSQL credentials
- If using Neon.tech, copy the connection string they give you

### Step 3: Create the Database Tables

```bash
pnpm --filter @workspace/db run push
```

This creates all the tables automatically.

### Step 4: Start the Backend

Open a terminal window and run:

```bash
pnpm --filter @workspace/api-server run dev
```

Leave this running. You should see: `Server listening on port 8080`

### Step 5: Start the Frontend

Open a **second** terminal window and run:

```bash
pnpm --filter @workspace/chathub run dev
```

You should see: `Local: http://localhost:3000/`

### Step 6: Open the App

Go to http://localhost:3000 in your browser.

> **Note on Replit Auth:** The login button uses Replit's OIDC provider, which only works when deployed on Replit. For local testing, you may need to bypass the `AuthGate` temporarily by commenting it out in `App.tsx` and hardcoding a mock user in the backend's auth middleware.

### Step 7: Enter Your API Keys

Click the settings gear icon → Models → enter your OpenAI and/or Anthropic API key. These are stored in your browser only.

---

## How to Deploy on Replit

Replit handles most deployment complexity automatically. Here's what you need to know:

### Required Secrets (set in Replit Secrets panel)

| Secret Name | Where to get it | Required |
|---|---|---|
| `DATABASE_URL` | Replit PostgreSQL integration → copy connection string | Yes |
| `SESSION_SECRET` | Generate with: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | Recommended |
| `SUPABASE_URL` | Supabase dashboard (only for community bots/prompts feature) | No |
| `SUPABASE_ANON_KEY` | Supabase dashboard | No |

> **`REPL_ID`, `REPLIT_DOMAINS`, `PORT`, `BASE_PATH`** are set automatically by Replit — do not set these manually.

### Deploy Steps

1. Go to your Replit project
2. Click the **Deploy** button in the top bar
3. Choose **Reserved VM** (recommended for always-on) or **Autoscale**
4. Make sure `DATABASE_URL` is set in Secrets
5. Click **Deploy**

Replit will build both the frontend and backend, run health checks, and give you a `.replit.app` domain.

### After Deploying

- The first time users visit, they must log in with their Replit account
- Their chat history syncs across all devices automatically
- API keys (OpenAI, Anthropic, etc.) still need to be entered by each user in Settings — they are stored per-browser

### Updating

Push changes to your Replit project and click **Redeploy** in the Deployments panel. The database schema is preserved between deployments — run `pnpm --filter @workspace/db run push` if you change the schema.
