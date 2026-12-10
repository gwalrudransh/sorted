import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { TOOL_DECLARATIONS, runTool, type Context } from "@/lib/ai/tools";
import { sampleData } from "@/lib/store/sample";
import { SUPABASE_ANON_KEY, SUPABASE_ENABLED, SUPABASE_URL } from "@/lib/supabase/config";
import type { Item, Source } from "@/lib/types";

/**
 * A small MCP server (Streamable HTTP, JSON-RPC) so other AI apps (Claude, Cursor…) can ask Sorted
 * about a user's deadlines. Send `Authorization: Bearer <Supabase access token>` to read your own
 * data (row-level security applies). Without a token it serves the demo data.
 */
async function loadContext(auth: string | null): Promise<Context> {
  if (!SUPABASE_ENABLED || !auth?.startsWith("Bearer ")) return sampleData();
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: auth } } });
  const [i, s] = await Promise.all([sb.from("items").select("*").eq("status", "active").limit(300), sb.from("sources").select("*").limit(200)]);
  const items = (i.data ?? []).map((r) => ({
    id: r.id, kind: r.kind, title: r.title, due: r.due_date ? (r.due_time ? `${r.due_date}T${String(r.due_time).slice(0, 5)}` : r.due_date) : null,
    hasTime: Boolean(r.due_time), confidence: r.confidence, sourceQuote: r.source_quote ?? "", note: r.note, amount: r.amount, company: r.company,
    role: r.role, jobStage: r.job_stage, status: r.status, sourceId: r.source_id, createdAt: r.created_at, completedAt: r.completed_at,
  })) as Item[];
  const sources = (s.data ?? []).map((r) => ({ id: r.id, type: r.type, title: r.title, content: r.content, summary: r.summary, fileName: r.file_name, createdAt: r.created_at })) as Source[];
  return { items, sources };
}

const rpc = (id: unknown, result: unknown) => NextResponse.json({ jsonrpc: "2.0", id, result });
const rpcErr = (id: unknown, code: number, message: string) => NextResponse.json({ jsonrpc: "2.0", id, error: { code, message } });

export async function POST(req: Request) {
  const msg = await req.json().catch(() => null);
  if (!msg || msg.jsonrpc !== "2.0") return rpcErr(null, -32600, "Invalid request");
  const { id, method, params } = msg;
  if (method === "initialize")
    return rpc(id, { protocolVersion: params?.protocolVersion ?? "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "sorted", version: "0.1.0" } });
  if (method === "notifications/initialized") return new NextResponse(null, { status: 202 });
  if (method === "ping") return rpc(id, {});
  if (method === "tools/list")
    return rpc(id, { tools: TOOL_DECLARATIONS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.parametersJsonSchema })) });
  if (method === "tools/call") {
    if (!TOOL_DECLARATIONS.some((t) => t.name === params?.name)) return rpcErr(id, -32602, "Unknown tool");
    try {
      const ctx = await loadContext(req.headers.get("authorization"));
      const r = await runTool(params.name, params.arguments ?? {}, ctx);
      return rpc(id, { content: [{ type: "text", text: r.text }] });
    } catch (e) {
      return rpc(id, { isError: true, content: [{ type: "text", text: `Failed: ${(e as Error).message}` }] });
    }
  }
  return rpcErr(id, -32601, "Method not found");
}

export async function GET() {
  return NextResponse.json({ name: "sorted-mcp", usage: "POST JSON-RPC 2.0 (initialize, tools/list, tools/call)" });
}
