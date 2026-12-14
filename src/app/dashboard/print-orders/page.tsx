import type { Metadata } from "next";
import Form from "next/form";
import Link from "@/components/admin/AdminLink";
import { Banknote, Copy, FileDown, MapPin, MessageCircle, Phone, Search, Smartphone } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import PrintOrderActions from "@/components/admin/PrintOrderActions";
import { PrintWhatsAppPanel, PrintWhatsAppStatus } from "@/components/admin/PrintMessageBits";
import { confirmTemplateOn, countConfirmDue, printMessagesOn } from "@/lib/print-messages";
import { getPrintOrdersView, parsePrintFilters, PRINT_TABS, type PrintPeriod, type PrintStatus, type PrintTab } from "@/lib/print-orders";
import { CustomRange, PendingHint } from "@/components/admin/OrdersClientBits";

export const metadata: Metadata = {
  title: "Admin — Printed books",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const TAB_LABEL: Record<PrintTab, string> = {
  todo: "To do",
  all: "All",
  pending_payment: "Not paid yet",
  cod_pending: "COD to confirm",
  paid: "Paid online",
  confirmed: "COD confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled / returned",
};

const STATUS: Record<PrintStatus, { label: string; className: string }> = {
  pending_payment: { label: "Not paid yet", className: "bg-gray-100 text-gray-600" },
  failed: { label: "Payment failed", className: "bg-danger-500/10 text-danger-600" },
  paid: { label: "Paid online · ship it", className: "bg-green-100 text-green-800" },
  cod_pending: { label: "COD · confirm with buyer", className: "bg-amber-100 text-amber-800" },
  confirmed: { label: "COD confirmed · ship it", className: "bg-blue-100 text-blue-800" },
  shipped: { label: "Shipped", className: "bg-indigo-100 text-indigo-800" },
  delivered: { label: "Delivered", className: "bg-green-600 text-white" },
  cancelled: { label: "Cancelled", className: "bg-gray-200 text-gray-600" },
  returned: { label: "Returned", className: "bg-gray-200 text-gray-600" },
};

const PERIOD_LABEL: Array<[PrintPeriod, string]> = [
  ["today", "Today"],
  ["yesterday", "Yesterday"],
  ["week", "7 days"],
  ["month", "30 days"],
  ["all", "All"],
  ["day", "Pick a day"],
  ["custom", "Custom"],
];

const dayName = (date: string) => new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric" });

const ist = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";

/** Printed-book orders (migration 018): address, online / COD, New → Shipped → Delivered. */
export default async function PrintOrdersPage({ searchParams }: PageProps<"/dashboard/print-orders">) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k]) ?? "";
  const filters = parsePrintFilters(one);
  const { tab, q, period } = filters;
  const msgOn = { confirm: printMessagesOn("confirm"), dispatch: printMessagesOn("dispatch") };
  const [view, confirmDue] = await Promise.all([getPrintOrdersView(filters), msgOn.confirm ? countConfirmDue() : Promise.resolve(0)]);

  if (!view.ready) {
    return (
      <AdminShell active="print" title="Printed books">
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          The printed-orders table isn’t in the database yet. Run <code className="font-mono">supabase/migrations/018_print_orders.sql</code> in the Supabase SQL editor.
        </p>
      </AdminShell>
    );
  }

  // Links keep the other choices: a tab keeps the period, a period keeps the tab and search.
  const params = (next: { tab?: string; q?: string; period?: PrintPeriod }) => {
    const p = new URLSearchParams();
    const t = next.tab ?? tab;
    if (t !== "todo") p.set("tab", t);
    const query = next.q ?? q;
    if (query) p.set("q", query);
    const per = next.period ?? period;
    if (per !== "all") p.set("period", per);
    if (per === "day" && filters.day && !next.period) p.set("day", filters.day);
    if (per === "custom" && !next.period) {
      if (filters.from) p.set("from", filters.from);
      if (filters.to) p.set("to", filters.to);
    }
    return p;
  };
  const href = (next: { tab?: string; q?: string; period?: PrintPeriod }) => {
    const s = params(next).toString();
    return `/dashboard/print-orders${s ? `?${s}` : ""}`;
  };
  const exportParams = params({});
  exportParams.set("tab", tab);
  const exportHref = `/dashboard/print-orders/export?${exportParams.toString()}`;
  const periodName =
    period === "day" ? (filters.day ? dayName(filters.day) : "Pick a day")
    : period === "custom" ? ([filters.from, filters.to].filter(Boolean).map(dayName).join(" – ") || "Custom")
    : PERIOD_LABEL.find(([p]) => p === period)![1];
  const keep = Object.fromEntries(Object.entries({ tab: tab === "todo" ? "" : tab, q }).filter(([, v]) => v));

  return (
    <AdminShell
      active="print"
      title="Printed books"
      description="Printed-copy orders (₹399 online with free delivery, ₹449 Cash on Delivery). Confirm COD orders with the buyer before shipping."
      action={
        <a href={exportHref} className="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm font-bold text-brand-700 hover:bg-brand-50">
          <FileDown className="h-4 w-4" aria-hidden="true" /> Address list (CSV)
        </a>
      }
    >
      {/* Period (owner, 12 Dec): by the day the order was placed */}
      <nav aria-label="Period" className="no-scrollbar -mx-1 mb-2 flex gap-1 overflow-x-auto rounded-xl bg-brand-50/70 p-1">
        {PERIOD_LABEL.map(([value, label]) => (
          <Link
            key={value}
            href={href({ period: value })}
            scroll={false}
            aria-current={period === value ? "page" : undefined}
            className={`relative shrink-0 rounded-lg px-3 py-2 text-xs font-bold transition sm:px-3.5 sm:text-sm ${period === value ? "bg-white text-brand-900 shadow-sm" : "text-brand-500 hover:text-brand-800"}`}
          >
            {label}
            <PendingHint />
          </Link>
        ))}
      </nav>
      {period === "day" && (
        <Form action="/dashboard/print-orders" scroll={false} className="mb-3 flex flex-wrap items-end gap-2 rounded-xl border border-brand-100 bg-brand-50/50 p-3">
          <input type="hidden" name="period" value="day" />
          {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <label className="flex min-w-[160px] flex-1 flex-col text-xs font-semibold text-brand-600">
            Day
            <input type="date" name="day" defaultValue={filters.day} className="mt-1 h-10 rounded-lg border border-brand-200 bg-white px-2 text-sm text-brand-900" />
          </label>
          <button type="submit" className="h-10 rounded-lg bg-brand-teal px-4 text-sm font-bold text-white">Show</button>
        </Form>
      )}
      {period === "custom" && (
        <div className="mb-3">
          <CustomRange action="/dashboard/print-orders" key={`${filters.from}|${filters.to}`} from={filters.from} to={filters.to} hidden={keep} />
        </div>
      )}
      <p className="mb-3 text-xs text-brand-500">
        Orders placed: <b className="text-brand-700">{periodName}</b>
        {(period === "day" && !filters.day) || (period === "custom" && !filters.from && !filters.to) ? " — pick the date(s) above (showing all until then)" : ""}
      </p>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="To do (ship / confirm)" value={view.counts.todo} tone="text-amber-700" />
        <Stat label={period === "all" ? "All orders" : "Orders in period"} value={view.total} />
        <Stat label="Money received" value={`₹${view.money.collected.toLocaleString("en-IN")}`} tone="text-green-700" hint="Paid online + delivered COD" />
        <Stat label="COD still to collect" value={`₹${view.money.codOpen.toLocaleString("en-IN")}`} tone="text-blue-700" />
      </div>

      <PrintWhatsAppPanel on={msgOn} due={confirmDue} />

      <div className="mb-3 flex gap-1 overflow-x-auto rounded-xl bg-brand-50 p-1">
        {PRINT_TABS.map((t) => (
          <Link key={t} href={href({ tab: t })} scroll={false} className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold sm:text-sm ${tab === t ? "bg-white text-brand-900 shadow-sm" : "text-brand-500"}`}>
            {TAB_LABEL[t]} <span className="text-brand-400">({view.counts[t]})</span>
          </Link>
        ))}
      </div>

      <Form action="/dashboard/print-orders" scroll={false} className="mb-4 flex gap-2">
        {tab !== "todo" && <input type="hidden" name="tab" value={tab} />}
        {period !== "all" && <input type="hidden" name="period" value={period} />}
        {period === "day" && filters.day && <input type="hidden" name="day" value={filters.day} />}
        {period === "custom" && filters.from && <input type="hidden" name="from" value={filters.from} />}
        {period === "custom" && filters.to && <input type="hidden" name="to" value={filters.to} />}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-400" aria-hidden="true" />
          <input name="q" defaultValue={q} placeholder="Search order no. P-…, phone, name, PIN code" className="h-11 w-full rounded-xl border border-brand-200 bg-white pl-9 pr-3 text-sm" />
        </div>
        <button type="submit" className="rounded-xl bg-brand-teal px-4 text-sm font-bold text-white">Search</button>
      </Form>

      {view.rows.length === 0 ? (
        <p className="rounded-2xl border border-brand-100 bg-white p-6 text-center text-sm text-brand-500">No printed orders here yet.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {view.rows.map((o) => {
            const s = STATUS[o.status];
            const address = `${o.name}, ${o.house}, ${o.area}${o.landmark ? `, ${o.landmark}` : ""}, ${o.city}, ${o.district}, ${o.state} – ${o.pincode}. Mobile ${o.phone}`;
            return (
              <article key={o.id} className="flex flex-col gap-3 rounded-2xl border border-brand-100 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-brand-900">{o.order_no}</p>
                    <p className="text-[11px] text-brand-500">{ist(o.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${o.payment_mode === "cod" ? "bg-amber-50 text-amber-800" : "bg-green-50 text-green-800"}`}>
                      {o.payment_mode === "cod" ? <Banknote className="h-3 w-3" aria-hidden="true" /> : <Smartphone className="h-3 w-3" aria-hidden="true" />}
                      {o.payment_mode === "cod" ? "COD" : "Online"} · ₹{o.amount}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${s.className}`}>{s.label}</span>
                  </div>
                </div>
                <p className="font-deva text-sm font-bold leading-snug text-brand-900">{o.product_title}</p>
                <div className="rounded-xl bg-brand-50/60 p-3 text-sm">
                  <p className="font-deva font-bold text-brand-900">{o.name}</p>
                  <p className="font-deva mt-1 flex gap-1.5 leading-relaxed text-brand-700">
                    <MapPin className="mt-1 h-3.5 w-3.5 shrink-0 text-brand-400" aria-hidden="true" />
                    <span>
                      {o.house}, {o.area}{o.landmark ? `, ${o.landmark}` : ""}<br />
                      {o.city}, {o.district}, {o.state} – <strong>{o.pincode}</strong>
                    </span>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
                    <a href={`tel:+91${o.phone}`} className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-brand-700 ring-1 ring-brand-100"><Phone className="h-3 w-3" aria-hidden="true" /> {o.phone}</a>
                    <a href={`https://wa.me/91${o.phone}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-green-700 ring-1 ring-brand-100"><MessageCircle className="h-3 w-3" aria-hidden="true" /> WhatsApp</a>
                    <CopyAddress text={address} />
                  </div>
                </div>
                {(o.courier || o.tracking_no) && (
                  <p className="text-xs text-brand-600">🚚 {o.courier ?? "Courier"}{o.tracking_no ? ` · ${o.tracking_no}` : ""}{o.shipped_at ? ` · shipped ${ist(o.shipped_at)}` : ""}</p>
                )}
                <PrintWhatsAppStatus id={o.id} status={o.status} confirmAt={o.confirm_msg_at ?? null} dispatchAt={o.dispatch_msg_at ?? null} on={{ confirm: confirmTemplateOn(o.product_id), dispatch: msgOn.dispatch }} />
                <PrintOrderActions id={o.id} status={o.status} courier={o.courier} tracking={o.tracking_no} />
              </article>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}

function Stat({ label, value, tone = "text-brand-900", hint }: { label: string; value: string | number; tone?: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-brand-100 bg-white p-3 shadow-sm">
      <p className="text-[11px] font-bold uppercase tracking-wide text-brand-500">{label}</p>
      <p className={`mt-1 text-xl font-extrabold ${tone}`}>{value}</p>
      {hint && <p className="text-[10px] text-brand-400">{hint}</p>}
    </div>
  );
}

/** Copy the full address (for the courier slip) — plain link-styled details element, no JS needed. */
function CopyAddress({ text }: { text: string }) {
  return (
    <details className="relative">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg bg-white px-2 py-1 text-brand-700 ring-1 ring-brand-100">
        <Copy className="h-3 w-3" aria-hidden="true" /> Address text
      </summary>
      <textarea readOnly defaultValue={text} rows={4} className="font-deva mt-2 w-72 max-w-[80vw] rounded-lg border border-brand-200 p-2 text-xs" />
    </details>
  );
}
