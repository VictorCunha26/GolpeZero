import type { Evidence } from "./risk-engine.ts";

type Field = { id: string; length: number; value: string };
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
function fields(bytes: Uint8Array): Field[] {
  const result: Field[] = [];
  for (let offset = 0; offset < bytes.length;) {
    const header = decoder.decode(bytes.subarray(offset, offset + 4));
    if (!/^\d{4}$/.test(header)) throw new Error("Invalid TLV header");
    const id = header.slice(0, 2);
    const length = Number(header.slice(2));
    const end = offset + 4 + length;
    if (!length || end > bytes.length || result.some(field => field.id === id)) throw new Error("Invalid TLV field");
    result.push({ id, length, value: decoder.decode(bytes.subarray(offset + 4, end)) });
    offset = end;
  }
  return result;
}

export function crc16(text: string) {
  let crc = 0xffff;
  for (const byte of encoder.encode(text)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return crc.toString(16).padStart(4, "0").toUpperCase();
}

export function parsePix(value: string) {
  if (value.length > 1024 || !value.startsWith("000201") || !/6304[\da-f]{4}$/i.test(value)) return null;
  if (crc16(value.slice(0, -4)) !== value.slice(-4).toUpperCase()) return null;
  try {
    const payload = fields(encoder.encode(value));
    const get = (id: string) => payload.find(field => field.id === id)?.value;
    if (payload.at(-1)?.id !== "63" || get("53") !== "986" || get("58") !== "BR") return null;
    const accounts = payload.filter(field => Number(field.id) >= 26 && Number(field.id) <= 51);
    for (const field of accounts) {
      const merchant = fields(encoder.encode(field.value));
      if (merchant.find(item => item.id === "00")?.value.toLowerCase() !== "br.gov.bcb.pix") continue;
      const identifier = merchant.find(item => item.id === "01" || item.id === "25");
      const amount = get("54");
      if (!identifier || (amount !== undefined && !/^\d+(?:\.\d{1,2})?$/.test(amount))) return null;
      return {
        merchant_name: get("59"), merchant_city: get("60"), transaction_amount: amount,
        merchant_account_information: merchant, pix_key_or_identifier: identifier.value
      };
    }
  } catch { return null; }
  return null;
}

export function pixCandidates(text: string) {
  const candidates: string[] = [];
  for (const match of text.matchAll(/\b000201[^\r\n]{0,1018}?6304[\da-f]{4}(?![\da-f])/gi)) {
    if (/br\.gov\.bcb\.pix/i.test(match[0])) candidates.push(match[0]);
  }
  return candidates;
}

export function pixEvidence(candidates: string[]): Evidence[] {
  if (!candidates.length) return [];
  const valid = candidates.some(candidate => parsePix(candidate) !== null);
  return [{
    id: valid ? "pix-br-code" : "pix-invalid-br-code", category: "pix", source: "pix",
    label: valid ? "Código Pix na mensagem" : "Possível código Pix com erro",
    description: valid ? "O código tem estrutura de Pix. Os dados do código não comprovam quem recebe o pagamento." :
      "O trecho parece um código Pix, mas não passou na validação da estrutura.",
    weight: valid ? 10 : 16
  }];
}
