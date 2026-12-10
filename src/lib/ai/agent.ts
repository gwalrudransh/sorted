import { GoogleGenAI, type Content } from "@google/genai";
import { TOOL_DECLARATIONS, runTool, type Context } from "./tools";
import type { Hit } from "./rag";

export interface Step { tool: string; args: Record<string, unknown> }
export interface AgentAnswer { answer: string; steps: Step[]; citations: { sourceId: string; title: string; quote: string }[]; engine: "gemini-agent" | "rules-agent" }

const SYSTEM = `You are Sorted, a personal life-admin assistant. Answer using ONLY the tools: list_items for what is due or tracked, search_messages for what saved messages say. Call a tool before answering. Be brief, friendly and specific. If the tools return nothing, say you couldn't find it. Never invent dates. Today is {today}.`;

export async function runAgent(question: string, ctx: Context, today: string): Promise<AgentAnswer> {
  const steps: Step[] = [];
  const hits: Hit[] = [];
  const cites = () => dedupe(hits).map((h) => ({ sourceId: h.sourceId, title: h.sourceTitle, quote: h.text.slice(0, 160) }));

  if (process.env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const contents: Content[] = [{ role: "user", parts: [{ text: question }] }];
      for (let turn = 0; turn < 4; turn++) {
        const res = await ai.models.generateContent({
          model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
          contents,
          config: { systemInstruction: SYSTEM.replace("{today}", today), tools: [{ functionDeclarations: [...TOOL_DECLARATIONS] }], temperature: 0.2 },
        });
        const calls = res.functionCalls;
        if (!calls?.length) return { answer: res.text ?? "I couldn't work that out.", steps, citations: cites(), engine: "gemini-agent" };
        contents.push(res.candidates![0].content!);
        const parts = [];
        for (const c of calls) {
          const args = (c.args ?? {}) as Record<string, unknown>;
          steps.push({ tool: c.name!, args });
          const r = await runTool(c.name!, args, ctx);
          if (r.hits) hits.push(...r.hits);
          parts.push({ functionResponse: { name: c.name!, response: { result: r.text } } });
        }
        contents.push({ role: "user", parts });
      }
    } catch (e) {
      console.error("[agent] Gemini failed, using rules agent:", e);
      steps.length = 0; hits.length = 0;
    }
  }

  // Rules agent: same tools, but the tool choice is keyword-based.
  const t = question.toLowerCase();
  const when = /overdue|late|missed/.test(t) ? "overdue" : /today/.test(t) ? "today" : /week|soon|upcoming/.test(t) ? "week" : "all";
  const kind = /bill|pay|money|rent/.test(t) ? "bill" : /job|interview|applic/.test(t) ? "job" : "any";
  const asksContent = /said|send|sent|email|message|mail|about|notes?|who|why|what does/.test(t);
  let text = "";
  if (!asksContent || /due|deadline|overdue|bill|pay/.test(t)) {
    steps.push({ tool: "list_items", args: { when, kind } });
    text += (await runTool("list_items", { when, kind }, ctx)).text;
  }
  if (asksContent || !text || text === "No matching items.") {
    steps.push({ tool: "search_messages", args: { query: question } });
    const r = await runTool("search_messages", { query: question }, ctx);
    if (r.hits) hits.push(...r.hits);
    text = r.hits?.length ? `Here is what I found in your messages:\n${r.hits.map((h) => `• ${h.text.slice(0, 200)} (${h.sourceTitle})`).join("\n")}` : text || "I couldn't find that.";
  } else text = `Here is what I found:\n${text}`;
  return { answer: text, steps, citations: cites(), engine: "rules-agent" };
}

function dedupe(h: Hit[]) {
  const seen = new Set<string>();
  return h.filter((x) => (seen.has(x.sourceId + x.text) ? false : (seen.add(x.sourceId + x.text), true)));
}
