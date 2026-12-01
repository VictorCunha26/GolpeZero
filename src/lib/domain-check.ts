import { getDomain } from "tldts";
import type { Evidence } from "./risk-engine.ts";
export type Check = { label: string; detail: string };
type Options = { fetchFn?: typeof fetch; key?: string; now?: number };
async function getJson(url: string, signal: AbortSignal, fetchFn: typeof fetch, init: RequestInit = {}): Promise<unknown> {
  const response = await fetchFn(url, { ...init, redirect: "error", signal });
  if (!response.ok) throw new Error("Consulta indisponível");
  return response.json();
}
export async function checkDomain(value: string, parent: AbortSignal, options: Options = {}) {
  const fetchFn = options.fetchFn ?? fetch;
  const key = options.key ?? process.env.SAFE_BROWSING_API_KEY;
  const now = options.now ?? Date.now();
  const signal = AbortSignal.any([parent, AbortSignal.timeout(4000)]);
  const evidence: Evidence[] = [];
  const url = new URL(value);
  const domain = getDomain(url.hostname, { allowPrivateDomains: false });
  if (!domain) return { checks: [{ label: "Registro do domínio", detail: "Não foi possível identificar um domínio registrável." }], evidence };
  const [registration, reputation] = await Promise.all([
    (async (): Promise<Check> => {
      try {
        // Bootstrap oficial determina o servidor RDAP do TLD. Não acessa o site suspeito.
        const bootstrap = await getJson("https://data.iana.org/rdap/dns.json", signal, fetchFn) as { services: [string[], string[]][] };
        const tld = domain.split(".").at(-1)!;
        const base = bootstrap.services.find(([tlds]) => tlds.includes(tld))?.[1].find(s => s.startsWith("https://"));
        if (!base) throw new Error();
        const data = await getJson(new URL(`domain/${encodeURIComponent(domain)}`, base.endsWith("/") ? base : base+"/").href, signal, fetchFn) as { events?: {eventAction: string; eventDate: string}[] };
        const date = data.events?.find(e => e.eventAction === "registration")?.eventDate;
        const time = Date.parse(date ?? "");
        if (!Number.isFinite(time) || time > now) throw new Error();
        const days = Math.floor((now-time)/86400000);
        return { label: `Registro de ${domain}`, detail: `Registrado em ${new Date(time).toLocaleDateString("pt-BR", {timeZone:"UTC"})}, há ${days} dias. A idade não comprova segurança.` };
      } catch { return { label: `Registro de ${domain}`, detail: "Consulta indisponível ou data não publicada pelo registro." }; }
    })(),
    (async (): Promise<Check> => {
      if (!key) return { label: "Reputação do endereço", detail: "Consulta não configurada no servidor." };
      try {
        const data = await getJson(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(key)}`, signal, fetchFn, {
          method:"POST", headers:{"content-type":"application/json"},
          body: JSON.stringify({client:{clientId:"golpezero",clientVersion:"1.0"},threatInfo:{threatTypes:["MALWARE","SOCIAL_ENGINEERING","UNWANTED_SOFTWARE"],platformTypes:["ANY_PLATFORM"],threatEntryTypes:["URL"],threatEntries:[{url:value}]}})
        }) as { matches?: unknown[] };
        if (!data || typeof data !== "object" || (data.matches !== undefined && !Array.isArray(data.matches))) throw new Error();
        if (data.matches?.length) {
          evidence.push({id:"url-threat-list",category:"link",source:"url",weight:70,label:"Ameaça em base de reputação",description:"O endereço foi encontrado na base de ameaças do Google Safe Browsing."});
          return {label:"Reputação do endereço",detail:"Ameaça encontrada na consulta ao Google Safe Browsing."};
        }
        return {label:"Reputação do endereço",detail:"Sem registro de ameaça na consulta ao Google. Isso não garante segurança."};
      } catch { return {label:"Reputação do endereço",detail:"Consulta indisponível. O endereço não foi confirmado como seguro."}; }
    })()
  ]);
  return { checks: [registration, reputation], evidence };
}
