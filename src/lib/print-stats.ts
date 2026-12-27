import "server-only";
import type { getSupabaseAdmin } from "./supabase/server";
import { fetchAll } from "./supabase/fetch-all";

/**
 * Printed-book numbers for the Overview and Analytics (owner, 12 Dec).
 * Three kinds of money are kept apart, because COD cash only arrives when
 * the courier delivers the book:
 *   - prepaid      online orders that were paid (money received)
 *   - COD orders   placed, value expected (waiting / confirmed / shipped)
 *   - COD collected  COD orders marked Delivered (money received)
 * Cancelled / returned orders count nowhere except their own number.
 */
export interface PrintRow {
  id: string;
  product_id: number | null;
  payment_mode: "online" | "cod";
  amount: number;
  status: string;
  created_at: string;
  paid_at: string | null;
  delivered_at: string | null;
  /** Buyer + how the visit arrived (Analytics: buyers, campaigns, funnel). */
  phone?: string | null;
  visit_id?: string | null;
  utm_source?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  from_ad?: boolean | null;
  referrer_host?: string | null;
}

export interface PrintStats {
  prepaid: { count: number; amount: number };
  /** Online orders started (Razorpay opened) and how many never got paid. */
  online: { started: number; unpaid: number };
  cod: {
    /** COD orders placed (not cancelled / returned) and their value. */
    count: number;
    amount: number;
    waiting: number;
    confirmed: number;
    shipped: number;
    delivered: number;
    /** ₹ of COD orders placed in the period and not delivered yet (still to collect). */
    open: number;
    /** Cash collected: COD orders delivered (by the day they were delivered). */
    collectedCount: number;
    collected: number;
  };
  cancelled: number;
  /** prepaid + COD collected. */
  received: number;
}

export const PRINT_COLUMNS =
  "id, product_id, payment_mode, amount, status, created_at, paid_at, delivered_at, phone, visit_id, utm_source, utm_campaign, utm_content, from_ad, referrer_host";

export function readPrintRows(admin: ReturnType<typeof getSupabaseAdmin>, sinceIso: string) {
  return fetchAll<PrintRow>(() =>
    admin
      .from("print_orders")
      .select(PRINT_COLUMNS)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  );
}

const DEAD = new Set(["cancelled", "returned"]);
const isPrepaid = (r: PrintRow) => r.payment_mode === "online" && !!r.paid_at && !DEAD.has(r.status);
const isCod = (r: PrintRow) => r.payment_mode === "cod" && !DEAD.has(r.status);

/** A real order: COD placed or online paid (not cancelled / returned, not an unfinished online payment). */
export const isPlaced = (r: PrintRow) => isPrepaid(r) || isCod(r);

/** Orders with their money split in two: already received, and COD cash still to come on delivery. */
export interface PrintSales {
  prepaid: number;
  cod: number;
  received: number;
  due: number;
}
export function printSales(rows: PrintRow[]): PrintSales {
  const t: PrintSales = { prepaid: 0, cod: 0, received: 0, due: 0 };
  for (const r of rows) {
    const amount = Number(r.amount || 0);
    if (isPrepaid(r)) {
      t.prepaid++;
      t.received += amount;
    } else if (isCod(r)) {
      t.cod++;
      if (r.status === "delivered") t.received += amount;
      else t.due += amount;
    }
  }
  return t;
}

/**
 * Orders placed in [from, to) by created_at; COD cash collected in [from, to)
 * by delivered_at (cash comes in on delivery day, not on order day).
 */
export function printStats(rows: PrintRow[], from: number, to: number): PrintStats {
  const inside = (iso: string | null) => {
    if (!iso) return false;
    const t = Date.parse(iso);
    return t >= from && t < to;
  };
  const placed = rows.filter((r) => inside(r.created_at));
  const online = placed.filter((r) => r.payment_mode === "online");
  const prepaid = online.filter(isPrepaid);
  const cod = placed.filter((r) => r.payment_mode === "cod" && !DEAD.has(r.status));
  const collected = rows.filter((r) => r.payment_mode === "cod" && r.status === "delivered" && inside(r.delivered_at ?? r.created_at));
  const sum = (list: PrintRow[]) => list.reduce((s, r) => s + Number(r.amount || 0), 0);
  const prepaidAmount = sum(prepaid);
  const collectedAmount = sum(collected);
  return {
    prepaid: { count: prepaid.length, amount: prepaidAmount },
    online: { started: online.length, unpaid: online.filter((r) => !r.paid_at).length },
    cod: {
      count: cod.length,
      amount: sum(cod),
      waiting: cod.filter((r) => r.status === "cod_pending").length,
      confirmed: cod.filter((r) => r.status === "confirmed").length,
      shipped: cod.filter((r) => r.status === "shipped").length,
      delivered: cod.filter((r) => r.status === "delivered").length,
      open: sum(cod.filter((r) => r.status !== "delivered")),
      collectedCount: collected.length,
      collected: collectedAmount,
    },
    cancelled: placed.filter((r) => DEAD.has(r.status)).length,
    received: prepaidAmount + collectedAmount,
  };
}

/** Per book, for Analytics: prepaid and COD side by side. */
export function printBooks(rows: PrintRow[], from: number, to: number) {
  const byBook = new Map<number, PrintRow[]>();
  for (const r of rows) {
    if (r.product_id === null) continue;
    const t = Date.parse(r.created_at);
    if (t < from || t >= to) continue;
    byBook.set(r.product_id, [...(byBook.get(r.product_id) ?? []), r]);
  }
  return [...byBook.entries()]
    .map(([productId, list]) => ({ productId, ...printStats(list, from, to) }))
    .sort((a, b) => b.prepaid.amount + b.cod.amount - (a.prepaid.amount + a.cod.amount));
}

/** Last N IST days: printed prepaid ₹, COD ₹ placed, COD ₹ collected — per day. */
export function printDaily(rows: PrintRow[], dates: string[], istDate: (ms: number) => string) {
  const index = new Map(dates.map((d, i) => [d, i]));
  const out = dates.map(() => ({ prepaid: 0, prepaidCount: 0, cod: 0, codCount: 0, collected: 0 }));
  for (const r of rows) {
    if (isPrepaid(r)) {
      const i = index.get(istDate(Date.parse(r.paid_at!)));
      if (i !== undefined) {
        out[i].prepaid += Number(r.amount || 0);
        out[i].prepaidCount += 1;
      }
    }
    if (r.payment_mode === "cod" && !DEAD.has(r.status)) {
      const i = index.get(istDate(Date.parse(r.created_at)));
      if (i !== undefined) {
        out[i].cod += Number(r.amount || 0);
        out[i].codCount += 1;
      }
      if (r.status === "delivered") {
        const j = index.get(istDate(Date.parse(r.delivered_at ?? r.created_at)));
        if (j !== undefined) out[j].collected += Number(r.amount || 0);
      }
    }
  }
  return out;
}
