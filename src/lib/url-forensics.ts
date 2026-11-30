import { isIP } from "node:net";
import { domainToUnicode } from "node:url";
import { normalized, type Evidence } from "./risk-engine.ts";

export type Entity = { name: string; category: string; official_domains: string[] };
export const officialEntities: Entity[] = [
  { name: "Itaú", category: "banco", official_domains: ["itau.com.br"] },
  { name: "Nubank", category: "banco", official_domains: ["nubank.com.br", "nu.com.br"] },
  { name: "Bradesco", category: "banco", official_domains: ["bradesco.com.br", "banco.bradesco"] },
  { name: "Santander", category: "banco", official_domains: ["santander.com.br"] },
  { name: "Caixa", category: "banco", official_domains: ["caixa.gov.br"] },
  { name: "Banco do Brasil", category: "banco", official_domains: ["bb.com.br"] },
  { name: "Mercado Livre", category: "comercio", official_domains: ["mercadolivre.com.br"] },
  { name: "Mercado Pago", category: "pagamento", official_domains: ["mercadopago.com.br"] },
  { name: "Correios", category: "servico", official_domains: ["correios.com.br"] },
  { name: "Receita Federal", category: "governo", official_domains: ["receita.fazenda.gov.br", "receita.economia.gov.br", "gov.br"] },
  { name: "Serasa", category: "credito", official_domains: ["serasa.com.br"] }
];

function similar(a: string, b: string) {
  if (a === b) return true;
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) return similar(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (b.length > a.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

export function inspectUrl(value: string, entities = officialEntities) {
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  const ip = isIP(hostname.replace(/^\[|\]$/g, ""));
  const labels = hostname.split(".");
  const tld = ip ? "" : labels.at(-1) ?? "";
  const registryLabels = /^(?:com|net|org|gov|edu)\.br$/.test(labels.slice(-2).join(".")) ? 2 : 1;
  const subdomains = ip ? [] : labels.slice(0, -registryLabels - 1);
  const unicode = domainToUnicode(hostname);
  const punycode = !ip && labels.some(label => label.startsWith("xn--"));
  const mix = !ip && unicode.split(".").some(label => /\p{Script=Latin}/u.test(label) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(label));
  const terms = ["login", "seguranca", "verificacao", "premio", "bloqueio", "pix", "atualizacao"];
  let path = url.pathname;
  try { path = decodeURIComponent(path); } catch {}
  const tokenSet = new Set(normalized(unicode + " " + path).split(/[^a-z0-9]+/));
  const termsFound = terms.filter(term => tokenSet.has(term));
  const evidence: Evidence[] = [];
  const add = (condition: boolean, id: string, label: string, description: string, weight: number) => {
    if (condition) evidence.push({ id, label, description, weight, category: "link", source: "url" });
  };
  const official = entities.some(entity => entity.official_domains.some(domain => hostname === domain || hostname.endsWith("." + domain)));
  const brandLabels = normalized(unicode).split(".").slice(0, -registryLabels).flatMap(label => [label, ...label.split("-")]);
  const imitation = !ip && !official && entities.some(entity => {
    const name = normalized(entity.name).replace(/[^a-z0-9]/g, "");
    const aliases = name === "bancodobrasil" ? [name, "bancobrasil"] : name === "receitafederal" ? [name, "receita"] : [name];
    return brandLabels.some(label => aliases.some(alias => similar(alias, label)));
  });
  add(Boolean(ip), "url-ip", "Endereço numérico", "O endereço usa um número IP em vez de um nome de site.", 25);
  add(punycode, "url-punycode", "Endereço com caracteres especiais", "O endereço usa uma forma codificada para representar caracteres internacionais.", 12);
  add(mix, "url-mixed-writing", "Mistura de alfabetos", "Uma parte do nome usa letras de alfabetos diferentes que podem parecer iguais.", 22);
  add(subdomains.length >= 4, "url-subdomains", "Muitas partes no endereço", "O endereço tem muitas partes antes do domínio principal.", 17);
  add(value.length > 300, "url-length", "Endereço muito longo", "O comprimento do endereço dificulta a leitura e a conferência.", 12);
  add(!official && termsFound.length > 0, "url-context", "Termos de acesso ou pagamento", "O endereço contém termos ligados a acesso, prêmio ou pagamento. Confira quem forneceu o endereço.", 8);
  add(imitation, "url-brand-imitation", "Possível imitação de domínio", "O endereço apresenta sinais de possível imitação de uma marca.", 38);
  const explicitPort = /^[a-z]+:\/\/[^/?#]+:(\d+)(?:[/?#]|$)/i.exec(value)?.[1];
  return { protocol: url.protocol, hostname, subdomains, tld, port: url.port || explicitPort || "", pathname: url.pathname, evidence };
}
