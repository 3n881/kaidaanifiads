import { after, NextResponse, type NextRequest } from "next/server";
import { DatabaseUnavailableError } from "@/lib/supabase/server";
import { hasServiceRole } from "@/lib/supabase/config";
import { createOrderAccessToken, createRazorpayOrder, isRazorpayConfigured, razorpayKeyId } from "@/lib/razorpay";
import { getProductBySlug } from "@/lib/products";
import { localizedTitle, normalizeLocale } from "@/lib/i18n";
import { checkAddress } from "@/lib/print-address";
import { printOnlineAllowed, printTotal, type PrintPayment } from "@/lib/print-copy";
import { createPrintOrder, markPrintOrderPaid, setPrintRazorpayOrder, switchUnpaidToCod } from "@/lib/print-orders";
import { cleanId, cleanVisitSource } from "@/lib/visit-events";
import { sendPrintMessage } from "@/lib/print-messages";
import { collectMetaSignals, sendMetaPrintPurchase } from "@/lib/meta-capi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A real buyer places one or two orders; more from one address in 10 min is a bot / fake COD spree.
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

/** Meta's _fbp / _fbc cookie, only when it has Meta's format. */
function cookieValue(req: NextRequest, name: string): string | null {
  const value = req.cookies.get(name)?.value ?? "";
  return /^fb\.\d\.\d+\.[\w.-]{1,400}$/.test(value) ? value : null;
}

const BUSY = "ऑर्डर सध्या घेता आली नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.";

/**
 * POST /api/print-orders — a printed-book order from /print-order/<slug>.
 * Body: { slug, locale, payment: "online" | "cod", address, visit? }.
 * The price comes from the server (₹399, COD +₹50), never from the browser.
 * COD → saved as cod_pending, answered with the order number.
 * Online → saved as pending_payment + a Razorpay order for the page to open.
 */
export async function POST(req: NextRequest) {
  if (!hasServiceRole) return NextResponse.json({ error: BUSY }, { status: 503 });
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  // Cash on Delivery for every book (client, 28 Nov); online payment only for the books in
  // ONLINE_PRINT_BOOK_IDS (client: #16 RTI 3-in-1, #32 Grampanchayat combo) — checked below once the book is known.
  const asked: PrintPayment | null = body.payment === "cod" ? "cod" : body.payment === "online" ? "online" : null;
  if (!asked) return NextResponse.json({ error: "payment" }, { status: 400 });
  const { address, bad } = checkAddress((body.address ?? {}) as Record<string, unknown>);
  if (bad.length) return NextResponse.json({ error: "address", fields: bad }, { status: 400 });

  const product = await getProductBySlug(String(body.slug ?? "")).catch(() => null);
  if (!product) return NextResponse.json({ error: "book not found" }, { status: 404 });
  if (asked === "online" && !printOnlineAllowed(product.id)) return NextResponse.json({ error: "payment" }, { status: 400 });
  const payment: PrintPayment = asked;
  // Counted only for complete orders (a buyer fixing typos isn't limited).
  if (limited(ip)) return NextResponse.json({ error: BUSY }, { status: 429 });
  const locale = normalizeLocale(body.locale);
  const amount = printTotal(payment);

  const visit = body.visit && typeof body.visit === "object" ? (body.visit as Record<string, unknown>) : null;
  const visitId = visit ? cleanId(visit.visitId) : null;

  try {
    // COD after an online payment that wasn't finished: that same order becomes COD (owner, 28 Dec).
    const switched = payment === "cod" ? await switchUnpaidToCod({ productId: product.id, address, locale }) : null;
    if (switched?.result === "paid") {
      return NextResponse.json({ orderNo: switched.orderNo, orderId: switched.id, payment: "online", amount: printTotal("online"), alreadyPaid: true });
    }
    const order = switched ?? await createPrintOrder({
      productId: product.id,
      productTitle: localizedTitle(product, locale) || product.title,
      locale,
      payment,
      amount,
      address,
      visit: visit && visitId ? { visit_id: visitId, ...cleanVisitSource(visit) } : null,
      // Meta Conversions API (src/lib/meta-capi.ts): matched to the ad, cleared after sending.
      meta: collectMetaSignals
        ? {
            meta_fbp: cookieValue(req, "_fbp"),
            meta_fbc: cookieValue(req, "_fbc"),
            client_ip: (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "").trim().slice(0, 64) || null,
            client_user_agent: req.headers.get("user-agent")?.slice(0, 400) || null,
          }
        : null,
    });

    if (payment === "cod") {
      // WhatsApp "order received, delivery in 5–7 days" right away (owner, 12 Dec).
      after(() => sendPrintMessage(order.id, "confirm").then(() => undefined));
      // Meta Purchase (₹449) when a COD order is placed (owner, 22 Dec); same id as the browser event.
      after(() => sendMetaPrintPurchase(order.id));
      return NextResponse.json({ orderNo: order.orderNo, orderId: order.id, payment, amount });
    }

    if (!isRazorpayConfigured) {
      // Local development without Razorpay keys only: pretend it was paid.
      if (process.env.NODE_ENV === "production") return NextResponse.json({ error: BUSY }, { status: 503 });
      const fakeId = `demo_${order.id}`;
      await setPrintRazorpayOrder(order.id, fakeId);
      await markPrintOrderPaid({ razorpayOrderId: fakeId, razorpayPaymentId: "demo" });
      return NextResponse.json({ orderNo: order.orderNo, payment, amount, demo: true });
    }

    const rzp = await createRazorpayOrder(amount, order.id);
    await setPrintRazorpayOrder(order.id, rzp.id);
    return NextResponse.json({
      orderNo: order.orderNo,
      payment,
      amount,
      orderId: order.id,
      token: createOrderAccessToken(order.id),
      razorpay: {
        keyId: razorpayKeyId,
        orderId: rzp.id,
        amount: rzp.amount,
        currency: rzp.currency,
        prefill: { name: address.name, contact: `+91${address.phone}` },
      },
    });
  } catch (error) {
    console.error("[print] order failed", error instanceof DatabaseUnavailableError ? error.message : error);
    return NextResponse.json({ error: BUSY }, { status: 503 });
  }
}
