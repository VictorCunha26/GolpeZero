import { database } from "../../../lib/database.ts";
import metadata from "../../../../package.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ai = Boolean(process.env.OPENAI_API_KEY?.trim());
  const ready = await database().ready(request.signal);
  return Response.json({ status: ai && ready ? "ok" : "degraded", ai, database: ready, version: metadata.version },
    { headers: { "Cache-Control": "no-store" } });
}
