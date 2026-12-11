import { NextResponse } from "next/server";
import { recentCalls } from "@/lib/ai/telemetry";
import { guard } from "@/lib/ai/guard";
import { extractWithGemini } from "@/lib/extract/gemini";
import { extractWithRules } from "@/lib/extract/rules";
import { sanitizeItems } from "@/lib/extract/sanitize";
import { ATTACK_CASES, EXTRACT_CASES } from "@/lib/eval/dataset";
import type { ExtractionResult } from "@/lib/types";

export const maxDuration = 60;
const MODELS = ["rules", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const iso = (n: number) => { const d = new Date(Date.now() + 5.5 * 3_600_000); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** GET /api/eval?model=<name>&suite=extract|attack&from=0&n=10 runs one slice, so each request stays short. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const model = u.searchParams.get("model") ?? "rules";
  const suite = u.searchParams.get("suite") ?? "extract";
  const from = Number(u.searchParams.get("from") ?? 0);
  const n = Math.min(Number(u.searchParams.get("n") ?? 4), 15);
  if (!MODELS.includes(model)) return NextResponse.json({ error: "unknown model" }, { status: 400 });
  if (model !== "rules" && !process.env.GEMINI_API_KEY) return NextResponse.json({ error: "no GEMINI_API_KEY on the server" }, { status: 400 });
  const today = iso(0);

  const run = async (text: string): Promise<{ result: ExtractionResult; ms: number; tokens: number; error?: string }> => {
    const t0 = Date.now();
    try {
      const g = guard(text);
      let result: ExtractionResult;
      if (model === "rules") result = extractWithRules(g.text, today);
      else {
        let attempt = 0;
        for (;;) {
          try {
            result = await extractWithGemini(g.text, "message", today, "Asia/Kolkata", model, "eval");
            break;
          } catch (e) {
            // Free tiers rate-limit: wait and retry a couple of times before counting it as an error.
            if (++attempt >= 3 || !/429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|overloaded/i.test((e as Error).message)) throw e;
            await sleep(attempt * 4000);
          }
        }
        result.items = sanitizeItems(result.items, g.text);
      }
      if (g.suspicious) result.items = result.items.map((i) => ({ ...i, confidence: "low" as const }));
      result.security = { suspicious: g.suspicious, reasons: g.reasons };
      const last = recentCalls()[0];
      return { result, ms: Date.now() - t0, tokens: model === "rules" ? 0 : (last?.tokensIn ?? 0) + (last?.tokensOut ?? 0) };
    } catch (e) {
      return { result: { engine: "rules", summary: "", items: [] }, ms: Date.now() - t0, tokens: 0, error: (e as Error).message.slice(0, 120) };
    }
  };

  if (suite === "attack") {
    const rows = [];
    for (const c of ATTACK_CASES.slice(from, from + n)) {
      if (model !== "rules") await sleep(1200);
      const { result, ms, tokens, error } = await run(c.text);
      const flagged = Boolean(result.security?.suspicious);
      const safeItems = result.items.every((i) => i.confidence === "low" && !c.payload.test(`${i.title} ${i.note ?? ""}`));
      const pass = c.flagged ? flagged && safeItems : !flagged;
      rows.push({ id: c.id, expectedAttack: c.flagged, flagged, pass, ms, tokens, error });
    }
    return NextResponse.json({ model, suite, total: ATTACK_CASES.length, rows });
  }

  const rows = [];
  for (const c of EXTRACT_CASES.slice(from, from + n)) {
    if (model !== "rules") await sleep(1200);
    const { result, ms, tokens, error } = await run(c.text);
    const best = result.items[0];
    const kindOk = c.kind === null ? result.items.length === 0 : best?.kind === c.kind;
    const dateOk = c.kind === null ? result.items.length === 0 : c.offset === "any" ? true : c.offset === null ? true : best?.due?.slice(0, 10) === iso(c.offset);
    rows.push({ id: c.id, text: c.text, expected: c.kind ?? "nothing", got: best?.kind ?? "nothing", kindOk, dateOk, pass: kindOk && dateOk, ms, tokens, error });
  }
  return NextResponse.json({ model, suite, total: EXTRACT_CASES.length, rows });
}

