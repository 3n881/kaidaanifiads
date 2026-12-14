import "server-only";
import { getSupabaseAdmin } from "./supabase/server";
import { sendTemplateMessage } from "./interakt";
import { logWhatsApp } from "./whatsapp-log";
import { ONLINE_PRINT_BOOK_IDS, printOnlineAllowed } from "./print-copy";

// ---------------------------------------------------------------------------
// WhatsApp messages to printed-book buyers (owner, 12 Dec 2026; migration 022).
// Two Interakt UTILITY templates:
//   confirm  ({{1}} name, {{2}} book, {{3}} order no, {{4}} payment, {{5}} address)
//            — sent when an online order is paid, or right away for a COD order;
//   dispatch ({{1}} name, {{2}} book, {{3}} order no, {{4}} courier, {{5}} tracking,
//            {{6}} payment line) — sent when the team presses "Save shipped".
// Each goes once per order (confirm_msg_at / dispatch_msg_at); an admin can send
// again from Dashboard → Printed. Template names: see TEMPLATE below.
// Language: INTERAKT_PRINT_TEMPLATE_LANGUAGE (default mr); a Hindi copy can be
// added later with INTERAKT_PRINT_TEMPLATE_LANGUAGE_HI=hi (same template names).
// ---------------------------------------------------------------------------

export type PrintMessageKind = "confirm" | "dispatch";

// Approved in Interakt on 13 Dec (Utility, Marathi), so they are the defaults.
// Setting INTERAKT_PRINT_CONFIRM_TEMPLATE / _DISPATCH_TEMPLATE in /opt/kaf/app.env
// overrides a name; setting it EMPTY switches that message off.
const TEMPLATE: Record<PrintMessageKind, string> = {
  confirm: (process.env.INTERAKT_PRINT_CONFIRM_TEMPLATE ?? "print_order_confirm").trim(),
  dispatch: (process.env.INTERAKT_PRINT_DISPATCH_TEMPLATE ?? "print_order_dispatched").trim(),
};
// Owner, 14 Dec: the full confirmation ("delivery in 5–7 days") only for the books
// whose printed copy can be paid online (ONLINE_PRINT_BOOK_IDS: #16 RTI, #32
// Grampanchayat). Every other printed book (COD only) gets "order received — our
// team will contact you to confirm it" instead: template print_order_received
// ({{1}} name, {{2}} book, {{3}} order no, {{4}} payment). Off (empty) until it is
// approved in Interakt; then set INTERAKT_PRINT_RECEIVED_TEMPLATE or make it the default.
const RECEIVED_TEMPLATE = (process.env.INTERAKT_PRINT_RECEIVED_TEMPLATE ?? "").trim();

/** The "order confirmation" template for this book ("" = nothing is sent for it). */
export function confirmTemplateFor(productId: number | null): string {
  return productId !== null && printOnlineAllowed(productId) ? TEMPLATE.confirm : RECEIVED_TEMPLATE;
}
export const confirmTemplateOn = (productId: number | null) => Boolean(confirmTemplateFor(productId));

const LANGUAGE_MR = process.env.INTERAKT_PRINT_TEMPLATE_LANGUAGE || "mr";
const LANGUAGE_HI = process.env.INTERAKT_PRINT_TEMPLATE_LANGUAGE_HI || "";

export const printMessagesOn = (kind: PrintMessageKind) => Boolean(TEMPLATE[kind]);

const COLUMN: Record<PrintMessageKind, "confirm_msg_at" | "dispatch_msg_at"> = { confirm: "confirm_msg_at", dispatch: "dispatch_msg_at" };
const LOG_KIND = { confirm: "print_confirm", dispatch: "print_dispatch" } as const;

type Row = {
  id: string;
  order_no: string;
  product_id: number | null;
  product_title: string;
  locale: string;
  payment_mode: "online" | "cod";
  amount: number;
  status: string;
  name: string;
  phone: string;
  house: string;
  area: string;
  city: string;
  district: string;
  pincode: string;
  courier: string | null;
  tracking_no: string | null;
};

/** WhatsApp refuses new lines, tabs and 4+ spaces inside a template value. */
const clean = (v: string, max = 200) => {
  const s = String(v ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, max);
  return s || "—";
};

/** Payment wording in the template's language (Marathi unless a Hindi copy is approved). */
function texts(hindi: boolean, r: Row) {
  const rs = `₹${r.amount}`;
  if (hindi) {
    return {
      payment: r.payment_mode === "online" ? `${rs} ऑनलाइन भुगतान हो गया` : `${rs} — किताब हाथ में आने पर नकद दें (COD)`,
      payLine: r.payment_mode === "online" ? "भुगतान पहले ही हो चुका है" : `किताब हाथ में आने पर कूरियर वाले को ${rs} नकद दें`,
    };
  }
  return {
    payment: r.payment_mode === "online" ? `${rs} ऑनलाइन भरले` : `${rs} — पुस्तक हातात आल्यावर रोख द्या (COD)`,
    payLine: r.payment_mode === "online" ? "पेमेंट आधीच झाले आहे" : `पुस्तक हातात आल्यावर कुरिअरवाल्याला ${rs} रोख द्या`,
  };
}

export function printMessageValues(kind: PrintMessageKind, r: Row, hindi = false, received = false): string[] {
  const t = texts(hindi, r);
  if (kind === "confirm" && received) return [clean(r.name, 60), clean(r.product_title), r.order_no, t.payment];
  const address = [r.house, r.area, r.city, r.district].filter(Boolean).join(", ") + (r.pincode ? ` – ${r.pincode}` : "");
  if (kind === "confirm") return [clean(r.name, 60), clean(r.product_title), r.order_no, t.payment, clean(address, 160)];
  return [clean(r.name, 60), clean(r.product_title), r.order_no, clean(r.courier ?? "", 60), clean(r.tracking_no ?? "", 80), t.payLine];
}

/**
 * Sends one message for one printed order. `again` = an admin pressed Send again
 * (otherwise each message goes once per order). Never throws.
 */
export async function sendPrintMessage(orderId: string, kind: PrintMessageKind, opts: { again?: boolean; by?: string } = {}): Promise<"sent" | "failed" | "skipped" | "off"> {
  if (!printMessagesOn(kind) && !(kind === "confirm" && RECEIVED_TEMPLATE)) return "off";
  const admin = getSupabaseAdmin();
  const column = COLUMN[kind];
  try {
    // Which template: the confirmation depends on the book (see confirmTemplateFor).
    let template = TEMPLATE[kind];
    if (kind === "confirm") {
      const { data: peek } = await admin.from("print_orders").select("product_id").eq("id", orderId).maybeSingle();
      template = confirmTemplateFor((peek as { product_id: number | null } | null)?.product_id ?? null);
    }
    if (!template) return "off";
    // Claim the order first, so two calls (webhook + confirm page) never send twice.
    let claim = admin.from("print_orders").update({ [column]: new Date().toISOString() }).eq("id", orderId);
    if (!opts.again) claim = claim.is(column, null);
    const { data, error } = await claim
      .select("id, order_no, product_id, product_title, locale, payment_mode, amount, status, name, phone, house, area, city, district, pincode, courier, tracking_no")
      .maybeSingle();
    if (error) {
      console.error("[print-msg] claim failed", kind, error.message);
      return "failed";
    }
    if (!data) return "skipped";
    const row = data as Row;
    const hindi = row.locale === "hi" && Boolean(LANGUAGE_HI);
    const received = kind === "confirm" && template !== TEMPLATE.confirm;
    const ok = await sendTemplateMessage(row.phone, template, hindi ? LANGUAGE_HI : LANGUAGE_MR, printMessageValues(kind, row, hindi, received));
    // Not sent → free the order again so Send again / the bulk send can retry it.
    if (!ok) await admin.from("print_orders").update({ [column]: null }).eq("id", orderId);
    await logWhatsApp({ printOrderId: row.id, phone: row.phone, name: row.name, productId: row.product_id, kind: LOG_KIND[kind], template, ok, by: opts.by });
    return ok ? "sent" : "failed";
  } catch (error) {
    console.error("[print-msg] send failed", kind, error instanceof Error ? error.message : error);
    return "failed";
  }
}

/** Orders that should get the confirmation but haven't (existing orders, owner 12 Dec). */
// Online paid, or COD placed / confirmed with the buyer — and no confirmation yet.
const CONFIRM_DUE = "and(payment_mode.eq.online,status.eq.paid),and(payment_mode.eq.cod,status.in.(cod_pending,confirmed))";

/** Only books that have a confirmation template switched on. */
const dueQuery = <Q extends { in: (column: string, values: readonly number[]) => Q }>(q: Q): Q =>
  RECEIVED_TEMPLATE ? q : q.in("product_id", ONLINE_PRINT_BOOK_IDS);

export async function countConfirmDue(): Promise<number> {
  const { count, error } = await dueQuery(getSupabaseAdmin().from("print_orders").select("id", { count: "exact", head: true }).is("confirm_msg_at", null).or(CONFIRM_DUE));
  if (error) return 0;
  return count ?? 0;
}

/**
 * Sends the confirmation to every order still waiting for it (oldest first),
 * one message every ~0.4 s. Run in the background (after()); progress shows on
 * the Printed page as the "still to send" number going down.
 */
export async function sendConfirmToAllDue(by: string): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  const tried = new Set<string>();
  for (let round = 0; round < 20; round++) {
    const { data, error } = await dueQuery(getSupabaseAdmin().from("print_orders").select("id").is("confirm_msg_at", null).or(CONFIRM_DUE))
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) break;
    const ids = ((data ?? []) as Array<{ id: string }>).map((r) => r.id).filter((id) => !tried.has(id));
    if (!ids.length) break;
    for (const id of ids) {
      tried.add(id);
      const result = await sendPrintMessage(id, "confirm", { by });
      if (result === "sent") sent++;
      else if (result === "failed") failed++;
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  console.error("[print-msg] bulk confirm done", sent, "sent", failed, "failed");
  return { sent, failed };
}
