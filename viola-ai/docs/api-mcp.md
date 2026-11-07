# Viola AI External API and MCP

Base URL: `https://ai.violakrd.com`

OpenAPI: `https://ai.violakrd.com/api/openapi`

Health: `https://ai.violakrd.com/api/health`

Uploads and vision: `docs/uploads-vision.md`

## Authentication

Create a personal key in **Developer Access**. The full value is shown once.

```http
Authorization: Bearer viola_...
```

Keys expire after 90 days unless **Never expires** is selected. Store them in a secrets manager. Never put them in source code, memory documents, or chat prompts.

## Scopes

| Scope | Access |
| --- | --- |
| `chat:read` | Read own conversations and messages |
| `chat:write` | Create conversations and send messages |
| `memory:read` | Read own Markdown memory files |
| `memory:write` | Create, update, and delete own Markdown memory files |
| `mcp:use` | Connect to MCP; tool scope still applies |
| `admin:read` | Super admin read-only MCP tools |
| `admin:write` | Reserved for super-admin governance automation |

## API

### Create conversation

```bash
curl -X POST https://ai.violakrd.com/api/v1/conversations \
  -H "Authorization: Bearer $VIOLA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"title":"Launch review","modelId":"gpt-4o-mini"}'
```

### Stream a message

```bash
curl -N -X POST https://ai.violakrd.com/api/v1/conversations/CONVERSATION_ID/messages \
  -H "Authorization: Bearer $VIOLA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"message":"Summarize launch blockers."}'
```

SSE events: `init`, `content`, `done`, `error`.

### Read/update Markdown memory

```bash
curl "https://ai.violakrd.com/api/v1/memory?path=/areas/launch.md" \
  -H "Authorization: Bearer $VIOLA_API_KEY"
```

Writes require an `.md` path, YAML frontmatter, and `if_version`. Use `"new"` only for creation.

## MCP

Endpoint: `https://ai.violakrd.com/mcp`

Transport: Streamable HTTP JSON-RPC.

1. Send `initialize` with a bearer key containing `mcp:use`.
2. Call `tools/list`.
3. Call `tools/call`.

User tools: `conversations_list`, `memory_list`, `memory_read`, `memory_write`.

Super-admin read tools: `admin_users_list`, `admin_conversations_list`, `admin_conversation_get`, `admin_models_list`, `admin_usage_get`.

## Node.js MCP client

```js
const response = await fetch('https://ai.violakrd.com/mcp', {
  method: 'POST',
  headers: { Authorization: `Bearer ${process.env.VIOLA_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
});
console.log(await response.json());
```

## Python MCP client

```python
import os, requests
response = requests.post('https://ai.violakrd.com/mcp', headers={'Authorization': f"Bearer {os.environ['VIOLA_API_KEY']}"}, json={'jsonrpc': '2.0', 'id': 1, 'method': 'tools/list', 'params': {}})
print(response.json())
```

Every external API/MCP action is recorded in `ApiAccessLog`. Destructive administration is intentionally unavailable through MCP.

## Hostinger Cron

Configure a daily Hostinger HTTP cron request:

```http
POST https://ai.violakrd.com/api/cron/consolidate
Authorization: Bearer <CRON_SECRET>
```

Use a unique `CRON_SECRET`; never use an API key. The endpoint runs at most once per ten minutes and retains the database lock.

## Deployment Check

```bash
npx prisma migrate deploy
npm run build
npm start
curl --fail https://ai.violakrd.com/api/health
```
