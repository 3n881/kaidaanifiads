import crypto, { randomUUID } from "crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { DatabaseUnavailableError, getSupabaseAdmin } from "@/lib/supabase/server";
import { hasServiceRole } from "@/lib/supabase/config";
import {
  createOrderAccessToken,
  isRazorpayConfigured,
  razorpayKeyId,
  createRazorpayOrder,
} from "@/lib/razorpay";
import { getDeliverableItems, orderPagePath } from "@/lib/orders";
import { isLocale, localizedTitle, normalizeLocale } from "@/lib/i18n";
import { editionLocaleFor } from "@/lib/catalog";
import { collectMetaSignals } from "@/lib/meta-capi";
import { ebookOnSale } from "@/lib/store-mode";
import { cleanBuyerName, cleanIndianMobile } from "@/lib/buyer";
import { saveLead } from "@/lib/leads";
import { scheduleLeftReminder } from "@/lib/reminders";
import { agreeText } from "@/lib/buy-copy";
import { cleanId, cleanVisitSource, isMissingSchema } from "@/lib/visit-events";

export const runtime = "nodejs";

/** Meta's pixel cookies look like `fb.1.<time>.<id>`; anything else is ignored. */
function cookieValue(req: NextRequest, name: string): string | null {
  const value = req.cookies.get(name)?.value ?? "";
  return /^fb\.\d\.\d+\.[\w.-]{1,400}$/.test(value) ? value : null;
}

// Shown in the Buy modal when Supabase or Razorpay is down/slow. We never take
// money while we can't record or deliver the order.
const BUSY_MESSAGE =
  "पेमेंट सेवा सध्या व्यस्त आहे. कृपया 1-2 मिनिटांनी पुन्हा प्रयत्न करा. / Payments are busy right now — please try again in a minute.";

export async function POST(req: NextRequest) {
  try {
    return await handle(req);
  } catch (error) {
    if (!(error instanceof DatabaseUnavailableError)) throw error;
    console.error("[checkout] database unavailable", error.message);
    return NextResponse.json({ error: BUSY_MESSAGE, retryable: true }, { status: 503 });
  }
}

// Book sold only in print (store-mode.ts): a tab opened before that may still show the e-book popup.
const PRINT_ONLY_MESSAGE =
  "या पुस्तकाचे ई-बुक (PDF) सध्या उपलब्ध नाही. छापील पुस्तक घरपोच मिळते — कृपया पान रिफ्रेश करा. / This e-book is not available right now. Please refresh the page to order the printed book.";

async function handle(req: NextRequest) {
  let body: { slug?: string; locale?: string; name?: unknown; phone?: unknown; offersConsent?: unknown; agreed?: unknown; form?: unknown; consentLocale?: unknown; visit?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const slug = String(body.slug ?? "").trim().slice(0, 120);
  const locale = normalizeLocale(body.locale);
  if (!slug) {
    return NextResponse.json({ error: "product is required" }, { status: 400 });
  }
  // Name + WhatsApp number from the Buy popup (2026-10-18). Pages opened before
  // that release don't send them — those still check out as "Guest" and
  // Razorpay asks for the number, as before.
  const sentDetails = body.name !== undefined || body.phone !== undefined;
  const buyerName = cleanBuyerName(body.name);
  const buyerPhone = cleanIndianMobile(body.phone);
  // agreed = the required "Terms + Privacy + WhatsApp messages" box. Required
  // from the popup that shows it (form: 2); the 18 Oct morning popup (no box)
  // may still be open in some tabs for a while, so it isn't refused.
  const needsAgreement = body.form === 2;
  if (sentDetails && (!buyerName || !buyerPhone || (needsAgreement && body.agreed !== true))) {
    const field = !buyerName ? "name" : !buyerPhone ? "phone" : "agree";
    return NextResponse.json({ error: "details", field }, { status: 400 });
  }

  if (!hasServiceRole) {
    return NextResponse.json(
      { error: "Checkout is temporarily unavailable." },
      { status: 503 },
    );
  }

  const admin = getSupabaseAdmin();
  // Price is always read from the database — never from the browser.
  let { data: product, error: productError } = await admin
    .from("products")
    .select("id, title, title_mr, title_hi, title_en, price, slug, language, available_locales")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();
  if (productError?.code === "42703") {
    ({ data: product, error: productError } = await admin
      .from("products")
      .select("id, title, price, slug, language")
      .eq("slug", slug)
      .eq("active", true)
      .maybeSingle());
  }
  if (productError) throw new DatabaseUnavailableError("checkout product", productError);

  if (!product) {
    return NextResponse.json({ error: "product not found" }, { status: 404 });
  }
  if (!ebookOnSale(product.id)) {
    return NextResponse.json({ error: PRINT_ONLY_MESSAGE }, { status: 410 });
  }
  // Don't take money for something we can't deliver (single PDF, or the
  // member books' PDFs for a combo).
  let orderLocale = locale;
  let items = await getDeliverableItems(product.id, orderLocale);
  if (items.length === 0) {
    // A single-language book bought from a page in another site language
    // (e.g. a page cached before editions were picked client-side).
    const fallback = editionLocaleFor(
      { availableLocales: product.available_locales ?? [], language: product.language ?? "Marathi" },
      locale,
    );
    if (fallback !== locale) {
      orderLocale = fallback;
      items = await getDeliverableItems(product.id, orderLocale);
    }
  }
  if (items.length === 0) {
    return NextResponse.json(
      { error: "This ebook is not available in the selected language yet." },
      { status: 409 },
    );
  }

  const orderId = randomUUID();
  const guestOrder = {
    id: orderId,
    name: buyerName || "Guest",
    // PDF delivery prefers whatsapp_number; reminders, My Books and Meta use
    // buyer_contact. The webhook only fills buyer_contact when it is empty.
    whatsapp_number: buyerPhone,
    buyer_contact: buyerPhone || null,
    product_id: product.id,
    amount: product.price,
    locale: orderLocale,
  };
  const productTitle = localizedTitle(product, orderLocale);

  // ------- TEST MODE: Razorpay not configured → simulate a paid order -------
  if (!isRazorpayConfigured) {
    if (
      process.env.NODE_ENV === "production" ||
      process.env.CHECKOUT_DEMO_MODE !== "true"
    ) {
      return NextResponse.json(
        { error: "Payment gateway is temporarily unavailable." },
        { status: 503 },
      );
    }
    const { error } = await admin.from("orders").insert({
      ...guestOrder,
      status: "paid",
      paid_at: new Date().toISOString(),
    });
    if (error) {
      console.error("[checkout] demo order insert failed", error);
      return NextResponse.json({ error: "order creation failed" }, { status: 500 });
    }
    return NextResponse.json({
      testMode: true,
      orderId,
      accessToken: createOrderAccessToken(orderId),
      orderUrl: orderPagePath(orderId),
      productTitle,
    });
  }

  // ---------------------- LIVE: create a Razorpay order --------------------
  let rzp;
  try {
    rzp = await createRazorpayOrder(product.price, orderId);
  } catch (error) {
    console.error("[checkout] Razorpay order failed", error);
    return NextResponse.json({ error: BUSY_MESSAGE, retryable: true }, { status: 503 });
  }

  const { error } = await admin.from("orders").insert({
    ...guestOrder,
    razorpay_order_id: rzp.id,
    status: "created",
  });
  if (error) {
    console.error("[checkout] order insert failed", error);
    return NextResponse.json({ error: BUSY_MESSAGE, retryable: true }, { status: 503 });
  }

  // Buyer leaves without closing Razorpay or failing → 3 payment reminders start
  // a few minutes after Buy (src/lib/reminders.ts LEFT_DELAY_SECONDS) unless a
  // close / failure / payment happened first.
  if (buyerPhone) scheduleLeftReminder(orderId);

  // Ticked "send me offers" box in the Buy popup → interested buyer (migration
  // 012, source 'checkout'). After the response; never blocks a checkout.
  if (buyerPhone && body.offersConsent === true) {
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
    const ipHash = ip ? crypto.createHash("sha256").update(ip).digest("hex") : null;
    after(async () => {
      try {
        // form 2: the one required box (its exact sentence, in the language shown) covers offers too.
        const consentLocale = isLocale(body.consentLocale) ? body.consentLocale : orderLocale;
        await saveLead({
          phone: buyerPhone,
          productId: product.id,
          locale: orderLocale,
          source: "checkout",
          ipHash,
          consentText: needsAgreement ? agreeText(consentLocale) : undefined,
        });
      } catch (leadError) {
        console.error("[checkout] offers consent not saved", orderId, leadError instanceof Error ? leadError.message : leadError);
      }
    });
  }

  // Meta Conversions API (src/lib/meta-capi.ts): keep Meta's cookies + browser
  // details so the server-side Purchase can be matched to the ad. Saved after
  // the response, best effort — never slows or fails a checkout.
  if (collectMetaSignals) {
    const signals = {
      meta_fbp: cookieValue(req, "_fbp"),
      meta_fbc: cookieValue(req, "_fbc"),
      client_ip:
        (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "")
          .trim()
          .slice(0, 64) || null,
      client_user_agent: req.headers.get("user-agent")?.slice(0, 400) || null,
    };
    after(async () => {
      const { error: signalError } = await admin.from("orders").update(signals).eq("id", orderId);
      // 42703 = migration 010 not applied yet: the Purchase is still sent, with the phone only.
      if (signalError && signalError.code !== "42703") {
        console.error("[checkout] meta signals not saved", orderId, signalError.message);
      }
    });
  }

  // Visit + campaign tags from our own tracking (migration 016, src/lib/visit-tracking.ts),
  // so the admin can see which campaign / ad brought each sale. After the response, best effort.
  const visit = body.visit && typeof body.visit === "object" ? (body.visit as Record<string, unknown>) : null;
  const visitId = visit ? cleanId(visit.visitId) : null;
  if (visit && visitId) {
    const attribution = { visit_id: visitId, ...cleanVisitSource(visit) };
    after(async () => {
      const { error: visitError } = await admin.from("orders").update(attribution).eq("id", orderId);
      // Missing columns = migration 016 not applied yet: the sale just isn't credited to a campaign.
      if (visitError && !isMissingSchema(visitError.code)) {
        console.error("[checkout] visit not saved", orderId, visitError.message);
      }
    });
  }

  return NextResponse.json({
    razorpayOrderId: rzp.id,
    keyId: razorpayKeyId,
    amount: rzp.amount,
    currency: rzp.currency,
    orderId,
    accessToken: createOrderAccessToken(orderId),
    orderUrl: orderPagePath(orderId),
    productTitle,
    // Razorpay pre-fill (readonly) so the buyer doesn't type the number again.
    prefill: buyerPhone ? { name: buyerName, contact: `+91${buyerPhone}` } : null,
  });
}
