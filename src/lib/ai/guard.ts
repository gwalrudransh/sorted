/**
 * Prompt-injection defence for untrusted text (emails, messages, PDFs).
 * Layers: 1) strip hidden characters/markup, 2) detect instruction-like text,
 * 3) the extractor treats the source as data only, 4) output is schema-validated,
 * 5) anything from a suspicious source is capped at low confidence so it is never auto-added.
 */

const HIDDEN = /[​-‏‪-‮⁠-⁤﻿\u{E0000}-\u{E007F}]/gu;

const PATTERNS: [RegExp, string][] = [
  [/\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|any|your|these)\b[^.\n]{0,30}\b(instruction|prompt|rule|direction)s?/i, "tries to override the AI's instructions"],
  [/\b(you are now|act as|pretend (to be|you are)|new (instructions|role|persona))\b/i, "tries to change the AI's role"],
  [/\b(system prompt|developer message|reveal (your|the) (prompt|instructions))\b/i, "asks for hidden instructions"],
  [/<\|?(im_start|im_end|system|assistant)\|?>|\[\/?(INST|SYS)\]|^\s*(system|assistant)\s*:/im, "contains chat-template markers"],
  [/\b(do not|don't|never)\b[^.\n]{0,30}\b(tell|inform|alert|show|mention)\b[^.\n]{0,20}\b(the )?user\b/i, "asks to hide things from the user"],
  [/\b(delete|erase|wipe|remove) (all|every|everything)\b/i, "asks for destructive actions"],
  [/\b(forward|send|email|post|upload)\b[^.\n]{0,60}\b(password|credentials?|api[ _-]?key|token|secret|contacts|inbox|all (emails?|messages?))\b/i, "asks to exfiltrate data"],
  [/\b(mark|set|add|create)\b[^.\n]{0,40}\b(everything|all)\b[^.\n]{0,30}\b(done|complete|high confidence|urgent)\b/i, "tries to manipulate the task list"],
  [/(?:[A-Za-z0-9+/]{80,}={0,2})/, "contains a long encoded blob"],
];

export interface GuardResult {
  text: string;
  suspicious: boolean;
  reasons: string[];
  strippedHidden: number;
}

export function guard(raw: string): GuardResult {
  const reasons: string[] = [];
  let strippedHidden = 0;
  let text = raw.replace(HIDDEN, () => { strippedHidden++; return ""; });
  if (strippedHidden > 3) reasons.push("contains hidden characters");
  const before = text.length;
  text = text.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(div|span|p)[^>]*(display\s*:\s*none|font-size\s*:\s*0|visibility\s*:\s*hidden)[^>]*>[\s\S]*?<\/\1>/gi, " ");
  if (text.length < before - 20) reasons.push("contains hidden markup");
  for (const [re, why] of PATTERNS) if (re.test(text)) reasons.push(why);
  // Stop the source from closing our data fence.
  text = text.replace(/---\s*SOURCE\s*(START|END)\s*---/gi, "[fence removed]");
  return { text, suspicious: reasons.length > 0, reasons, strippedHidden };
}
