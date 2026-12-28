import "server-only";
import crypto from "crypto";
import { DatabaseUnavailableError, getSupabaseAdmin } from "./supabase/server";
import { fetchAll } from "./supabase/fetch-all";
import { fetchOrderPayments, isRazorpayConfigured } from "./razorpay";
import { requireAdmin } from "./auth";
import type { PrintAddress } from "./print-address";
import { printTotal, type PrintPayment } from "./print-copy";
import { sendPrintMessage } from "./print-messages";
import { sendMetaPrintPurchase } from "./meta-capi";

// ---------------------------------------------------------------------------
// Printed-book orders (migration 018, client 26 Nov). Separate from e-book
// `orders`: online ₹399 via Razorpay, or Cash on Delivery ₹449. The admin
// moves each order New → Confirmed (COD) → Shipped → Delivered.
// ---------------------------------------------------------------------------

export const PRINT_STATUSES = ["pending_payment", "paid", "failed", "cod_pending", "confirmed", "shipped", "delivered", "cancelled", "returned"] as const;
export type PrintStatus = (typeof PRINT_STATUSES)[number];

export interface PrintOrder extends PrintAddress {
  id: string;
  order_no: string;
  created_at: string;
  updated_at: string;
  product_id: number | null;
  product_title: string;
  locale: string;
  payment_mode: PrintPayment;
  amount: number;
  status: PrintStatus;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  paid_at: string | null;
  confirmed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  courier: string | null;
  tracking_no: string | null;
  admin_note: string | null;
  /** Buyer WhatsApp messages (migration 022). */
  confirm_msg_at?: string | null;
  dispatch_msg_at?: string | null;
  utm_campaign: string | null;
  from_ad: boolean;
}

/** Short number shown to the buyer and the admin: P-7F3A21. */
function newOrderNo(): string {
  return `P-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

/** Saves a new order (retries the short number on the rare clash). */
export async function createPrintOrder(input: {
  productId: number;
  productTitle: string;
  locale: string;
  payment: PrintPayment;
  amount: number;
  address: PrintAddress;
  visit?: Record<string, unknown> | null;
  /** Meta cookies + browser (migration 023), or null when the Conversions API is off. */
  meta?: Record<string, string | null> | null;
}): Promise<{ id: string; orderNo: string }> {
  const admin = getSupabaseAdmin();
  const { address: a } = input;
  for (let attempt = 0; attempt < 3; attempt++) {
    const orderNo = newOrderNo();
    const { data, error } = await admin
      .from("print_orders")
      .insert({
        order_no: orderNo,
        product_id: input.productId,
        product_title: input.productTitle,
        locale: input.locale,
        payment_mode: input.payment,
        amount: input.amount,
        status: input.payment === "cod" ? "cod_pending" : "pending_payment",
        name: a.name,
        phone: a.phone,
        house: a.house,
        area: a.area,
        landmark: a.landmark || null,
        pincode: a.pincode,
        city: a.city,
        district: a.district,
        state: a.state,
        ...(input.visit ?? {}),
        ...(input.meta ?? {}),
      })
      .select("id")
      .single();
    if (!error && data) return { id: data.id as string, orderNo };
    if (error?.code !== "23505") throw new DatabaseUnavailableError("create print order", error ?? new Error("no row"));
  }
  throw new Error("could not pick an order number");
}

export async function setPrintRazorpayOrder(id: string, razorpayOrderId: string): Promise<void> {
  const { error } = await getSupabaseAdmin().from("print_orders").update({ razorpay_order_id: razorpayOrderId }).eq("id", id);
  if (error) throw new DatabaseUnavailableError("save print razorpay order", error);
}

/** An online order changes to COD only this soon after it was started. */
const SWITCH_HOURS = 2;

/**
 * The buyer chose online, didn't pay, and now orders the same book with Cash on
 * Delivery (owner, 28 Dec): their unpaid online order becomes the COD order, so
 * the team sees one order, not a leftover "not paid" copy. Found by phone + book,
 * so it also works after the page was reloaded (e.g. back from a UPI app).
 *   null   = nothing to change: create a normal COD order
 *   "cod"  = changed
 *   "paid" = Razorpay already has the money: it stays an online order
 * The Razorpay order id is kept: a payment that still arrives later turns the
 * order back into a paid online one (markPrintOrderPaid).
 */
export async function switchUnpaidToCod(input: { productId: number; address: PrintAddress; locale: string }): Promise<{ id: string; orderNo: string; result: "cod" | "paid" } | null> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("print_orders")
    .select("id, order_no, amount, razorpay_order_id")
    .eq("phone", input.address.phone)
    .eq("product_id", input.productId)
    .eq("payment_mode", "online")
    .in("status", ["pending_payment", "failed"])
    .gte("created_at", new Date(Date.now() - SWITCH_HOURS * 3600_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) {
    console.error("[print] switch lookup failed", error.message);
    return null; // a second order is better than no order
  }
  const row = data?.[0] as { id: string; order_no: string; amount: number; razorpay_order_id: string | null } | undefined;
  if (!row) return null;

  if (row.razorpay_order_id && isRazorpayConfigured) {
    try {
      const payments = await fetchOrderPayments(row.razorpay_order_id);
      const got = payments.find((p) => (p.status === "captured" || p.status === "authorized") && p.amount === row.amount * 100);
      if (got) {
        if (got.status === "captured") await markPrintOrderPaid({ razorpayOrderId: row.razorpay_order_id, razorpayPaymentId: got.id, amountPaise: got.amount });
        return { id: row.id, orderNo: row.order_no, result: "paid" };
      }
    } catch (lookupError) {
      console.error("[print] switch: Razorpay lookup failed", row.order_no, String(lookupError));
    }
  }

  const a = input.address;
  const { data: changed, error: updateError } = await admin
    .from("print_orders")
    .update({
      payment_mode: "cod",
      amount: printTotal("cod"),
      status: "cod_pending",
      locale: input.locale,
      name: a.name,
      house: a.house,
      area: a.area,
      landmark: a.landmark || null,
      pincode: a.pincode,
      city: a.city,
      district: a.district,
      state: a.state,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id)
    // Not if a payment was recorded in this very moment.
    .in("status", ["pending_payment", "failed"])
    .select("id");
  if (updateError) throw new DatabaseUnavailableError("switch print order to cod", updateError);
  if (!changed?.length) return { id: row.id, orderNo: row.order_no, result: "paid" };
  console.error("[print] switched to COD", row.order_no);
  return { id: row.id, orderNo: row.order_no, result: "cod" };
}

/**
 * Online payment captured → paid. Idempotent (confirm, webhook and the 10-min
 * check may all call it); a failed attempt that is later paid becomes paid.
 * Returns the order when this call or an earlier one marked it paid.
 * An order switched to COD whose online payment still came through goes back to
 * "paid online ₹399" while it isn't shipped, so the buyer never pays twice;
 * once shipped or cancelled, the payment is written on the order for the team.
 */
export async function markPrintOrderPaid(opts: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  amountPaise?: number;
}): Promise<{ id: string; orderNo: string } | null> {
  const admin = getSupabaseAdmin();
  const { data: order, error } = await admin
    .from("print_orders")
    .select("id, order_no, amount, status, payment_mode, razorpay_payment_id, admin_note")
    .eq("razorpay_order_id", opts.razorpayOrderId)
    .maybeSingle();
  if (error) throw new DatabaseUnavailableError("print order lookup", error);
  if (!order) return null;
  const switched = order.payment_mode === "cod";
  const expected = switched ? printTotal("online") : order.amount;
  if (opts.amountPaise !== undefined && opts.amountPaise !== expected * 100) {
    console.error("[print] amount mismatch", order.order_no, opts.amountPaise);
    return null;
  }
  if (order.razorpay_payment_id && order.razorpay_payment_id === opts.razorpayPaymentId && order.status !== "paid") {
    return { id: order.id, orderNo: order.order_no }; // this payment is already on the order
  }
  if (switched && (order.status === "cod_pending" || order.status === "confirmed")) {
    const now = new Date().toISOString();
    const { data: back, error: backError } = await admin
      .from("print_orders")
      .update({ payment_mode: "online", amount: expected, status: "paid", razorpay_payment_id: opts.razorpayPaymentId, paid_at: now, updated_at: now })
      .eq("id", order.id)
      .eq("payment_mode", "cod")
      .in("status", ["cod_pending", "confirmed"])
      .select("id");
    if (backError) throw new DatabaseUnavailableError("late payment after COD", backError);
    if (back?.length) {
      console.error("[print] paid online after switching to COD", order.order_no);
      // Their first message said "pay ₹449 in cash": send it again with "₹399 paid online".
      await sendPrintMessage(order.id, "confirm", { again: true });
    }
    return { id: order.id, orderNo: order.order_no };
  }
  if (["shipped", "delivered", "cancelled", "returned"].includes(order.status) && !order.razorpay_payment_id) {
    const note = `⚠️ ₹${expected} also paid ONLINE (${opts.razorpayPaymentId}) — ${order.status === "shipped" ? "don't collect cash, or refund it" : "refund it"}`;
    const { error: noteError } = await admin
      .from("print_orders")
      .update({ razorpay_payment_id: opts.razorpayPaymentId, admin_note: [order.admin_note, note].filter(Boolean).join(" · ").slice(0, 500), updated_at: new Date().toISOString() })
      .eq("id", order.id);
    if (noteError) throw new DatabaseUnavailableError("note late payment", noteError);
    console.error("[print] online payment on a", order.status, "order", order.order_no);
    return { id: order.id, orderNo: order.order_no };
  }
  if (order.status === "pending_payment" || order.status === "failed") {
    const { error: updateError } = await admin
      .from("print_orders")
      .update({ status: "paid", razorpay_payment_id: opts.razorpayPaymentId, paid_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", order.id)
      .in("status", ["pending_payment", "failed"]);
    if (updateError) throw new DatabaseUnavailableError("mark print order paid", updateError);
    console.error("[print] paid", order.order_no);
  }
  // WhatsApp "order received" — once per order (confirm_msg_at), whichever of
  // confirm page / webhook / 10-min check gets here first. Never fails the payment.
  if (["pending_payment", "failed", "paid"].includes(order.status)) {
    await sendPrintMessage(order.id, "confirm");
    // Meta server-side Purchase (₹399), once per order (meta_capi_sent_at).
    await sendMetaPrintPurchase(order.id);
  }
  return { id: order.id, orderNo: order.order_no };
}

/** Razorpay reported a failed attempt (the buyer can still retry and pay). */
export async function markPrintOrderFailed(razorpayOrderId: string): Promise<boolean> {
  const { data, error } = await getSupabaseAdmin()
    .from("print_orders")
    .update({ status: "failed", updated_at: new Date().toISOString() })
    .eq("razorpay_order_id", razorpayOrderId)
    .eq("status", "pending_payment")
    .select("id");
  if (error) throw new DatabaseUnavailableError("mark print order failed", error);
  return (data ?? []).length > 0;
}

/** Is this Razorpay order a printed-book order? (webhook routing) */
export async function isPrintRazorpayOrder(razorpayOrderId: string): Promise<boolean> {
  const { count, error } = await getSupabaseAdmin()
    .from("print_orders")
    .select("id", { count: "exact", head: true })
    .eq("razorpay_order_id", razorpayOrderId);
  // Migration 018 not applied yet → not a print order.
  if (error) return false;
  return (count ?? 0) > 0;
}

/** 10-min cron: online orders of the last 48 h (also ones switched to COD) that Razorpay captured but we never recorded. */
export async function reconcilePrintOrders(hours = 48): Promise<{ pending: number; recovered: number }> {
  if (!isRazorpayConfigured) return { pending: 0, recovered: 0 };
  const { data, error } = await getSupabaseAdmin()
    .from("print_orders")
    .select("razorpay_order_id, amount, payment_mode")
    .or("status.in.(pending_payment,failed),and(payment_mode.eq.cod,status.in.(cod_pending,confirmed,shipped))")
    .not("razorpay_order_id", "is", null)
    .is("razorpay_payment_id", null)
    .order("created_at", { ascending: false })
    .gte("created_at", new Date(Date.now() - hours * 3600_000).toISOString())
    .limit(200);
  if (error) {
    if (error.code === "42P01") return { pending: 0, recovered: 0 }; // migration 018 not applied
    throw new DatabaseUnavailableError("print reconcile", error);
  }
  let recovered = 0;
  for (const row of (data ?? []) as Array<{ razorpay_order_id: string; amount: number; payment_mode: PrintPayment }>) {
    const expected = row.payment_mode === "cod" ? printTotal("online") : row.amount;
    try {
      const payments = await fetchOrderPayments(row.razorpay_order_id);
      const captured = payments.find((p) => p.status === "captured" && p.amount === expected * 100);
      if (captured && (await markPrintOrderPaid({ razorpayOrderId: row.razorpay_order_id, razorpayPaymentId: captured.id }))) recovered++;
    } catch (lookupError) {
      console.error("[print] reconcile lookup failed", String(lookupError));
    }
  }
  return { pending: (data ?? []).length, recovered };
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export const PRINT_TABS = ["todo", "all", "pending_payment", "cod_pending", "paid", "confirmed", "shipped", "delivered", "cancelled"] as const;
export type PrintTab = (typeof PRINT_TABS)[number];
/** "To do" = waiting for the admin: paid online, or COD to confirm / confirmed, not yet shipped. */
const TODO: PrintStatus[] = ["paid", "cod_pending", "confirmed"];

// Period filter (owner, 12 Dec), by the day the order was placed, in India time.
export const PRINT_PERIODS = ["today", "yesterday", "week", "month", "all", "day", "custom"] as const;
export type PrintPeriod = (typeof PRINT_PERIODS)[number];
export type PrintFilters = { tab: PrintTab; q: string; period: PrintPeriod; day: string; from: string; to: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 24 * 3600_000;
const IST = 5.5 * 3600_000;
const istMidnight = (date: string) => Date.parse(`${date}T00:00:00+05:30`);
const istToday = (now: number) => Math.floor((now + IST) / DAY) * DAY - IST;

/** Reads ?tab, ?q, ?period, ?day, ?from, ?to (bad values fall back to the defaults). */
export function parsePrintFilters(get: (key: string) => string): PrintFilters {
  const date = (k: string) => (DATE_RE.test(get(k)) ? get(k) : "");
  return {
    tab: PRINT_TABS.find((t) => t === get("tab")) ?? "todo",
    q: get("q").trim().slice(0, 60),
    period: PRINT_PERIODS.find((p) => p === get("period")) ?? "all",
    day: date("day"),
    from: date("from"),
    to: date("to"),
  };
}

/** [start, end) in epoch ms, or null for "all" (and for a day / range not picked yet). */
export function printPeriodRange(f: Pick<PrintFilters, "period" | "day" | "from" | "to">, now = Date.now()): [number, number] | null {
  const today = istToday(now);
  switch (f.period) {
    case "today":
      return [today, Infinity];
    case "yesterday":
      return [today - DAY, today];
    case "week":
      return [now - 7 * DAY, Infinity];
    case "month":
      return [now - 30 * DAY, Infinity];
    case "day":
      return f.day ? [istMidnight(f.day), istMidnight(f.day) + DAY] : null;
    case "custom":
      return f.from || f.to ? [f.from ? istMidnight(f.from) : 0, f.to ? istMidnight(f.to) + DAY : Infinity] : null;
    default:
      return null;
  }
}

export async function getPrintOrdersView(filters: PrintFilters) {
  await requireAdmin();
  const admin = getSupabaseAdmin();
  const { data, error } = await fetchAll<PrintOrder>(() =>
    admin.from("print_orders").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }),
  );
  if (error) {
    if (error.code === "42P01") return { ready: false as const };
    throw new Error(error.message);
  }
  // Only orders placed in the chosen period (tabs, counts and money follow it).
  const range = printPeriodRange(filters);
  const all = range ? data.filter((o) => { const t = Date.parse(o.created_at); return t >= range[0] && t < range[1]; }) : data;
  const counts = Object.fromEntries(PRINT_TABS.map((tab) => [tab, 0])) as Record<PrintTab, number>;
  for (const o of all) {
    counts.all++;
    if (TODO.includes(o.status)) counts.todo++;
    if (o.status === "returned") counts.cancelled++;
    // "Not paid yet" = online payment not finished: left open or failed.
    else if (o.status === "failed") counts.pending_payment++;
    else if ((PRINT_TABS as readonly string[]).includes(o.status)) counts[o.status as PrintTab]++;
  }
  const money = {
    // Money in = paid online + delivered COD (cash collected by the courier).
    collected: all.filter((o) => (o.payment_mode === "online" && o.paid_at && o.status !== "cancelled" && o.status !== "returned") || (o.payment_mode === "cod" && o.status === "delivered")).reduce((s, o) => s + o.amount, 0),
    codOpen: all.filter((o) => o.payment_mode === "cod" && ["cod_pending", "confirmed", "shipped"].includes(o.status)).reduce((s, o) => s + o.amount, 0),
  };
  const q = filters.q.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  const rows = all
    .filter((o) => (filters.tab === "all" ? true : filters.tab === "todo" ? TODO.includes(o.status) : filters.tab === "cancelled" ? o.status === "cancelled" || o.status === "returned" : filters.tab === "pending_payment" ? o.status === "pending_payment" || o.status === "failed" : o.status === filters.tab))
    .filter((o) => !q || o.order_no.toLowerCase().includes(q.replace(/^#/, "")) || (digits.length >= 3 && o.phone.includes(digits)) || o.name.toLowerCase().includes(q) || o.pincode.includes(q));
  return { ready: true as const, rows, counts, money, total: all.length };
}

/** Admin: move an order along (with courier / tracking when shipping). */
export async function updatePrintOrder(id: string, change: { status?: PrintStatus; courier?: string; tracking?: string; note?: string }) {
  const admin = await requireAdmin();
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { updated_at: now };
  if (change.status) {
    patch.status = change.status;
    const stamp: Partial<Record<PrintStatus, string>> = { confirmed: "confirmed_at", shipped: "shipped_at", delivered: "delivered_at", cancelled: "cancelled_at", returned: "cancelled_at" };
    if (stamp[change.status]) patch[stamp[change.status]!] = now;
  }
  if (change.courier !== undefined) patch.courier = change.courier.trim().slice(0, 60) || null;
  if (change.tracking !== undefined) patch.tracking_no = change.tracking.trim().slice(0, 80) || null;
  if (change.note !== undefined) patch.admin_note = change.note.trim().slice(0, 500) || null;
  const { error } = await getSupabaseAdmin().from("print_orders").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
  // WhatsApp "your book was dispatched" + courier / tracking (owner, 12 Dec), once per order.
  if (change.status === "shipped") return { whatsapp: await sendPrintMessage(id, "dispatch", { by: admin.email ?? "admin" }) };
  return { whatsapp: null };
}
