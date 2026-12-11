<div align="center">

# sorted.

**Your life admin, handled.**
An AI assistant that reads your email, messages, PDFs and notes, finds every deadline, bill, task and job application, and — with your approval — does the admin for you.

[**Live demo**](https://sorted-omega-eight.vercel.app) · click **“Try the demo, no sign-up”**

![Next.js](https://img.shields.io/badge/Next.js_16-000?logo=nextdotjs) ![React](https://img.shields.io/badge/React_19-149ECA?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Tailwind](https://img.shields.io/badge/Tailwind_4-06B6D4?logo=tailwindcss&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white) ![Gemini](https://img.shields.io/badge/Gemini_API-8E75B2?logo=googlegemini&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-000?logo=vercel)

![Today screen](docs/screenshots/02-today.png)

</div>

---

## Contents
[What it does](#what-it-does) · [The AI engineering](#the-ai-engineering) · [Architecture](#architecture) · [Try it](#try-it-in-60-seconds) · [Run it yourself](#run-it-yourself) · [Setup guide](#full-setup-guide) · [Security and privacy](#security-and-privacy) · [Honest limits](#honest-limits) · [Project map](#project-map) · [Roadmap](#roadmap)

## What it does

Most people lose track of deadlines because they live inside emails and chats. Sorted pulls them out for you.

| | |
|---|---|
| 📥 **Smart inbox** | Paste an email or message, upload a PDF, or scan Gmail. The AI extracts deadlines, bills, appointments, replies you owe, promises and job updates — each with the exact quote it came from. |
| ✅ **You stay in control** | Sure things are added automatically; unsure ones wait in **Review** with the original text highlighted. |
| 🤖 **AI Agent** | Give it a job (“handle my Review inbox”, “plan my week”). It reads your data, plans, and *proposes* actions. **Nothing happens until you approve**, and every action has Undo and an audit log. |
| ✨ **Ask Sorted** | Ask “what’s due this week?” or “what did Aman ask me?” — answers cite the messages they came from. |
| 🏠 **A home that fits you** | An 8-question onboarding decides which boxes you see (overdue, today, money, waiting on others, job tracker…). |
| 💼 **Job tracker, 📅 calendar with clash warnings, 🔎 search, 🧾 activity log** | |
| 🔌 **Integrations** | Gmail (read-only scan), Google Calendar (import events, add deadlines), daily email brief, MCP server for other AI apps. |

<table>
<tr>
<td><img src="docs/screenshots/01-sign-in.png" alt="Sign in"></td>
<td><img src="docs/screenshots/03-review.png" alt="Review inbox"></td>
</tr>
<tr>
<td><img src="docs/screenshots/04-agent.png" alt="AI Agent with approvals"></td>
<td><img src="docs/screenshots/06-settings.png" alt="Connected apps"></td>
</tr>
</table>

## The AI engineering

This is not “a prompt in a box”. Each concept below is implemented, tested, and visible in the app.

| Concept | What it does here | Code |
|---|---|---|
| **Structured extraction** | Gemini returns a strict JSON schema; output is validated (bad dates, fake quotes and unknown types are dropped or downgraded). A rules engine is the fallback *and* the eval baseline. | [`src/lib/extract`](src/lib/extract) |
| **Prompt-injection defence** | Emails are untrusted text. Hidden characters/markup are stripped, instruction-like text is detected, the model is told the source is data only, output is schema-checked, and suspicious messages are capped at low confidence and never auto-added. | [`src/lib/ai/guard.ts`](src/lib/ai/guard.ts) |
| **RAG with hybrid search** | Messages are chunked and embedded into Postgres (**pgvector**). Queries combine meaning (vector) and keywords (full-text) with **reciprocal rank fusion**, then Gemini **re-ranks** the shortlist. Answers cite their sources. | [`src/lib/ai/rag.ts`](src/lib/ai/rag.ts), [`dbrag.ts`](src/lib/ai/dbrag.ts), [`002_ai.sql`](supabase/migrations/002_ai.sql) |
| **Tool-using agents** | *Ask Sorted* picks between read tools. The *AI Agent* adds action tools (create, update, complete, resolve, draft reply, calendar) that can only **propose** — a human-in-the-loop approval gate sits between the model and any change. | [`agent.ts`](src/lib/ai/agent.ts), [`actionAgent.ts`](src/lib/ai/actionAgent.ts), [`agentExec.ts`](src/lib/agentExec.ts) |
| **MCP server** | `POST /api/mcp` speaks the Model Context Protocol (JSON-RPC over HTTP) so Claude, Cursor and other AI apps can query your deadlines. | [`src/app/api/mcp`](src/app/api/mcp/route.ts) |
| **Evaluations** | 45 labelled messages + 12 security cases (8 attacks, 4 harmless look-alikes) run against a no-AI baseline and three Gemini models, with accuracy, speed and token charts. | [`src/lib/eval`](src/lib/eval), `/app/ai` |
| **Observability** | Every AI call is logged with model, tokens, latency and errors, and charted on the AI lab page. | [`telemetry.ts`](src/lib/ai/telemetry.ts) |

Baseline result (no AI, rules only): **26/45 extraction, 12/12 security.** Run the eval at `/app/ai` after adding a Gemini key to see the models beat it.

Try the MCP server:
```bash
curl -X POST https://sorted-omega-eight.vercel.app/api/mcp \
  -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Architecture

```mermaid
flowchart LR
  subgraph Sources
    G[Gmail API] --- P[Paste / PDF / notes]
    C[Google Calendar]
  end
  Sources --> X[/api/extract/]
  X --> GU{Injection guard}
  GU --> L[Gemini · JSON schema]
  GU -. fallback .-> R[Rules engine]
  L --> V[Validate & sanitize]
  R --> V
  V --> DB[(Supabase Postgres<br/>items · sources · chunks · ai_calls)]
  DB --> UI[Next.js app]
  DB --> RAG[Hybrid search<br/>pgvector + full-text + re-rank]
  RAG --> A[Ask Sorted]
  RAG --> AG[AI Agent]
  AG -->|proposals| H{Human approval}
  H -->|approved| DB
  DB --> M[/api/mcp/] --> O[Other AI apps]
  DB --> CR[Vercel Cron] --> E[Daily email brief]
```

**Demo mode:** without Supabase keys (or after clicking *Try the demo*) everything runs in the browser with sample data, so anyone can explore with zero setup.

## Try it in 60 seconds

1. Open the [live demo](https://sorted-omega-eight.vercel.app) and click **Try the demo, no sign-up**.
2. Click **＋ Add email, PDF or note** and paste: `Please submit the project report by tomorrow 5 PM and reply to Prof. Mehta by Friday.`
3. Open **AI Agent → Handle my Review inbox** and approve an action, then press **Undo**.
4. Open **Settings → AI lab** to see the evals and observability.

## Run it yourself

```bash
git clone https://github.com/gwalrudransh/sorted.git
cd sorted
npm install
cp .env.example .env.local   # optional
npm run dev                  # http://localhost:3000
```
With **no keys** the app runs in demo mode (data stays in your browser, rules engine replaces Gemini). Add keys one at a time to unlock more:

| Variable | Needed for | Where to get it (free) |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Real accounts, saved data | [supabase.com](https://supabase.com) → Project Settings → API |
| `GEMINI_API_KEY` | AI extraction, agents, embeddings | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| `GEMINI_MODEL` *(optional)* | Override the default model | — |
| `RESEND_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `SITE_URL` | Daily email brief (server only) | [resend.com](https://resend.com), Supabase → API Keys |

> `NEXT_PUBLIC_*` values are bundled into the browser. Never put secrets in them.

## Full setup guide

<details>
<summary><b>1. Database (Supabase)</b></summary>

1. Create a free project at supabase.com.
2. In **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql), then [`supabase/migrations/002_ai.sql`](supabase/migrations/002_ai.sql) (adds pgvector search and AI logging).
3. **Authentication → Providers → Email**: turn **Confirm email** off for easy demos.
4. **Authentication → URL Configuration**: set **Site URL** to your deployed address and add `https://<your-site>/**` under **Redirect URLs**.
</details>

<details>
<summary><b>2. Gemini key</b></summary>

Create a key at aistudio.google.com/apikey and set `GEMINI_API_KEY`. The default model is `gemini-3.5-flash-lite`; the agent falls back through other current models if one is unavailable. Free keys are rate-limited, so the eval paces itself and retries.
</details>

<details>
<summary><b>3. Gmail and Google Calendar (optional)</b></summary>

1. Google Cloud → new project → enable **Gmail API** and **Google Calendar API**.
2. **OAuth consent screen** → External → add yourself (and others) as **Test users** → add scopes `gmail.readonly` and `calendar.events`.
3. **Credentials → OAuth client ID → Web application**, redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Paste the Client ID and secret into Supabase → **Authentication → Providers → Google**.
5. In the app: **Settings → Connect** (Gmail or Calendar), then **Scan Gmail now** / **Sync calendar now**.

While the app is in Google’s *Testing* mode only listed test users can connect. Gmail access is read-only and runs in your browser.
</details>

<details>
<summary><b>4. Daily email brief (optional)</b></summary>

Set `RESEND_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` and `SITE_URL` in Vercel. [`vercel.json`](vercel.json) schedules `/api/cron/reminders` at 8:00 AM India time. Resend’s free test sender only delivers to the address you signed up with until you verify a domain.
</details>

<details>
<summary><b>5. Deploy (Vercel)</b></summary>

Import the repo at vercel.com, add the environment variables above, and deploy. Redeploy after changing any `NEXT_PUBLIC_*` value, because those are baked in at build time.
</details>

## Security and privacy

- **Row-level security** on every table: users can only read and write their own rows.
- **Untrusted input:** all email/PDF text goes through the injection guard; the model can never change data directly — the agent only proposes, and a person approves each action. Approved actions are validated again before they run.
- **Least privilege:** Gmail is read-only; the Gmail token stays in the browser and is never stored on the server.
- **No secrets in the client.** Service-role and API keys are server-only. `.env*` files are git-ignored.
- **Your data, your control:** *Settings → Delete all my data* removes everything.

## Honest limits

- Gmail is the only source that can be read automatically. LinkedIn and Instagram don’t allow reading personal messages, so those use Share/forward.
- WhatsApp’s official API only supports business numbers, so the WhatsApp bot is a demo; the Telegram bot is planned.
- Google’s *Testing* mode caps Gmail access to listed test users until the app passes Google’s review.
- Apple and phone sign-in need paid services and are switched off.
- The Gmail connection lasts about an hour and must be reconnected.
- Free Gemini keys are rate-limited and models change often (the repo handles this with a fallback chain).

## Project map

```
src/
  app/
    page.tsx               sign-in
    onboarding/            8-question setup that shapes the home screen
    app/                   Today · AI Agent · Review · Calendar · Jobs · Search · Settings · AI lab
    api/
      extract/             text/PDF → items
      ask/ agent/          Ask Sorted and the approval-based agent
      mcp/                 Model Context Protocol server
      eval/ telemetry/     evaluations and AI call logs
      index-source/        embeds saved messages for search
      cron/reminders/      daily email brief
  lib/
    ai/                    guard · rag · dbrag · tools · agent · actionAgent · telemetry
    extract/               Gemini extraction, sanitiser, rules fallback
    eval/                  labelled test sets
    store/                 Supabase store + browser demo store
supabase/                  schema.sql, migrations/002_ai.sql
docs/                      screenshots, architecture notes
```

More detail in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Roadmap

- [ ] Telegram bot (free) and WhatsApp bot with a Meta test number
- [ ] Memory: learn which senders and tasks matter to you
- [ ] Streaming agent responses
- [ ] Installable app (PWA) with Share-to-Sorted on Android
- [ ] Google OAuth verification for public Gmail access

## Author

Built by [Rudransh](https://github.com/gwalrudransh).

## License

MIT — see [LICENSE](LICENSE).
