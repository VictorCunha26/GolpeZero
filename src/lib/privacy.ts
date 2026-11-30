import { createHmac } from "node:crypto";
import { pixCandidates } from "./pix.ts";

function card(value: string) {
  const digits = value.replace(/\D/g, "");
  let sum = 0;
  for (let i = digits.length - 1; i >= 0; i--) {
    const digit = Number(digits[i]) * ((digits.length - 1 - i) % 2 ? 2 : 1);
    sum += digit > 9 ? digit - 9 : digit;
  }
  return sum % 10 === 0;
}

export function sanitizeText(value: string) {
  let text = value.normalize("NFKC").replace(/\p{Cf}/gu, "");
  for (const code of pixCandidates(text)) text = text.replaceAll(code, "[PIX]");
  return text
    .replace(/[\p{L}\p{N}._%+\-]+@[\p{L}\p{N}\-]+(?:\.[\p{L}\p{N}\-]+)+/gu, "[EMAIL]")
    .replace(/(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/g, "[CPF]")
    .replace(/(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/g, match => card(match) || /[ -]/.test(match) ? "[CARTAO]" : "[NUMERO]")
    .replace(/(?<!\d)(?:\+?55[ .-]?)?(?:\(\d{2}\)[ .-]?|\d{2}[ .-]?)?(?:9\d{4}|[2-5]\d{3})[ .-]?\d{4}(?!\d)/g, "[TELEFONE]")
    .replace(/(?<!\d)\d{11}(?!\d)/g, "[CPF_OU_TELEFONE]");
}

export function sanitizeForProvider(value: string, mode: "message" | "link") {
  if (mode === "message") return sanitizeText(value.replace(/https?:\/\/[^\s<>"']+/gi, stripUrlDetails));
  return sanitizeText(stripUrlDetails(value));
}

function stripUrlDetails(value: string) {
  try {
    const url = new URL(value);
    try { return url.origin + decodeURIComponent(url.pathname); } catch { return url.origin; }
  } catch {
    return value.split(/[?#]/, 1)[0];
  }
}

export function inputHash(mode: string, value: string | Buffer, key: string) {
  const normalized = typeof value === "string" ? value.normalize("NFKC").trim().replace(/\s+/gu, " ") : value;
  return createHmac("sha256", key).update(mode + "\0").update(normalized).digest("hex");
}
