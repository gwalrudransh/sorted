# Sorted

**Your life admin, handled.** Sorted reads your emails, messages, PDFs and notes, finds every deadline, bill, task and job application, and keeps them in one place with reminders.

**Live demo:** https://sorted-13cu.vercel.app  (click **Try the demo, no sign-up**)

## What it does
- **Smart inbox:** paste an email or message, or upload a PDF. The AI pulls out deadlines, bills, appointments, replies you owe, promises and job updates, each with the exact quote it came from.
- **You stay in control:** sure items are added automatically, unsure ones wait in **Review** with the original message highlighted.
- **Home screen that fits you:** an onboarding quiz decides which boxes appear (overdue, today, money, waiting on others, job tracker…).
- **Ask Sorted:** ask "what's due this week?" or "what did Aman ask me?".
- **Job tracker, calendar with clash warnings, search, activity log.**

## AI engineering
| Concept | Where |
|---|---|
| Structured extraction (Gemini + JSON schema, validated output, rules fallback) | `src/lib/extract` |
| **Prompt-injection defence** (hidden-text stripping, detection, data/instruction separation, low-trust handling) | `src/lib/ai/guard.ts` |
| **RAG**: chunking, embeddings, **hybrid search in Postgres (pgvector + full-text, reciprocal rank fusion)**, LLM re-rank | `src/lib/ai/rag.ts`, `dbrag.ts`, `supabase/migrations/002_ai.sql` |
| Tool-using agent (`list_items`, `search_messages`) with visible steps and citations | `src/lib/ai/agent.ts` |
| **MCP server** (JSON-RPC over HTTP) exposing the same tools to other AI apps | `src/app/api/mcp/route.ts` |
| **Evals**: 45 labelled messages + 12 security cases, compared across models and a no-AI baseline | `src/lib/eval`, `/app/ai` |
| **Observability**: every AI call logged with tokens, latency and errors | `src/lib/ai/telemetry.ts`, `/app/ai` |

Try the MCP server: `curl -X POST <site>/api/mcp -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`

## Stack
Next.js 16 (App Router), React 19, Tailwind 4, TypeScript, Supabase (auth + Postgres with row-level security), Google Gemini (free tier), Vercel.

## Run it yourself
```bash
npm install
cp .env.example .env.local   # optional: add Supabase and Gemini keys
npm run dev
```
With no keys it runs in demo mode: data stays in your browser and a rules engine replaces Gemini. Run `supabase/schema.sql`, then `supabase/migrations/002_ai.sql`, in the Supabase SQL editor to enable real accounts, vector search and AI logging.

## Honest limits
- Gmail is the only source that can be read automatically. LinkedIn and Instagram don't allow reading personal messages, so those use Share.
- WhatsApp's official API only works with business numbers, so the WhatsApp bot is a demo.
- Apple and phone sign-in need paid services and are switched off.
