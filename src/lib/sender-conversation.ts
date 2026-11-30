import { normalizeSender } from "./sender-history.ts";
import { scoreEvidence, textEvidence } from "./risk-engine.ts";

const exportedLine = /^(?:\[)?(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?)(?:\]\s*|\s+-\s+)([^:\n]{1,254}):\s*(.*)$/i;
const emailLine = /^(?:de|from|remetente):\s*(.{1,254})$/i;

export function suspiciousSenders(text: string) {
  const messages: { sender: string; date: string; body: string }[] = [];
  let current: typeof messages[number] | undefined;
  for (const line of text.replace(/\p{Cf}/gu, "").split(/\r?\n/)) {
    const chat = line.match(exportedLine);
    const email = chat ? null : line.trim().match(emailLine);
    if (chat || email) {
      const address = chat?.[2] ?? email?.[1] ?? "";
      const sender = address.match(/<([^<>]+)>/)?.[1] ?? address;
      current = normalizeSender(sender) ? { sender, date: chat?.[1] ?? "", body: chat?.[3] ?? "" } : undefined;
      if (current) messages.push(current);
    } else if (current) {
      current.body += "\n" + line;
    }
  }
  return messages.filter(item => scoreEvidence(textEvidence(item.body)) >= 30).slice(0, 100);
}
