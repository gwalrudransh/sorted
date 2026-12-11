import type { Item, Source } from "@/lib/types";
import { bucketOf, fmtDue } from "@/lib/dates";
import { retrieve, type Hit } from "./rag";

export interface Context { items: Item[]; sources: Source[]; retriever?: (query: string) => Promise<Hit[]> }

export const TOOL_DECLARATIONS = [
  {
    name: "search_messages",
    description: "Semantic search over the user's saved emails, messages, PDFs and notes. Use for questions about what someone said or what a document contains.",
    parametersJsonSchema: { type: "object", properties: { query: { type: "string", description: "What to look for" } }, required: ["query"] },
  },
  {
    name: "list_items",
    description: "List the user's tracked items (deadlines, bills, tasks, jobs). Use for 'what is due' style questions.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        when: { type: "string", enum: ["overdue", "today", "week", "later", "all"], description: "Time window" },
        kind: { type: "string", enum: ["deadline", "task", "bill", "appointment", "reply", "promise", "job", "any"] },
        status: { type: "string", enum: ["active", "suggested", "done"], description: "active (default), suggested (waiting in Review) or done" },
      },
    },
  },
] as const;

export interface ToolResult { text: string; hits?: Hit[] }

export async function runTool(name: string, args: Record<string, unknown>, ctx: Context): Promise<ToolResult> {
  if (name === "search_messages") {
    const q = String(args.query ?? "");
    const hits = ctx.retriever ? await ctx.retriever(q).catch(() => retrieve(q, ctx.sources, 4)) : await retrieve(q, ctx.sources, 4);
    if (!hits.length) return { text: "No saved messages matched.", hits };
    return { text: hits.map((h, i) => `[${i + 1}] (${h.sourceTitle}) ${h.text}`).join("\n\n"), hits };
  }
  if (name === "list_items") {
    const when = String(args.when ?? "all");
    const kind = String(args.kind ?? "any");
    const status = String(args.status ?? "active");
    const list = ctx.items.filter((i) => i.status === status && (kind === "any" || i.kind === kind) && (when === "all" || bucketOf(i) === when || (when === "week" && bucketOf(i) === "today")));
    if (!list.length) return { text: "No matching items." };
    return { text: list.slice(0, 25).map((i) => `- [id ${i.id}] ${i.title} (${i.kind}, ${fmtDue(i)}${i.amount ? ", " + i.amount : ""}, confidence ${i.confidence}${i.note ? ", note: " + i.note : ""})`).join("\n") };
  }
  return { text: `Unknown tool ${name}` };
}
