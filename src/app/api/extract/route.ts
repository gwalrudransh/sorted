import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { extract } from "@/lib/extract";

export const runtime = "nodejs";

const MAX_TEXT = 60_000;
const MAX_PDF_BYTES = 8 * 1024 * 1024;

/**
 * POST /api/extract
 * - JSON: { text, sourceType?, today?, timezone? }
 * - multipart/form-data: file (PDF or .txt), plus the same optional fields
 * Returns the source text and the suggested items. Nothing is saved here:
 * the user reviews suggestions first.
 */
export async function POST(req: Request) {
  try {
    const ct = req.headers.get("content-type") ?? "";
    let text = "";
    let sourceType = "note";
    let today = new Date().toISOString().slice(0, 10);
    let timezone = "Asia/Kolkata";
    let fileName: string | null = null;

    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      sourceType = String(form.get("sourceType") ?? "pdf");
      today = String(form.get("today") ?? today);
      timezone = String(form.get("timezone") ?? timezone);
      if (!(file instanceof File)) return bad("No file uploaded.");
      if (file.size > MAX_PDF_BYTES) return bad("File is larger than 8 MB.");
      fileName = file.name;
      const buf = new Uint8Array(await file.arrayBuffer());
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const pdf = await getDocumentProxy(buf);
        text = (await extractText(pdf, { mergePages: true })).text;
        sourceType = "pdf";
      } else {
        text = new TextDecoder().decode(buf);
      }
    } else {
      const body = await req.json();
      text = String(body.text ?? "");
      sourceType = String(body.sourceType ?? sourceType);
      today = String(body.today ?? today);
      timezone = String(body.timezone ?? timezone);
    }

    text = text.trim().slice(0, MAX_TEXT);
    if (text.length < 5) return bad("There's no readable text in that. (Scanned PDFs aren't supported yet.)");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) today = new Date().toISOString().slice(0, 10);

    const result = await extract(text, { sourceType, today, timezone });
    return NextResponse.json({ ...result, text, sourceType, fileName });
  } catch (err) {
    console.error("[api/extract]", err);
    return NextResponse.json({ error: "Something went wrong reading that." }, { status: 500 });
  }
}

function bad(msg: string) {
  return NextResponse.json({ error: msg }, { status: 400 });
}
