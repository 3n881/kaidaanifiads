import { NextResponse, type NextRequest } from "next/server";
import { DatabaseUnavailableError } from "@/lib/supabase/server";
import { hasServiceRole } from "@/lib/supabase/config";
import { normalizeLocale } from "@/lib/i18n";
import { checkConsult } from "@/lib/consult-form";
import { createConsultBooking } from "@/lib/consultations";
import { cleanId, cleanVisitSource } from "@/lib/visit-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A real visitor sends one or two requests; more from one address in 10 min is a bot.
const LIMIT = 6;
const WINDOW_MS = 10 * 60_000;
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

const BUSY = "माहिती सध्या पाठवता आली नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.";

/**
 * POST /api/consultations — a free legal-advice request from /consultation
 * (owner, 1 Dec): saved as "new" for the team to call; no payment here.
 * Body: { form fields…, productId?, locale, visit? }. Answers the request number.
 */
export async function POST(req: NextRequest) {
  if (!hasServiceRole) return NextResponse.json({ error: BUSY }, { status: 503 });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const { form, bad } = checkConsult(body);
  if (bad.length) return NextResponse.json({ error: "form", fields: bad }, { status: 400 });

  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return NextResponse.json({ error: BUSY }, { status: 429 });

  const productId = Number.isInteger(Number(body.productId)) && Number(body.productId) > 0 ? Number(body.productId) : null;
  const visit = body.visit && typeof body.visit === "object" ? (body.visit as Record<string, unknown>) : null;
  const visitId = visit ? cleanId(visit.visitId) : null;

  try {
    const request = await createConsultBooking({
      form,
      productId,
      locale: normalizeLocale(body.locale),
      visit: visit && visitId ? { visit_id: visitId, ...cleanVisitSource(visit) } : null,
    });
    return NextResponse.json({ bookingNo: request.bookingNo, bookingId: request.id });
  } catch (error) {
    console.error("[consult] request failed", error instanceof DatabaseUnavailableError ? error.message : error);
    return NextResponse.json({ error: BUSY }, { status: 503 });
  }
}
