import { z } from "zod";
import { officialEntities, type Entity } from "./url-forensics.ts";
import type { Mode } from "./input.ts";
import type { Risk } from "./risk-engine.ts";

const entitySchema = z.strictObject({
  name: z.string().min(1).max(100),
  category: z.string().min(1).max(40),
  official_domains: z.array(z.string().max(253).regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/)).min(1).max(20)
});

type AnalysisEvent = {
  input_type: Mode;
  risk: Risk;
  score: number;
  signals_count: number;
  duration_ms: number;
  provider: "gemini";
  input_hash: string;
};

export function database(env = process.env, send = fetch) {
  const url = env.SUPABASE_URL?.trim();
  const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  let origin: string | undefined;
  try {
    const parsed = new URL(url ?? "");
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password && parsed.pathname === "/" &&
        !parsed.search && !parsed.hash) origin = parsed.origin;
  } catch {}
  const configured = Boolean(origin && key);

  async function request(path: string, signal?: AbortSignal, event?: AnalysisEvent) {
    if (!configured || !key || signal?.aborted) return null;
    const timeout = AbortSignal.timeout(900);
    try {
      const headers = new Headers({ apikey: key });
      if (!key.startsWith("sb_secret_")) headers.set("Authorization", "Bearer " + key);
      if (event) {
        headers.set("Content-Type", "application/json");
        headers.set("Prefer", "return=minimal");
      }
      const response = await send(origin + "/rest/v1/" + path, {
        headers, method: event ? "POST" : "GET", body: event ? JSON.stringify(event) : undefined,
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout, cache: "no-store", redirect: "error"
      });
      if (!response.ok) { await response.body?.cancel(); return null; }
      if (event) { await response.body?.cancel(); return true; }
      return await response.json() as unknown;
    } catch {
      return null;
    }
  }

  return {
    configured,
    async entities(signal?: AbortSignal): Promise<Entity[]> {
      const rows = await request("official_entities?select=name,category,official_domains&limit=200", signal);
      const parsed = z.array(entitySchema).safeParse(rows);
      return parsed.success && parsed.data.length ? parsed.data : officialEntities;
    },
    async ready(signal?: AbortSignal) {
      const rows = await request("official_entities?select=name&limit=1", signal);
      return Array.isArray(rows) && rows.length > 0;
    },
    async insert(event: AnalysisEvent, signal?: AbortSignal) {
      return await request("analysis_events", signal, {
        input_type: event.input_type, risk: event.risk, score: event.score, signals_count: event.signals_count,
        duration_ms: event.duration_ms, provider: event.provider, input_hash: event.input_hash
      }) === true;
    }
  };
}
