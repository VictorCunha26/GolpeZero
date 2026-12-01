import { database } from "../../../lib/database.ts";
import metadata from "../../../../package.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ai = Boolean(process.env.GEMINI_API_KEY?.trim());
  const db = database();
  const ready = await db.ready(request.signal);
  const telemetryConfigured = db.configured && (process.env.ANALYSIS_HASH_KEY?.trim().length ?? 0) >= 32;
  return Response.json({ status: ai && ready && telemetryConfigured ? "ok" : "degraded", ai, database: ready, telemetryConfigured, version: metadata.version },
    { headers: { "Cache-Control": "no-store" } });
}
