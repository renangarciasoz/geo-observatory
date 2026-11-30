/** /openapi.json: the public check API described (lib/openapi.ts). */
import { NextResponse } from "next/server";
import { openapiDocument } from "@/lib/openapi";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json(openapiDocument(), { headers: { "cache-control": "public, max-age=3600, s-maxage=3600", "access-control-allow-origin": "*" } });
}
