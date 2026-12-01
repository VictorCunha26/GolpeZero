import { z } from "zod";
import { actionIds } from "./guidance.ts";
import { categories, risks } from "./risk-contract.ts";

const line = (max: number) => z.string().trim().min(1).max(max)
  .refine(value => !/[\p{Cc}\p{Cf}]/u.test(value));
export const analysisSchema = z.strictObject({
  risk: z.enum(risks),
  summary: line(240),
  signals: z.array(line(160)).max(5),
  explanation: line(280),
  next_steps: z.array(z.enum(actionIds)).min(1).max(3)
});
export type Analysis = z.infer<typeof analysisSchema>;
export const evidenceSchema = z.strictObject({
  id: z.string().max(64).regex(/^[a-z0-9-]+$/),
  category: z.enum(categories),
  label: line(100),
  description: line(160),
  weight: z.number().int().min(0).max(100),
  source: z.enum(["rule", "url", "pix", "ai"])
});
export const enrichedAnalysisSchema = analysisSchema.extend({
  score: z.number().int().min(0).max(100),
  evidence: z.array(evidenceSchema).max(32),
  checks: z.array(z.object({label: z.string().max(160), detail: z.string().max(400)})).max(20).optional()
});
export const responseSchema = z.strictObject({
  analysis: z.union([enrichedAnalysisSchema, analysisSchema]), demo: z.boolean()
});
