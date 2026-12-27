import "server-only";
import { unstable_cache } from "next/cache";
import { getSupabaseAdmin } from "./supabase/server";
import { fetchAll } from "./supabase/fetch-all";
import { requireAdmin } from "./auth";
import { failureLabel } from "./payment-failure";
import { isMissingSchema } from "./visit-events";
import { ADMIN_DATA_TAG, SALES_START, parseOrderFilters, periodRange } from "./sales";
import { isPlaced, printBooks, printDaily, printSales, printStats, readPrintRows, type PrintRow, type PrintSales, type PrintStats } from "./print-stats";

// ---------------------------------------------------------------------------
// Dashboard → Analytics: everything we can learn from data we already keep
// (orders, the WhatsApp record, products). Read once per request (cached 30 s
// like the other admin pages) and summed up here, so the page only draws.
// Live payments only (from SALES_START). "Lost sale" = one buyer + one book
// that wasn't paid in the period, however many times they tried — so retries
// don't inflate it.
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const istDate = (ms: number) => new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);
const istHour = (ms: number) => new Date(ms + IST_OFFSET_MS).getUTCHours();
/** 0 = Monday … 6 = Sunday, in India. */
const istWeekday = (ms: number) => (new Date(ms + IST_OFFSET_MS).getUTCDay() + 6) % 7;

/** Meta's ad-click cookie is saved at checkout from 16 Oct 12:12 IST (migration 010 + token). */
export const AD_DATA_START = "2026-10-16T06:42:00Z";
/** The WhatsApp record (migration 014) starts 18 Oct evening. */
export const WHATSAPP_LOG_START = "2026-10-18T12:00:00Z";

type OrderRow = {
  id: string;
  product_id: number | null;
  amount: number;
  locale: string | null;
  status: string;
  created_at: string;
  paid_at: string | null;
  buyer_contact: string | null;
  whatsapp_number: string | null;
  refunded_amount: number | null;
  checkout_closed_at: string | null;
  download_count: number | null;
  whatsapp_sends: number | null;
  reminder_count: number | null;
  failure_reason: string | null;
  failure_description: string | null;
  failure_method: string | null;
  meta_fbc: string | null;
};
type LogRow = { order_id: string | null; kind: string; ok: boolean; created_at: string };
type ProductRow = { id: number; is_combo: boolean; title: string | null; title_mr: string | null };

export type Counted = Array<[label: string, count: number]>;
export type DropKind = "failed" | "cancelled" | "pending";

export interface Analytics {
  readAt: string;
  /** Printed books in the period (owner, 12 Dec): totals, and per book. available=false: table missing. */
  print: { available: boolean; stats: PrintStats; books: Array<PrintStats & { productId: number }> };
  /** E-books + printed books together (27 Dec): money in hand only, so COD counts once it is delivered. */
  total: { received: number; receivedChange: number | null; orders: number };
  period: { start: string | null; end: string; previousDays: number | null };
  money: {
    revenue: number;
    paid: number;
    attempts: number;
    tries: number;
    avgOrder: number | null;
    conversion: number | null;
    refunds: number;
    refundedAmount: number;
    revenueChange: number | null;
    paidChange: number | null;
    conversionChange: number | null;
  };
  /** One entry per IST day of the period (at least the last 7 days), oldest first. */
  daily: Array<{ date: string; paid: number; revenue: number; tries: number; printed: number; printReceived: number }>;
  lost: {
    sales: number;
    value: number;
    byKind: Record<DropKind, { sales: number; recovered: number }>;
    recovered: number;
    recoveredValue: number;
    otherBook: number;
    stillLost: number;
    stillLostValue: number;
    /** Median minutes from the first unpaid try to paying (recovered ones). */
    medianMinutesBack: number | null;
    /** Lost sales with a WhatsApp number: reminded vs not. */
    reminded: { sales: number; recovered: number; value: number };
    notReminded: { sales: number; recovered: number };
    /** Printed books: online payments started and not finished (one buyer + one book once). */
    print: { sales: number; value: number; orderedLater: number };
  };
  failures: { total: number; reasons: Counted; methods: Counted };
  books: Array<{ productId: number; tries: number; paid: number; revenue: number; conversion: number | null; lowConversion: boolean }>;
  languages: Array<{ locale: string; paid: number; revenue: number }>;
  kinds: { combo: { paid: number; revenue: number }; single: { paid: number; revenue: number } };
  customers: {
    buyers: number;
    newBuyers: number;
    repeatBuyers: number;
    booksPerBuyer: number | null;
    /** All-time buyers with exactly one paid book: the audience for a second-book offer. */
    oneBookBuyers: number;
    allTimeBuyers: number;
    /** Books bought by the same person (all time), most common pairs first. */
    pairs: Array<{ a: number; b: number; buyers: number }>;
    /** People who ordered a printed book in the period (by phone number). */
    print: { buyers: number; alsoEbook: number; onlyPrinted: number; repeat: number };
  };
  hours: Array<{ hour: number; paid: number; tries: number; failed: number; printed: number }>;
  weekdays: Array<{ day: number; paid: number; tries: number; printed: number }>;
  whatsapp: {
    since: string;
    sent: number;
    refused: number;
    pdf: { sent: number; refused: number };
    reminders: { sent: number; refused: number };
    paid: number;
    paidWithPdf: number;
    downloaded: number;
    /** Messages to printed-book buyers. */
    print: { confirm: { sent: number; refused: number }; dispatch: { sent: number; refused: number } };
    /** The latest messages (any period) were all refused — likely the Interakt wallet. */
    refusingNow: boolean;
  };
  ads: {
    since: string;
    fromAds: { tries: number; paid: number; revenue: number };
    other: { tries: number; paid: number; revenue: number };
    print: { fromAds: PrintSales; other: PrintSales };
  };
  traffic: Traffic;
  insights: Array<{ tone: "good" | "bad" | "info"; text: string }>;
}

/** Funnel steps, in order (migration 016). "paid" comes from orders linked by visit id. */
export const FUNNEL_STEPS = ["Visit", "Book page", "Buy tapped", "Details filled", "Razorpay opened", "Paid"] as const;

export interface CampaignRow {
  key: string;
  /** utm_campaign, or how the visit arrived when it carried no campaign tag. */
  label: string;
  /** The ad (utm_content) — only in the per-ad list. */
  ad: string | null;
  tagged: boolean;
  source: string;
  visits: number;
  buyTaps: number;
  /** E-books paid, and their ₹. */
  sales: number;
  revenue: number;
  /** Printed books ordered in the period: paid online, COD, ₹ received, ₹ due on delivery. */
  print: PrintSales;
  /** Visits that bought anything (e-book paid or printed book ordered) ÷ visits. */
  conversion: number | null;
  /** Typed in by an admin (campaign_spend), for the whole campaign. */
  spend: number | null;
  /** All-time ₹ in hand: e-books + printed (COD once delivered). */
  allTimeRevenue: number;
  /** All-time COD ₹ still to come. */
  allTimeDue: number;
  roas: number | null;
}

/** Printed-book path. Counted from the first recorded opening of the printed checkout. */
export const PRINT_FUNNEL_STEPS = ["Book page", "Printed checkout opened", "Order sent", "Order placed"] as const;

export interface Traffic {
  /** Migration 016 applied (events table readable). */
  ready: boolean;
  /** First recorded event (any period). */
  since: string | null;
  /** Visits that reached at least each of FUNNEL_STEPS. */
  funnel: number[];
  /** Per book: visits that reached at least Book page … Paid for that book. */
  books: Array<{ productId: number; steps: number[] }>;
  campaigns: CampaignRow[];
  ads: CampaignRow[];
  /** Visits that ordered a printed book, and how many of those did not also pay for an e-book. */
  printVisits: number;
  printOnlyVisits: number;
  printFunnel: { since: string | null; steps: number[]; books: Array<{ productId: number; steps: number[] }> };
  /** Paid orders in the period with no visit record (older pages, blocked storage, bought from a private tab). */
  untrackedSales: number;
}

type FunnelRow = { kind: "visit" | "book"; product_id: number | null; source: string | null; utm_campaign: string | null; utm_content: string | null; from_ad: boolean | null; step: number; visits: number };
type AttributionRow = { id: string; visit_id: string | null; utm_source: string | null; utm_campaign: string | null; utm_content: string | null; from_ad: boolean | null; referrer_host: string | null };

/** Same rule as analytics_funnel() in the database: where a visit came from. */
const sourceOf = (a: Pick<AttributionRow, "utm_source" | "from_ad" | "referrer_host">) => a.utm_source || (a.from_ad ? "facebook" : null) || a.referrer_host || "direct";
const untaggedLabel = (source: string, fromAd: boolean) =>
  fromAd ? "Meta ad (no campaign tag)" : source === "direct" ? "Direct / typed / app" : `From ${source}`;

const buyerOf = (o: OrderRow) => (o.buyer_contact || o.whatsapp_number || "").replace(/\D/g, "").slice(-10) || null;
const printBuyer = (r: PrintRow) => (r.phone || "").replace(/\D/g, "").slice(-10) || null;
const net = (o: OrderRow) => Number(o.amount || 0) - Number(o.refunded_amount || 0);
const dropKind = (o: OrderRow): DropKind => (o.status === "failed" ? "failed" : o.checkout_closed_at ? "cancelled" : "pending");
const pctChange = (now: number, then: number) => (then > 0 ? ((now - then) / then) * 100 : null);
const ms = (iso: string) => Date.parse(iso);

function countBy<T>(items: T[], key: (t: T) => string): Counted {
  const map = new Map<string, number>();
  for (const t of items) map.set(key(t), (map.get(key(t)) ?? 0) + 1);
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

/** Tries = distinct buyer + book pairs (a buyer without a number counts per attempt). */
function tries(rows: OrderRow[]): number {
  return new Set(rows.map((o) => `${buyerOf(o) ?? o.id}|${o.product_id}`)).size;
}

export async function getAnalytics(filters: ReturnType<typeof parseOrderFilters>): Promise<Analytics> {
  await requireAdmin();
  return cachedAnalytics(filters.period, filters.from, filters.to);
}

const cachedAnalytics = unstable_cache(
  (period: string, from: string, to: string) =>
    computeAnalytics(parseOrderFilters({ period, from, to })),
  ["admin-analytics-v4"],
  { revalidate: 30, tags: [ADMIN_DATA_TAG] },
);

/** The calculation itself (no auth check — callers must be admin-guarded). */
export async function computeAnalytics(filters: ReturnType<typeof parseOrderFilters>): Promise<Analytics> {
  const admin = getSupabaseAdmin();
  const now = Date.now();
  // Every order + WhatsApp record (paged: Supabase returns ≤ 1,000 rows per request).
  const [ordersRes, logRes, productsRes, printRes] = await Promise.all([
    fetchAll<OrderRow>(() =>
      admin
        .from("orders")
        .select(
          "id, product_id, amount, locale, status, created_at, paid_at, buyer_contact, whatsapp_number, refunded_amount, checkout_closed_at, download_count, whatsapp_sends, reminder_count, failure_reason, failure_description, failure_method, meta_fbc",
        )
        .gte("created_at", SALES_START)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true }),
    ),
    fetchAll<LogRow>(() =>
      admin.from("whatsapp_log").select("order_id, kind, ok, created_at").order("created_at", { ascending: true }).order("id", { ascending: true }),
    ),
    admin.from("products").select("id, is_combo, title, title_mr"),
    readPrintRows(admin, SALES_START),
  ]);
  if (ordersRes.error) throw new Error(ordersRes.error.message);
  if (productsRes.error) throw new Error(productsRes.error.message);
  const all = ordersRes.data;
  // The WhatsApp record is optional (migration 014): without it those numbers stay empty.
  const log = logRes.error ? [] : logRes.data;
  const products = (productsRes.data ?? []) as ProductRow[];
  const isCombo = new Map(products.map((p) => [p.id, p.is_combo]));

  // Period [start, end) and the one before it.
  const range = periodRange(filters, now);
  const floor = ms(SALES_START);
  const start = Math.max(range.start ?? floor, floor);
  const end = range.end ?? now;
  if (printRes.error) console.error("[analytics] print_orders", printRes.error.message);
  const printRows = printRes.error ? [] : printRes.data;
  const traffic = await readTraffic(admin, all, printRows, start, end);
  const inRange = (iso: string, a: number, b: number) => ms(iso) >= a && ms(iso) < b;
  // Printed books: every order row of the period, and the ones really placed.
  const printNow = printRows.filter((r) => inRange(r.created_at, start, end));
  const placedNow = printNow.filter(isPlaced);
  const printTotals = printStats(printRows, start, end);
  const rows = all.filter((o) => inRange(o.created_at, start, end));
  const prevStart = range.prevStart !== null ? Math.max(range.prevStart, floor) : null;
  const prev = prevStart !== null && range.prevEnd !== null && prevStart < range.prevEnd ? all.filter((o) => inRange(o.created_at, prevStart, range.prevEnd!)) : null;

  // ---- money
  const paidRows = rows.filter((o) => o.status === "paid");
  const revenue = paidRows.reduce((s, o) => s + net(o), 0);
  const triesNow = tries(rows);
  const conversion = triesNow ? paidRows.length / triesNow : null;
  const prevPaid = prev?.filter((o) => o.status === "paid") ?? null;
  const prevRevenue = prevPaid?.reduce((s, o) => s + net(o), 0) ?? 0;
  const prevConversion = prev && tries(prev) ? prevPaid!.length / tries(prev) : null;
  const money: Analytics["money"] = {
    revenue,
    paid: paidRows.length,
    attempts: rows.length,
    tries: triesNow,
    avgOrder: paidRows.length ? Math.round(revenue / paidRows.length) : null,
    conversion,
    refunds: paidRows.filter((o) => Number(o.refunded_amount || 0) > 0).length,
    refundedAmount: paidRows.reduce((s, o) => s + Number(o.refunded_amount || 0), 0),
    revenueChange: prevPaid ? pctChange(revenue, prevRevenue) : null,
    paidChange: prevPaid ? pctChange(paidRows.length, prevPaid.length) : null,
    conversionChange: conversion !== null && prevConversion ? (conversion - prevConversion) * 100 : null,
  };

  const received = revenue + printTotals.received;
  const prevReceived = prev && prevStart !== null ? prevRevenue + printStats(printRows, prevStart, range.prevEnd!).received : null;
  const total: Analytics["total"] = {
    received,
    receivedChange: prevReceived === null ? null : pctChange(received, prevReceived),
    orders: paidRows.length + placedNow.length,
  };

  // ---- daily (at least 7 days, at most the last 120)
  const dayStart = Math.min(start, now - 6 * DAY_MS);
  const days: string[] = [];
  for (let t = dayStart; istDate(t) <= istDate(end - 1); t += DAY_MS) days.push(istDate(t));
  const dayList = [...new Set(days)].slice(-120);
  const printByDay = printDaily(printRows, dayList, istDate);
  const daily = dayList.map((date, i) => {
    const of = all.filter((o) => istDate(ms(o.created_at)) === date);
    const paid = of.filter((o) => o.status === "paid");
    return { date, paid: paid.length, revenue: paid.reduce((s, o) => s + net(o), 0), tries: tries(of), printed: printByDay[i].prepaidCount + printByDay[i].codCount, printReceived: printByDay[i].prepaid + printByDay[i].collected };
  });

  // ---- lost sales & recovery
  const unpaid = rows.filter((o) => o.status !== "paid");
  const groups = new Map<string, OrderRow[]>();
  for (const o of unpaid) {
    const key = `${buyerOf(o) ?? o.id}|${o.product_id}`;
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }
  const paidAll = all.filter((o) => o.status === "paid");
  const remindedOrders = new Set(log.filter((l) => l.ok && l.kind !== "pdf" && l.order_id).map((l) => l.order_id!));
  const byKind: Analytics["lost"]["byKind"] = { failed: { sales: 0, recovered: 0 }, cancelled: { sales: 0, recovered: 0 }, pending: { sales: 0, recovered: 0 } };
  let lostValue = 0, stillLostValue = 0, recovered = 0, recoveredValue = 0, otherBook = 0;
  const minutesBack: number[] = [];
  const reminded = { sales: 0, recovered: 0, value: 0 };
  const notReminded = { sales: 0, recovered: 0 };
  for (const list of groups.values()) {
    const first = list[0];
    const last = list[list.length - 1];
    const buyer = buyerOf(first);
    const kind = dropKind(last);
    lostValue += Number(last.amount || 0);
    byKind[kind].sales++;
    const paidLater = buyer
      ? paidAll.find((p) => buyerOf(p) === buyer && p.product_id === first.product_id && ms(p.created_at) > ms(first.created_at))
      : undefined;
    const wasReminded = list.some((o) => (o.reminder_count ?? 0) > 0 || remindedOrders.has(o.id));
    if (paidLater) {
      recovered++;
      recoveredValue += net(paidLater);
      byKind[kind].recovered++;
      minutesBack.push((ms(paidLater.paid_at ?? paidLater.created_at) - ms(first.created_at)) / 60000);
    } else {
      stillLostValue += Number(last.amount || 0);
    }
    if (!paidLater && buyer && paidAll.some((p) => buyerOf(p) === buyer && ms(p.created_at) > ms(first.created_at))) {
      otherBook++;
    }
    if (buyer && /^[6-9]\d{9}$/.test(buyer)) {
      const bucket = wasReminded ? reminded : notReminded;
      bucket.sales++;
      if (paidLater) {
        bucket.recovered++;
        if (wasReminded) reminded.value += net(paidLater);
      }
    }
  }
  minutesBack.sort((a, b) => a - b);
  // Printed books: online payment opened but not paid. "Ordered later" = the same
  // number then placed a printed order for that book (COD counts).
  const printKey = (r: PrintRow) => `${printBuyer(r) ?? r.id}|${r.product_id}`;
  const unfinished = new Map<string, PrintRow>();
  for (const r of printNow) if (r.payment_mode === "online" && !r.paid_at) unfinished.set(printKey(r), unfinished.get(printKey(r)) ?? r);
  const placedAll = printRows.filter(isPlaced);
  const lostPrint = {
    sales: unfinished.size,
    value: [...unfinished.values()].reduce((s, r) => s + Number(r.amount || 0), 0),
    orderedLater: [...unfinished].filter(([key, r]) => placedAll.some((p) => printKey(p) === key && ms(p.created_at) > ms(r.created_at))).length,
  };
  const lost: Analytics["lost"] = {
    sales: groups.size,
    value: lostValue,
    byKind,
    recovered,
    recoveredValue,
    otherBook,
    stillLost: groups.size - recovered,
    stillLostValue,
    medianMinutesBack: minutesBack.length ? Math.round(minutesBack[Math.floor(minutesBack.length / 2)]) : null,
    reminded,
    notReminded,
    print: lostPrint,
  };

  // ---- why payments failed
  const failedRows = rows.filter((o) => o.status === "failed");
  const failures: Analytics["failures"] = {
    total: failedRows.length,
    reasons: countBy(failedRows, (o) => failureLabel(o) ?? "Not known yet"),
    methods: countBy(failedRows.filter((o) => o.failure_method), (o) => o.failure_method!),
  };

  // ---- books, languages, combo vs single
  const productIds = [...new Set(rows.map((o) => o.product_id).filter((id): id is number => id !== null))];
  const booksRaw = productIds.map((productId) => {
    const of = rows.filter((o) => o.product_id === productId);
    const paid = of.filter((o) => o.status === "paid");
    const t = tries(of);
    return { productId, tries: t, paid: paid.length, revenue: paid.reduce((s, o) => s + net(o), 0), conversion: t ? paid.length / t : null };
  });
  const books = booksRaw
    .map((b) => ({ ...b, lowConversion: b.tries >= 5 && conversion !== null && b.conversion !== null && b.conversion <= conversion / 2 }))
    .sort((a, b) => b.revenue - a.revenue || b.tries - a.tries);
  const languages = ["mr", "hi", "en"]
    .map((locale) => {
      const paid = paidRows.filter((o) => (o.locale ?? "mr") === locale);
      return { locale, paid: paid.length, revenue: paid.reduce((s, o) => s + net(o), 0) };
    })
    .filter((l) => l.paid > 0);
  const kindSum = (combo: boolean) => {
    const paid = paidRows.filter((o) => o.product_id !== null && Boolean(isCombo.get(o.product_id)) === combo);
    return { paid: paid.length, revenue: paid.reduce((s, o) => s + net(o), 0) };
  };

  // ---- customers
  const buyersNow = new Set(paidRows.map(buyerOf).filter((b): b is string => Boolean(b)));
  const paidCount = new Map<string, number>();
  const firstPaid = new Map<string, number>();
  const owns = new Map<string, Set<number>>();
  for (const p of paidAll) {
    const b = buyerOf(p);
    if (!b) continue;
    paidCount.set(b, (paidCount.get(b) ?? 0) + 1);
    firstPaid.set(b, Math.min(firstPaid.get(b) ?? Infinity, ms(p.created_at)));
    if (p.product_id !== null) owns.set(b, (owns.get(b) ?? new Set()).add(p.product_id));
  }
  const pairCount = new Map<string, number>();
  for (const set of owns.values()) {
    const ids = [...set].sort((x, y) => x - y);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const key = `${ids[i]}|${ids[j]}`;
      pairCount.set(key, (pairCount.get(key) ?? 0) + 1);
    }
  }
  const pairs = [...pairCount.entries()]
    .map(([key, buyers]) => {
      const [a, b] = key.split("|").map(Number);
      return { a, b, buyers };
    })
    .sort((x, y) => y.buyers - x.buyers)
    .slice(0, 5);
  const printBuyers = new Set(placedNow.map(printBuyer).filter((b): b is string => Boolean(b)));
  const printCount = new Map<string, number>();
  for (const p of placedAll) {
    const b = printBuyer(p);
    if (b) printCount.set(b, (printCount.get(b) ?? 0) + 1);
  }
  const alsoEbook = [...printBuyers].filter((b) => paidCount.has(b)).length;
  const customers: Analytics["customers"] = {
    buyers: buyersNow.size,
    newBuyers: [...buyersNow].filter((b) => (firstPaid.get(b) ?? 0) >= start).length,
    repeatBuyers: [...buyersNow].filter((b) => (paidCount.get(b) ?? 0) >= 2).length,
    booksPerBuyer: buyersNow.size ? paidRows.filter((o) => buyerOf(o)).length / buyersNow.size : null,
    oneBookBuyers: [...owns.values()].filter((s) => s.size === 1).length,
    allTimeBuyers: owns.size,
    pairs,
    print: {
      buyers: printBuyers.size,
      alsoEbook,
      onlyPrinted: printBuyers.size - alsoEbook,
      repeat: [...printBuyers].filter((b) => (printCount.get(b) ?? 0) >= 2).length,
    },
  };

  // ---- timing (when people try and buy)
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const of = rows.filter((o) => istHour(ms(o.created_at)) === hour);
    return { hour, paid: of.filter((o) => o.status === "paid").length, tries: tries(of), failed: of.filter((o) => o.status === "failed").length, printed: placedNow.filter((r) => istHour(ms(r.created_at)) === hour).length };
  });
  const weekdays = Array.from({ length: 7 }, (_, day) => {
    const of = rows.filter((o) => istWeekday(ms(o.created_at)) === day);
    return { day, paid: of.filter((o) => o.status === "paid").length, tries: tries(of), printed: placedNow.filter((r) => istWeekday(ms(r.created_at)) === day).length };
  });

  // ---- WhatsApp
  const logNow = log.filter((l) => inRange(l.created_at, start, end));
  const latest = log.slice(-3);
  const kindCount = (kind: string) => ({ sent: logNow.filter((l) => l.ok && l.kind === kind).length, refused: logNow.filter((l) => !l.ok && l.kind === kind).length });
  const whatsapp: Analytics["whatsapp"] = {
    since: WHATSAPP_LOG_START,
    sent: logNow.filter((l) => l.ok).length,
    refused: logNow.filter((l) => !l.ok).length,
    pdf: { sent: logNow.filter((l) => l.ok && l.kind === "pdf").length, refused: logNow.filter((l) => !l.ok && l.kind === "pdf").length },
    reminders: {
      sent: logNow.filter((l) => l.ok && l.kind.startsWith("reminder")).length,
      refused: logNow.filter((l) => !l.ok && l.kind.startsWith("reminder")).length,
    },
    paid: paidRows.length,
    paidWithPdf: paidRows.filter((o) => (o.whatsapp_sends ?? 0) > 0).length,
    downloaded: paidRows.filter((o) => (o.download_count ?? 0) > 0).length,
    print: { confirm: kindCount("print_confirm"), dispatch: kindCount("print_dispatch") },
    refusingNow: latest.length === 3 && latest.every((l) => !l.ok) && now - ms(latest[2].created_at) < 12 * 60 * 60 * 1000,
  };

  // ---- Meta ads (orders that came from an ad click carry Meta's fbc cookie)
  const adRows = rows.filter((o) => ms(o.created_at) >= ms(AD_DATA_START));
  const adPart = (list: OrderRow[]) => {
    const paid = list.filter((o) => o.status === "paid");
    return { tries: tries(list), paid: paid.length, revenue: paid.reduce((s, o) => s + net(o), 0) };
  };
  const ads: Analytics["ads"] = {
    since: AD_DATA_START,
    fromAds: adPart(adRows.filter((o) => o.meta_fbc)),
    other: adPart(adRows.filter((o) => !o.meta_fbc)),
    // Printed orders carry the visit's own ad-click flag instead.
    print: { fromAds: printSales(placedNow.filter((r) => r.from_ad)), other: printSales(placedNow.filter((r) => !r.from_ad)) },
  };

  return {
    readAt: new Date(now).toISOString(),
    print: { available: !printRes.error, stats: printTotals, books: printBooks(printRows, start, end) },
    total,
    period: { start: new Date(start).toISOString(), end: new Date(end).toISOString(), previousDays: prev ? Math.round((end - start) / DAY_MS) : null },
    money,
    daily,
    lost,
    failures,
    books,
    languages,
    kinds: { combo: kindSum(true), single: kindSum(false) },
    customers,
    hours,
    weekdays,
    whatsapp,
    ads,
    traffic,
    insights: buildInsights({ total, money, lost, failures, books, hours, whatsapp, ads, traffic, codWaiting: placedAll.filter((r) => r.status === "cod_pending").length }, (id) => {
      const p = products.find((x) => x.id === id);
      return p?.title_mr || p?.title || `#${id}`;
    }),
  };
}

/**
 * First-party funnel + campaigns (migration 016). Counts come grouped from
 * analytics_funnel() in the database; sales and revenue per campaign from the
 * tags saved on each order. Before the migration everything is empty (ready: false).
 */
async function readTraffic(admin: ReturnType<typeof getSupabaseAdmin>, all: OrderRow[], printRows: PrintRow[], start: number, end: number): Promise<Traffic> {
  const empty: Traffic = {
    ready: false, since: null, funnel: FUNNEL_STEPS.map(() => 0), books: [], campaigns: [], ads: [], untrackedSales: 0,
    printVisits: 0, printOnlyVisits: 0, printFunnel: { since: null, steps: [], books: [] },
  };
  const [funnelRes, firstRes, attrRes, spendRes, printFunnel] = await Promise.all([
    // Grouped rows from the database; paged too in case campaigns × steps pass 1,000.
    fetchAll<FunnelRow>(() => admin.rpc("analytics_funnel", { p_start: new Date(start).toISOString(), p_end: new Date(end).toISOString() })),
    admin.from("events").select("created_at").order("created_at", { ascending: true }).limit(1),
    fetchAll<AttributionRow>(() =>
      admin
        .from("orders")
        .select("id, visit_id, utm_source, utm_campaign, utm_content, from_ad, referrer_host")
        .not("visit_id", "is", null)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true }),
    ),
    admin.from("campaign_spend").select("campaign, spend"),
    readPrintFunnel(admin, printRows, start, end),
  ]);
  for (const res of [funnelRes, firstRes, attrRes, spendRes]) {
    if (res.error && isMissingSchema(res.error.code)) return empty;
    if (res.error) throw new Error(res.error.message);
  }
  const rows = funnelRes.data;
  const attribution = attrRes.data;
  const spendOf = new Map(((spendRes.data ?? []) as Array<{ campaign: string; spend: number }>).map((r) => [r.campaign, Number(r.spend)]));
  const since = (firstRes.data?.[0] as { created_at: string } | undefined)?.created_at ?? null;
  const reached = (list: FunnelRow[], step: number) => list.filter((r) => r.step >= step).reduce((s, r) => s + Number(r.visits), 0);

  const visitRows = rows.filter((r) => r.kind === "visit");
  const funnel = FUNNEL_STEPS.map((_, i) => reached(visitRows, i + 1));

  const bookIds = [...new Set(rows.filter((r) => r.kind === "book" && r.product_id !== null).map((r) => r.product_id!))];
  const books = bookIds
    .map((productId) => {
      const of = rows.filter((r) => r.kind === "book" && r.product_id === productId);
      return { productId, steps: [2, 3, 4, 5, 6].map((step) => reached(of, step)) };
    })
    .sort((a, b) => b.steps[0] - a.steps[0]);

  // Orders: paid ones, keyed by id, to credit sales to campaigns.
  const orderById = new Map(all.map((o) => [o.id, o]));
  const inPeriod = (o: OrderRow) => ms(o.created_at) >= start && ms(o.created_at) < end;
  const paidTracked = attribution
    .map((a) => ({ a, o: orderById.get(a.id) }))
    .filter((x): x is { a: AttributionRow; o: OrderRow } => x.o?.status === "paid");

  // Printed books: every order carries its visit id and campaign tags (print_orders).
  const placedPrint = printRows.filter(isPlaced);
  const inPeriodPrint = (r: PrintRow) => ms(r.created_at) >= start && ms(r.created_at) < end;
  const ebookVisits = new Set(paidTracked.map(({ a }) => a.visit_id));
  const visitsOf = (list: PrintRow[]) => new Set(list.map((r) => r.visit_id).filter((v): v is string => Boolean(v)));
  const printVisitIds = visitsOf(placedPrint.filter(inPeriodPrint));
  const printOnlyVisits = [...printVisitIds].filter((v) => !ebookVisits.has(v)).length;

  const build = (byAd: boolean): CampaignRow[] => {
    const groups = new Map<string, CampaignRow>();
    const group = (campaign: string | null, content: string | null, source: string, fromAd: boolean) => {
      const label = campaign || untaggedLabel(source, fromAd);
      const ad = byAd ? content || "(no ad tag)" : null;
      const key = `${label}|${ad ?? ""}`;
      let row = groups.get(key);
      if (!row) {
        const spend = !byAd && campaign ? spendOf.get(campaign) ?? null : null;
        row = { key, label, ad, tagged: Boolean(campaign), source, visits: 0, buyTaps: 0, sales: 0, revenue: 0, print: { prepaid: 0, cod: 0, received: 0, due: 0 }, conversion: null, spend, allTimeRevenue: 0, allTimeDue: 0, roas: null };
        groups.set(key, row);
      }
      return row;
    };
    const paidVisits = new Map<string, number>();
    for (const r of visitRows) {
      const row = group(r.utm_campaign, r.utm_content, r.source ?? "direct", Boolean(r.from_ad));
      row.visits += Number(r.visits);
      if (r.step >= 3) row.buyTaps += Number(r.visits);
      if (r.step >= 6) paidVisits.set(row.key, (paidVisits.get(row.key) ?? 0) + Number(r.visits));
    }
    for (const { a, o } of paidTracked) {
      const row = group(a.utm_campaign, a.utm_content, sourceOf(a), Boolean(a.from_ad));
      row.allTimeRevenue += net(o);
      if (inPeriod(o)) {
        row.sales++;
        row.revenue += net(o);
      }
    }
    const printGroups = new Map<string, PrintRow[]>();
    for (const r of placedPrint) {
      const source = { utm_source: r.utm_source ?? null, from_ad: Boolean(r.from_ad), referrer_host: r.referrer_host ?? null };
      const { key } = group(r.utm_campaign ?? null, r.utm_content ?? null, sourceOf(source), source.from_ad);
      printGroups.set(key, [...(printGroups.get(key) ?? []), r]);
    }
    const list = [...groups.values()];
    for (const row of list) {
      const printed = printGroups.get(row.key) ?? [];
      const allTime = printSales(printed);
      const now = printed.filter(inPeriodPrint);
      row.print = printSales(now);
      row.allTimeRevenue += allTime.received;
      row.allTimeDue = allTime.due;
      const printOnly = [...visitsOf(now)].filter((v) => !ebookVisits.has(v)).length;
      row.conversion = row.visits ? Math.min(1, ((paidVisits.get(row.key) ?? 0) + printOnly) / row.visits) : null;
      row.roas = row.spend ? row.allTimeRevenue / row.spend : null;
    }
    // Best first by ₹ sold: received + COD on its way.
    const sold = (r: CampaignRow) => r.revenue + r.print.received + r.print.due;
    return list
      .filter((r) => r.visits > 0 || r.sales > 0 || r.print.prepaid + r.print.cod > 0 || r.spend !== null)
      .sort((x, y) => sold(y) - sold(x) || y.visits - x.visits);
  };

  const trackedIds = new Set(attribution.map((a) => a.id));
  const trackingFrom = since ? ms(since) : Infinity;
  const untrackedSales = all.filter((o) => o.status === "paid" && inPeriod(o) && ms(o.created_at) >= trackingFrom && !trackedIds.has(o.id)).length;

  return { ready: true, since, funnel, books, campaigns: build(false), ads: build(true).filter((r) => r.tagged).slice(0, 15), untrackedSales, printVisits: printVisitIds.size, printOnlyVisits, printFunnel };
}

/**
 * Printed path (migration 024): book page → printed checkout opened → order sent →
 * placed (COD, or paid online). Opening the checkout is recorded only since
 * 27 Dec 2026, so the whole path counts from its first record — never from
 * before, where the second step would read 0.
 */
async function readPrintFunnel(admin: ReturnType<typeof getSupabaseAdmin>, printRows: PrintRow[], start: number, end: number): Promise<Traffic["printFunnel"]> {
  const none: Traffic["printFunnel"] = { since: null, steps: [], books: [] };
  const first = await admin.from("events").select("created_at").eq("name", "print_open").gte("created_at", "2026-12-27T00:00:00Z").order("created_at", { ascending: true }).limit(1);
  const since = (first.data?.[0] as { created_at: string } | undefined)?.created_at;
  if (first.error || !since) return none;
  const from = Math.max(start, ms(since));
  if (from >= end) return { ...none, since };
  const { data, error } = await admin.rpc("analytics_print_funnel", { p_start: new Date(from).toISOString(), p_end: new Date(end).toISOString() });
  if (error) {
    console.error("[analytics] print funnel", error.message);
    return none;
  }
  const rows = data as Array<{ product_id: number | null; viewed: number; opened: number }>;
  const sent = printRows.filter((r) => r.visit_id && ms(r.created_at) >= from && ms(r.created_at) < end);
  const visits = (list: PrintRow[]) => new Set(list.map((r) => r.visit_id)).size;
  const steps = (productId: number | null) => {
    const seen = rows.find((r) => r.product_id === productId);
    const of = productId === null ? sent : sent.filter((r) => r.product_id === productId);
    return [Number(seen?.viewed ?? 0), Number(seen?.opened ?? 0), visits(of), visits(of.filter(isPlaced))];
  };
  const books = rows
    .filter((r) => r.product_id !== null && Number(r.opened) > 0)
    .map((r) => ({ productId: r.product_id!, steps: steps(r.product_id) }))
    .sort((a, b) => b.steps[1] - a.steps[1]);
  return { since, steps: steps(null), books };
}

const pct = (n: number) => `${Math.round(n * 100)}%`;
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const hourLabel = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? "am" : "pm"}`;

/** Plain-language findings for the top of the page, most urgent first. */
function buildInsights(
  a: Pick<Analytics, "total" | "money" | "lost" | "failures" | "books" | "hours" | "whatsapp" | "ads" | "traffic"> & { codWaiting: number },
  title: (productId: number) => string,
): Analytics["insights"] {
  const out: Analytics["insights"] = [];
  if (a.whatsapp.refusingNow) {
    out.push({ tone: "bad", text: "WhatsApp is refusing messages right now — check the Interakt wallet balance, then use “Send all again” on the WhatsApp page." });
  }
  if (a.codWaiting >= 20) {
    out.push({ tone: "bad", text: `${a.codWaiting.toLocaleString("en-IN")} printed COD orders are still “waiting to confirm”. Mark them Confirmed, Shipped and Delivered on the Printed page — their money counts only once they are delivered.` });
  }
  if (a.total.receivedChange !== null) {
    const up = a.total.receivedChange >= 0;
    out.push({ tone: up ? "good" : "bad", text: `Money received is ${up ? "up" : "down"} ${Math.abs(Math.round(a.total.receivedChange))}% compared with the period before (e-books + printed).` });
  }
  if (a.failures.total >= 3 && a.failures.reasons[0]) {
    const [label, n] = a.failures.reasons[0];
    const share = n / a.failures.total;
    if (label !== "Not known yet" && share >= 0.4) {
      out.push({
        tone: "info",
        text:
          label === "Payment timed out"
            ? `${pct(share)} of failed payments timed out: the buyer didn't approve in the UPI app in time. Not a site problem — the WhatsApp reminder is what brings them back.`
            : `Most failed payments (${pct(share)}): ${label}.`,
      });
    }
  }
  if (a.lost.sales > 0) {
    out.push({
      tone: a.lost.recovered > 0 ? "good" : "info",
      text: `${a.lost.recovered} of ${a.lost.sales} lost sales came back and paid later (${inr(a.lost.recoveredValue)}). ${inr(a.lost.stillLostValue)} is still unpaid.`,
    });
  }
  const r = a.lost.reminded;
  const n = a.lost.notReminded;
  if (r.sales >= 5 && n.sales >= 5) {
    const withRate = r.recovered / r.sales;
    const withoutRate = n.recovered / n.sales;
    out.push({
      tone: withRate > withoutRate ? "good" : "info",
      text: `Buyers who got a WhatsApp reminder came back ${pct(withRate)} of the time, against ${pct(withoutRate)} without one.`,
    });
  }
  const sold = (h: Analytics["hours"][number]) => h.paid + h.printed;
  const bestHours = [...a.hours].sort((x, y) => sold(y) - sold(x)).filter((h) => sold(h) > 0).slice(0, 3);
  if (bestHours.length >= 2 && a.total.orders >= 10) {
    out.push({ tone: "info", text: `Most sales come around ${bestHours.map((h) => hourLabel(h.hour)).join(", ")} — good times to run ads.` });
  }
  const low = a.books.find((b) => b.lowConversion);
  if (low) {
    out.push({ tone: "bad", text: `“${title(low.productId)}”: ${low.tries} people tried, only ${low.paid} paid — check its price, cover and description.` });
  }
  const f = a.traffic.funnel;
  if (a.traffic.ready && f[0] >= 30) {
    // The step that loses the most people (of those who reached the step before).
    let worst = -1;
    for (let i = 1; i < f.length; i++) {
      if (f[i - 1] >= 10 && (worst < 0 || f[i] / f[i - 1] < f[worst] / f[worst - 1])) worst = i;
    }
    if (worst > 0) {
      out.push({
        tone: "info",
        text: `Biggest drop-off: ${FUNNEL_STEPS[worst - 1]} → ${FUNNEL_STEPS[worst]} — only ${pct(f[worst] / f[worst - 1])} go on (${f[worst]} of ${f[worst - 1]} visits).`,
      });
    }
  }
  // Campaigns come sorted, best first (e-books + printed).
  const best = a.traffic.campaigns.find((c) => c.tagged && c.sales + c.print.prepaid + c.print.cod > 0);
  if (best) {
    const parts = [`${best.sales} e-books`, `${best.print.prepaid + best.print.cod} printed`];
    out.push({ tone: "good", text: `Best campaign: “${best.label}” — ${parts.join(" + ")}, ${inr(best.revenue + best.print.received)} received${best.print.due ? ` and ${inr(best.print.due)} COD to come` : ""}${best.roas !== null ? `, ${best.roas.toFixed(1)}× its ad spend` : ""}.` });
  }
  const adOrders = a.ads.fromAds.paid + a.ads.print.fromAds.prepaid + a.ads.print.fromAds.cod;
  const allOrders = adOrders + a.ads.other.paid + a.ads.print.other.prepaid + a.ads.print.other.cod;
  if (allOrders >= 5) {
    out.push({ tone: "info", text: `${pct(adOrders / allOrders)} of orders (e-books + printed) come from Meta ad clicks.` });
  }
  return out;
}
