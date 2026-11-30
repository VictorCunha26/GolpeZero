import { analyze, ProviderError } from "./ai.ts";
import { database } from "./database.ts";
import { fuse } from "./fusion.ts";
import { pixCandidates, pixEvidence } from "./pix.ts";
import { inputHash, sanitizeText } from "./privacy.ts";
import { textEvidence, type Evidence } from "./risk-engine.ts";
import { enrichedAnalysisSchema } from "./schema.ts";
import { inspectUrl } from "./url-forensics.ts";

type Input = Parameters<typeof analyze>[0];
const ms = (start: number) => Math.round(performance.now() - start);

export async function runAnalysis(input: Input, key: string, signal: AbortSignal, started: number, deps = {
  db: database(), provider: analyze, log: (data: object) => console.info(JSON.stringify(data)),
  hashKey: process.env.ANALYSIS_HASH_KEY?.trim() ?? ""
}) {
  let rulesMs = 0;
  let llmMs = 0;
  let score: number | null = null;
  let risk: string | null = null;
  let telemetry = "disabled";
  let status = 200;
  try {
    const rules: Evidence[] = [];
    if (input.mode !== "image") {
      const ruleStarted = performance.now();
      const { value } = input;
      const candidates = input.mode === "message" ? pixCandidates(value) : [];
      if (input.mode === "message") {
        rules.push(...textEvidence(sanitizeText(value)), ...pixEvidence(candidates));
      }
      const links = input.mode === "link" ? [value] :
        [...value.matchAll(/https?:\/\/[^\s<>"']+/gi)].slice(0, 10).map(match => match[0].replace(/[),.!;]+$/, ""));
      if (links.length) {
        const entities = await deps.db.entities(signal);
        for (const link of links) rules.push(...(inspectUrl(link, entities)?.evidence ?? []));
      }
      rulesMs = ms(ruleStarted);
    }
    const uniqueRules = [...new Map(rules.map(item => [item.id, item])).values()];
    const llmStarted = performance.now();
    const ai = await deps.provider(input, key, signal, undefined, uniqueRules).finally(() => { llmMs = ms(llmStarted); });
    const result = enrichedAnalysisSchema.parse(fuse(uniqueRules, ai));
    score = result.score;
    risk = result.risk;
    if (deps.hashKey.length >= 32 && !signal.aborted) {
      telemetry = await deps.db.insert({
        input_type: input.mode, risk: result.risk, score: result.score, signals_count: result.evidence.length,
        duration_ms: ms(started), provider: "openai",
        input_hash: inputHash(input.mode, input.mode === "image" ? input.image : input.value, deps.hashKey)
      }, signal) ? "stored" : "unavailable";
    }
    return result;
  } catch (error) {
    status = error instanceof ProviderError ? error.status : 503;
    throw error;
  } finally {
    deps.log({ event: "analysis", input_type: input.mode, duration_ms: ms(started), rules_ms: rulesMs,
      llm_ms: llmMs, score, risk, provider: "openai", status, telemetry });
  }
}
