import type { Action } from "./guidance.ts";
import { risks, scoreEvidence, scoreRisk, type Evidence } from "./risk-engine.ts";
import type { Analysis } from "./schema.ts";

export function fuse(rules: Evidence[], ai: Analysis, includeAiEvidence = true) {
  const aiFloor = risks.indexOf(ai.risk) * 30;
  const rulesScore = scoreEvidence(rules);
  const score = Math.max(rulesScore, aiFloor);
  const risk = scoreRisk(score);
  const ruleOverrides = risks.indexOf(scoreRisk(rulesScore)) > risks.indexOf(ai.risk);
  const sorted = [...rules].sort((a, b) => b.weight - a.weight);
  const aiEvidence: Evidence[] = (includeAiEvidence ? ai.signals : []).map((signal, index) => ({
    id: "ai-" + (index + 1), category: "social_engineering", label: "Sinal observado pela análise complementar",
    description: signal, source: "ai", weight: 0
  }));
  const actions = new Set<Action>();
  if (ai.next_steps.includes("bank")) actions.add("bank");
  const ids = new Set(rules.map(rule => rule.id));
  if (ids.has("credential-request")) actions.add("no_codes");
  if (rules.some(rule => rule.source === "url" || rule.id === "click-request")) actions.add("no_click");
  if (rules.some(rule => rule.category === "payment" || rule.id === "pix-request")) actions.add("no_pay");
  if (ids.has("family-context")) actions.add("known_contact");
  if (ids.has("authority-claim") || ids.has("account-block") || ids.has("url-brand-imitation")) actions.add("official");
  for (const action of ai.next_steps) if (!ruleOverrides || action !== "verify") actions.add(action);
  if (!actions.size) actions.add("verify");
  return {
    ...ai, score, risk, evidence: [...rules, ...aiEvidence],
    summary: ruleOverrides ? "O conteúdo apresenta sinais de risco que merecem atenção." : ai.summary,
    explanation: ruleOverrides ? "Os sinais abaixo ajudam a orientar sua decisão. Eles não confirmam por si só que o conteúdo seja um golpe." : ai.explanation,
    signals: [...new Set([...sorted.map(item => item.description), ...ai.signals])].slice(0, 5),
    next_steps: [...actions].slice(0, 3)
  };
}
