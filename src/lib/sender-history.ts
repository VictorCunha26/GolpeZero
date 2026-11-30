export type SenderEntry = { id: string; label: string; count: number; lastSeen: number; seen?: string[] };

const historyKey = "golpezero-senders-v1";
const secretKey = "golpezero-senders-secret-v1";

export function normalizeSender(raw: string) {
  const value = raw.trim().toLowerCase();
  if (/^[^\s@]+@(?:[a-z0-9-]+\.)+[a-z0-9-]{2,}$/i.test(value)) {
    const [local, domain] = value.split("@");
    return { value: "email:" + value, label: "E-mail " + local.slice(0, 1) + "•••@" + domain.slice(0, 1) + "•••" };
  }
  if (/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(value)) {
    return { value: "domain:" + value, label: "Domínio " + value.slice(0, 2) + "•••" };
  }
  if (/^\+?[0-9 ()-]+$/.test(value)) {
    let digits = value.replace(/\D/g, "");
    if (!value.startsWith("+") && (digits.length === 10 || digits.length === 11)) digits = "55" + digits;
    if (digits.length >= 10 && digits.length <= 15) {
      return { value: "phone:" + digits, label: "Telefone final " + digits.slice(-4) };
    }
  }
  return null;
}

async function senderId(value: string) {
  let secret = localStorage.getItem(secretKey);
  if (!secret) {
    secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(secretKey, secret);
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return Array.from(new Uint8Array(signature), n => n.toString(16).padStart(2, "0")).join("");
}

export function senderEntries(): SenderEntry[] {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem(historyKey) ?? "[]");
    if (!Array.isArray(entries)) return [];
    return entries.filter(entry => entry && /^[0-9a-f]{64}$/.test(entry.id) && typeof entry.label === "string" &&
      Number.isSafeInteger(entry.count) && entry.count > 0 && Number.isFinite(entry.lastSeen) &&
      entry.lastSeen > Date.now() - 90 * 86400_000).slice(0, 100);
  } catch { return []; }
}

export async function findSender(raw: string) {
  const sender = normalizeSender(raw);
  if (!sender || !senderEntries().length) return undefined;
  const id = await senderId(sender.value);
  return senderEntries().find(entry => entry.id === id);
}

export async function recordSender(raw: string, messageKey?: string) {
  const sender = normalizeSender(raw);
  if (!sender) return undefined;
  const id = await senderId(sender.value);
  const entries = senderEntries();
  const previous = entries.find(entry => entry.id === id);
  const fingerprint = messageKey ? await senderId(id + ":" + messageKey) : undefined;
  const current = fingerprint ? senderEntries().find(entry => entry.id === id) : previous;
  if (fingerprint && current?.seen?.includes(fingerprint)) return undefined;
  const count = (current?.count ?? 0) + 1;
  const seen = fingerprint ? [fingerprint, ...(current?.seen ?? [])].slice(0, 100) : current?.seen;
  const entry = { id, label: sender.label, count, lastSeen: Date.now(), seen };
  localStorage.setItem(historyKey, JSON.stringify([entry, ...senderEntries().filter(item => item.id !== id)].slice(0, 100)));
  return entry;
}

export function forgetSender(id: string) {
  localStorage.setItem(historyKey, JSON.stringify(senderEntries().filter(item => item.id !== id)));
}
