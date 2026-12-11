# Architecture notes

## Data flow
1. **Ingest.** Text arrives from paste, PDF upload, a Gmail scan (browser calls the Gmail API with a read-only token) or a Calendar import.
2. **Guard.** `guard()` strips hidden characters/markup and flags instruction-like text.
3. **Extract.** `/api/extract` asks Gemini for a JSON-schema answer. `sanitizeItems()` validates every field and checks each quote really appears in the source. If Gemini is unavailable the rules engine (chrono-node + patterns) answers instead.
4. **Trust.** Items from a flagged source are forced to low confidence. Auto-add only accepts high-confidence, dated, unflagged items; the rest wait in Review.
5. **Store.** `getStore()` returns the Supabase store for real accounts or the localStorage store for demo mode. Both implement the same `Store` interface.
6. **Index.** For signed-in users, sources are chunked, embedded (768-dim) and saved in `chunks` with a generated full-text column.

## Retrieval
`match_chunks()` (SQL) runs a vector search and a full-text search, then fuses the two rankings with reciprocal rank fusion (`1/(60+rank)`). The top 8 are re-ranked by an LLM call that returns the best 4. Without a key the code falls back to in-memory keyword scoring.

## Agents
- **Ask Sorted** (`agent.ts`): read tools only (`list_items`, `search_messages`), up to 4 tool turns.
- **AI Agent** (`actionAgent.ts`): same read tools plus *proposal* tools. A proposal tool call only appends to a list and tells the model it is queued. The browser shows the list; each approval runs `execute()` which re-validates arguments, performs the change through the store, and writes an undoable log entry.
- Tool output from messages is marked untrusted in the system prompt.

## Model resilience
Calls go through `trackedGenerate()` (timing, tokens, errors). The agent walks a list of current model IDs when one returns an error such as “no longer available to new users”. The eval retries on rate-limit errors.

## Why these trade-offs
- **Browser-side Gmail scan:** avoids storing Google refresh tokens on a server, which keeps the app free and simpler to secure.
- **Proposals instead of autonomy:** an assistant that reads email is an attack surface; approval gates make a successful injection harmless.
- **Rules baseline:** gives the evals something honest to beat.
