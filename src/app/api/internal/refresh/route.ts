import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { CATALOG_TAG } from "@/lib/products";
import { hasServerSecret } from "@/lib/server-secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/internal/refresh — this container drops its saved catalog and every
 * page built from it; the next visit rebuilds them. Called by src/lib/refresh.ts
 * on each app container after a book is saved in the dashboard.
 */
export async function POST(req: NextRequest) {
  if (!hasServerSecret(req.headers.get("authorization"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  // expire 0 = never serve the old copy again (a stale one would sit in Cloudflare 5 more minutes).
  revalidateTag(CATALOG_TAG, { expire: 0 });
  return NextResponse.json({ ok: true });
}
