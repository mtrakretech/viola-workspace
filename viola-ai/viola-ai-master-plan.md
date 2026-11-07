# Viola AI — Master Build Plan
**A self-hosted ChatGPT-style platform with per-user model control and Claude-style persistent memory**

Target: single Next.js/Node.js project, deployable on Hostinger shared hosting (Node.js App feature), agency-internal launch (5–20 staff), open signup + admin approval.

---

## 0. Security note (read first)

The 9router key pasted in chat (`sk-33a514328f4977c1-...`) has now been seen by this conversation log. **Rotate it in the 9router dashboard before go-live** and never commit it to git. It belongs in a `.env` file only, referenced here as `NINEROUTER_API_KEY`. This plan never hardcodes it.

---

## 1. Goals & Non-Goals

**Goals**
- One deployable Next.js app (frontend + backend + admin) that runs on Hostinger's Node.js App Selector.
- Chat UI backed by any model exposed by the 9router OpenAI-compatible endpoint (`https://9router.mtrsoft.work/v1`).
- Super admin dashboard: approve users, assign which models each user can see, rename models per-user ("Fast Writer" instead of "gpt-4o-mini"), view/edit every user's memory, monitor token spend.
- A persistent, self-expanding, markdown-based memory system per user, modeled on the Claude memory system you're using right now — never forgets, stays cheap on tokens, admin-visible and admin-editable.
- Tight token-usage control everywhere (memory injection, chat history, summarization).
- Branded and shipped as **Viola AI**.

**Non-goals (v1)**
- Multi-tenant orgs / billing. This is one agency, one admin tier, staff users under it.
- Fine-tuning or hosting your own model — 9router is the only inference backend.
- Mobile app — responsive web only.

---

## 2. Tech Stack (and why, given shared hosting)

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 (App Router)**, single project | API routes + frontend in one deployable = one Node process = works with Hostinger's Node.js App Selector (Passenger-based, expects one entry point). |
| Language | TypeScript everywhere | Codex handles it well; catches schema drift between frontend/backend early. |
| DB | **MySQL** (Hostinger shared hosting already gives you a MySQL instance for free) via **Prisma ORM** | You don't need a new paid DB tier — reuse what shared hosting already includes. Prisma makes swapping to Postgres later (e.g. if you move to a VPS) a schema-only change. |
| Auth | **Auth.js (NextAuth) v5**, credentials provider + email verification, session via JWT in httpOnly cookie | No third-party auth cost; self-contained; works fine in a single-process deployment. |
| Model provider | 9router, OpenAI-compatible (`/v1/models`, `/v1/chat/completions`) | Already have it. Treated as a pluggable provider so a second provider can be added later without a rewrite. |
| Streaming | Server-Sent Events via Next.js Route Handlers (`ReadableStream`) | No WebSocket server needed — SSE works over plain HTTP, which Passenger/shared hosting handles fine. |
| Styling | Tailwind CSS + shadcn/ui | Fast, no extra runtime cost, matches your existing Viola design language. |
| Background jobs (memory consolidation, token-usage rollups) | **Hostinger HTTP cron** calling an authenticated route, DB-lock gated | Shared hosting process restarts make in-process schedulers unreliable. Hostinger invokes `/api/cron/consolidate` using `CRON_SECRET`; the DB lock prevents duplicate work. |
| File/markdown storage for memory | **Rows in MySQL**, not the filesystem | Shared hosting disk isn't guaranteed persistent/backed-up the way a DB is, and you need atomic versioned writes (see §6) — a DB row with a version column gives you that for free. Content is still literally markdown text, so it's exportable to real `.md` files any time. |
| Token counting | `tiktoken` (or `js-tiktoken` for edge-safety) with per-model fallback estimation | Needed for admin usage dashboards and for memory/context trimming decisions. |

Everything above ships in one `package.json`, one `next build`, one process — that's the shared-hosting constraint driving every choice.

---

## 3. Project Structure

```
viola-ai/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── app/
│   │   ├── (auth)/login, /signup, /pending-approval
│   │   ├── (chat)/ chat UI, conversation list, model switcher
│   │   ├── (admin)/ admin/* — see §8
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── chat/route.ts          # SSE streaming chat endpoint
│   │       ├── models/route.ts        # fetch + cache 9router model list
│   │       ├── memory/route.ts        # CRUD for memory files (admin + agent tool calls)
│   │       ├── admin/users/route.ts
│   │       ├── admin/models/route.ts  # per-user model assignment + display names
│   │       └── admin/usage/route.ts
│   ├── lib/
│   │   ├── providers/ninerouter.ts    # thin client: listModels(), chatCompletion()
│   │   ├── memory/                    # the memory engine — see §6
│   │   │   ├── tools.ts               # memory_read/write/str_replace/append/list/delete
│   │   │   ├── injector.ts            # builds the per-turn memory context
│   │   │   ├── consolidate.ts         # self-improvement / compaction job
│   │   │   └── guardrails.ts          # privacy filters, size caps
│   │   ├── tokens.ts                  # counting + budget enforcement
│   │   └── auth.ts
│   └── components/
├── .env.example
└── package.json
```

Single repo, single build, single `npm start` — exactly what the Node.js App Selector expects (you point it at `npm run build && npm start` / a `server.js` entry).

---

## 4. Data Model (Prisma sketch)

```prisma
model User {
  id            String   @id @default(cuid())
  email         String   @unique
  passwordHash  String
  displayName   String
  role          Role     @default(STAFF)      // SUPER_ADMIN | STAFF
  status        Status   @default(PENDING)    // PENDING | APPROVED | SUSPENDED
  createdAt     DateTime @default(now())
  modelGrants   ModelGrant[]
  conversations Conversation[]
  memoryFiles   MemoryFile[]
  usageEvents   UsageEvent[]
}

model Model {
  id          String  @id                 // provider's raw model id, e.g. "gpt-4o-mini"
  contextSize Int?                        // from /v1/models if provided, else admin-set
  isActive    Boolean @default(true)       // admin can hide models globally
  grants      ModelGrant[]
}

model ModelGrant {
  id          String  @id @default(cuid())
  userId      String
  modelId     String
  displayName String                       // what THIS user sees, e.g. "Fast Writer"
  user        User  @relation(fields: [userId], references: [id])
  model       Model @relation(fields: [modelId], references: [id])
  @@unique([userId, modelId])
}

model Conversation {
  id        String   @id @default(cuid())
  userId    String
  title     String
  modelId   String
  createdAt DateTime @default(now())
  messages  Message[]
  user      User @relation(fields: [userId], references: [id])
}

model Message {
  id             String   @id @default(cuid())
  conversationId String
  role           String                     // user | assistant | tool
  content        String   @db.MediumText
  tokenCount     Int?
  createdAt      DateTime @default(now())
}

model MemoryFile {
  id          String   @id @default(cuid())
  userId      String
  path        String                        // "/profile.md", "/topics/food.md", ...
  content     String   @db.MediumText
  version     String                        // short hash, bumped on every write
  sizeBytes   Int
  updatedAt   DateTime @updatedAt
  user        User @relation(fields: [userId], references: [id])
  @@unique([userId, path])
}

model UsageEvent {
  id          String   @id @default(cuid())
  userId      String
  modelId     String
  promptTokens     Int
  completionTokens Int
  costEstimate     Float?
  createdAt        DateTime @default(now())
  user User @relation(fields: [userId], references: [id])
}

enum Role   { SUPER_ADMIN STAFF }
enum Status { PENDING APPROVED SUSPENDED }
```

---

## 5. Auth & Approval Flow

1. `/signup` — email + password + display name → user row created with `status = PENDING`.
2. User sees `/pending-approval` and cannot open chat until approved.
3. Super admin gets a dashboard badge + optional email notification for pending users.
4. Admin approves in **Admin → Users**, which flips `status = APPROVED` and — critically — **must also assign at least one model grant**, or the user logs in to an empty model switcher. Make grant-assignment part of the same approval action in the UI (single "Approve & assign models" form) so it can't be forgotten.
5. First super admin account is created via a seed script / one-time setup route that only works when zero users exist yet (classic "first user becomes owner" pattern) — this avoids needing to hand-edit the DB after deploy.
6. Sessions: JWT in httpOnly, secure, sameSite=lax cookie. Middleware (`src/middleware.ts`) protects `/chat/*` and `/admin/*` by role + status.

---

## 6. The Memory System (the important part)

This mirrors the system you're describing from this Claude conversation, adapted for a self-hosted multi-user product.

### 6.1 Structure — one markdown "filesystem" per user

Same taxonomy you already know:
- `/profile.md` — stable identity facts (role, company, standing preferences).
- `/topics/<domain>.md` — recurring facts by subject (e.g. `/topics/branding.md`).
- `/areas/<project>.md` — active projects/threads.
- `/people/<name>.md` — people the user works with.
- `/preferences.md` — how the assistant should respond to *this* user (tone, format).

Every file is real markdown with YAML frontmatter:
```md
---
name: profile
description: one-line summary shown in the file listing
sources: [chat]
aliases: []
---
- [stated] fact the user told the assistant directly
```
Storing `description` per file is what lets the injector show a cheap "table of contents" instead of dumping every file every turn (see 6.3).

### 6.2 Memory as tool calls, not a hidden RAG pipeline

Expose these as OpenAI-style function-calling tools to the model on every chat turn:

- `memory_list(path_prefix?)` → path, description, size, updatedAt for each file.
- `memory_read(path | path[])` → full content + version token.
- `memory_write(path, content, if_version)` → full overwrite, requires version match (optimistic concurrency) or the literal `"new"` for file creation.
- `memory_str_replace(path, old_str, new_str, if_version)` → targeted edit, rejected if `old_str` isn't unique.
- `memory_append(path, content, if_version)` → add a line at the end.
- `memory_delete(path, if_version)` → only ever called on explicit user request.

This is deliberately the same shape you're using with me right now — it lets the *model itself* decide what's worth remembering and where it goes, instead of you writing a separate classifier. Implement these as real backend route handlers in `lib/memory/tools.ts` that the chat route wires into the 9router `tools` array of the completion request (works as long as the underlying model you route to supports function calling — check this per-model, see §6.6).

### 6.3 What gets injected every turn (token control, part 1)

Never dump all memory files into context. Each turn, `injector.ts` builds:
1. `/profile.md` full content (small, capped).
2. `/preferences.md` full content (small, capped).
3. A **listing** of every other file: path + one-line `description` only (a few tokens each).
4. The system prompt instructs the model: "if a listed file looks relevant, call `memory_read` before answering; don't guess."

This is the same trick as your own memory system — the listing is nearly free, and full file content is only pulled in when it will actually change the answer.

### 6.4 Write rules (token control, part 2 + correctness)

- Files are size-capped (e.g. 8 KB soft cap). Writes that would exceed it are rejected with a message telling the model to consolidate instead of appending forever.
- `if_version` is mandatory on every write — prevents two concurrent chat tabs/devices from silently clobbering each other. A version mismatch returns current content so the model can merge and retry, exactly like the mechanism you're operating under right now.
- The system prompt for the underlying model should include your own filing rules, trimmed to what matters for this product: only durable, user-stated facts get written; no inferred psychology; no writing what was just fetched/generated; write during the conversation, not "at the end."

### 6.5 Self-improvement / consolidation job

A scheduled Hostinger HTTP cron invokes `POST /api/cron/consolidate` nightly with `Authorization: Bearer <CRON_SECRET>`:
1. Finds files near their size cap or with many small, overlapping bullet points.
2. Calls the model once per such file with an instruction to rewrite it more densely (merge duplicates, drop stale/superseded facts, keep frontmatter accurate).
3. Writes the result back with a normal versioned `memory_write` (same path as any other write — no special-cased "system" bypass).
4. Logs a diff to an admin-visible audit table (`MemoryAudit`) so nothing disappears silently — admin can always see what the consolidation job changed and revert from the log if needed.

This is what makes it "self-improving" without turning into an uncontrollable black box: the job uses the exact same tool contract the chat model uses, so its edits are auditable the same way.

### 6.6 Guardrails (`lib/memory/guardrails.ts`)

- Never store credentials, card numbers, government IDs — hard block regardless of what's asked, mirroring the `never_store` category you operate under.
- Admin-configurable toggle for "sensitive categories" (health, political, financial specifics) per workspace, off by default for an internal agency tool but there if you ever add external clients.
- If the currently-selected 9router model doesn't support function calling, fall back to a lighter memory mode: inject `/profile.md` + `/preferences.md` only, skip `memory_read`/`memory_write` tool exposure for that turn, and show a small UI badge ("memory tools unavailable for this model") so it's never a silent failure.

---

## 7. Chat Flow (per message)

1. Client posts to `/api/chat` (conversationId, message, modelId).
2. Server loads: system prompt + memory listing/profile (§6.3) + last N messages of the conversation (trimmed to fit the model's `contextSize` budget, oldest turns summarized rather than dropped once history gets long — reuse the same consolidation model call pattern as §6.5, but scoped to conversation history instead of memory files).
3. Server calls 9router `/v1/chat/completions` with `stream: true` and the memory tool schema attached.
4. If the model emits a tool call (`memory_read`, etc.), the server executes it against `lib/memory/tools.ts`, appends the tool result, and continues the completion loop (standard agent loop — same pattern as this very conversation).
5. Assistant tokens are streamed to the client via SSE as they arrive.
6. On completion, log `promptTokens`/`completionTokens` to `UsageEvent` (9router responses typically include `usage`; if a given upstream model doesn't return it, estimate via `tiktoken` as a fallback) for the admin usage dashboard.

---

## 8. Admin Dashboard

Route group `/admin`, gated to `role = SUPER_ADMIN`.

- **Users** — list, pending-approval queue, approve/suspend, role change, per-user model grants with custom display names (the "how its name will show in their dashboard" requirement — this is literally the `ModelGrant.displayName` field).
- **Models** — pulled live from `GET /v1/models` on 9router, cached (revalidate hourly, manual "refresh now" button); toggle global availability; set/override `contextSize` when the provider doesn't report one.
- **Memory browser** — pick any user, see their full file tree (same shape as your own memory listing), open any file, edit/delete, see the consolidation audit log for that user.
- **Usage** — token/cost by user, by model, by day; simple charts; CSV export.
- **Settings** — 9router base URL + key (stored encrypted, see §9), memory size caps, sensitive-category toggle, branding (app name/logo — defaults to "Viola AI").

---

## 9. Security Checklist

- 9router API key stored **encrypted at rest** (e.g. AES-256-GCM with a key from `ENCRYPTION_SECRET` env var), never sent to the client, only used server-side.
- Rate limiting per user on `/api/chat` (simple in-memory token-bucket is fine at 5–20 users; move to a shared store only if you scale past shared hosting).
- All admin routes re-check role server-side (never trust client-side role checks alone).
- Passwords: bcrypt/argon2 hashed, never logged.
- CSRF protection via Auth.js defaults + SameSite cookies.
- Input sanitization on anything rendered as markdown/HTML in chat (use a safe markdown renderer, no raw HTML passthrough).
- Audit log for admin actions (approve user, change model grant, edit/delete someone's memory file) — separate from the memory consolidation audit log in §6.5.

---

## 10. Deployment on Hostinger (Node.js App Selector)

1. In hPanel → Node.js: create an app, point it at the repo, set the entry point to your Next.js custom `server.js` (needed because the App Selector expects a single Node entry, not the default `next start` invocation — wrap it: `const next = require('next'); ...` in `server.js`, or use `next start` directly if hPanel's selector allows a custom start command — confirm which your plan supports before committing to the wrapper).
2. Set env vars in the hPanel Node.js UI (never commit `.env`): `DATABASE_URL`, `NINEROUTER_BASE_URL`, `NINEROUTER_API_KEY`, `AUTH_SECRET`, `ENCRYPTION_SECRET`, `CRON_SECRET`.
3. Point `DATABASE_URL` at the MySQL database already provisioned with your Hostinger plan; run `npx prisma migrate deploy` as a one-time deploy step.
4. `npm run build` then restart the Node app from hPanel after every deploy (or wire a simple deploy script if your plan gives SSH access).
5. Configure Hostinger Cron Jobs to call `POST https://ai.violakrd.com/api/cron/consolidate` nightly with `Authorization: Bearer <CRON_SECRET>`.
6. Keep an eye on Hostinger's Node.js memory/CPU limits for shared plans — if long SSE streams start hitting limits at higher usage, that's the signal to move just the Node process to a small VPS while keeping MySQL wherever's convenient.

---

## 11. Build Order (what to hand Codex, in sequence)

1. Scaffold Next.js + Prisma + MySQL connection, auth (signup/login/approval), role middleware.
2. 9router provider client (`listModels`, `chatCompletion` with streaming) + `/api/models` cached endpoint.
3. Admin: Users + Model Grants screens (this unblocks manual testing of everything after).
4. Chat UI + `/api/chat` SSE streaming, no memory yet — get raw chat working end-to-end first.
5. Memory engine: tools.ts, injector.ts, wire into the chat loop, memory browser in admin.
6. Usage tracking + admin usage dashboard.
7. Consolidation cron + audit log.
8. Security pass (rate limiting, encryption, input sanitization, CSRF check) + branding pass ("Viola AI" naming/logo throughout).
9. Deploy to Hostinger, smoke test with a real staff account end-to-end, rotate the 9router key one more time post-launch as a final precaution.

---

## 12. Open Decisions to Confirm Before/During Build

- Which specific 9router models support function calling (needed for §6.2/6.6) — check `/v1/models` response fields or test each model with a tool-call request before enabling memory tools for it by default.
- Whether staff need multiple concurrent conversations with different models (assumed yes, reflected in the `Conversation.modelId` field) or one active chat at a time.
- Retention policy for `UsageEvent` rows (assumed: keep indefinitely for now, revisit if the table grows large on shared hosting).
