import Link from "@/components/admin/AdminLink";
import { ArrowRight, BadgeCheck, CheckCircle2, CreditCard, Download, Inbox, MessageCircleOff, Package, Settings, ShoppingBag } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import { FreshnessBadge, PendingHint, RefreshButton } from "@/components/admin/OrdersClientBits";
import { Trend } from "@/components/admin/OrdersView";
import type { AdminProduct } from "@/lib/admin";
import { coverThumbSrc } from "@/lib/covers";
import type { OverviewPeriod, SalesOverview } from "@/lib/sales";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);
const dayLabel = (date: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", ...opts });

const PERIODS: Array<[OverviewPeriod, string]> = [
  ["today", "Today"],
  ["yesterday", "Yesterday"],
  ["week", "7 days"],
  ["month", "30 days"],
  ["all", "All time"],
];
const COMPARED: Record<OverviewPeriod, string | null> = {
  today: "vs yesterday at this time",
  yesterday: "vs the day before",
  week: "vs the 7 days before",
  month: "vs the 30 days before",
  all: null,
};

/**
 * The admin "Store overview" (simplified 12 Dec, owner: "clear and easy to look at").
 * One period at a time: the money received, e-book and printed orders, what needs
 * attention, one simple chart and the best sellers.
 */
export default function SalesOverviewView({ sales, products, setupWaiting, salesStart, period }: {
  sales: SalesOverview;
  products: AdminProduct[];
  setupWaiting: string[];
  salesStart: string;
  period: OverviewPeriod;
}) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const title = (id: number | null) => {
    const p = id === null ? undefined : byId.get(id);
    return p ? p.title_mr || p.title || p.title_hi || p.title_en || `#${p.id}` : id === null ? "—" : `#${id}`;
  };
  const since = new Date(salesStart).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
  const d = sales.periods[period];
  const periodName = PERIODS.find(([p]) => p === period)![1];
  const yesterday = sales.daily[sales.daily.length - 2]?.date ?? "";
  const ordersHref =
    period === "all" ? "/dashboard/orders" : period === "yesterday" ? `/dashboard/orders?period=custom&from=${yesterday}&to=${yesterday}` : `/dashboard/orders?period=${period}`;
  const printHref = `/dashboard/print-orders?tab=all${period === "all" ? "" : `&period=${period}`}`;

  return (
    <AdminShell active="overview" title="Store overview" action={<RefreshButton />}>
      <p className="-mt-4 mb-4 flex flex-wrap items-center gap-2 text-xs text-brand-500">
        <span>Live payments since {since}</span>
        <FreshnessBadge readAt={sales.readAt} />
      </p>

      {/* Period */}
      <nav aria-label="Period" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto rounded-xl bg-brand-50/70 p-1">
        {PERIODS.map(([value, label]) => (
          <Link
            key={value}
            href={value === "today" ? "/dashboard" : `/dashboard?p=${value}`}
            scroll={false}
            aria-current={period === value ? "page" : undefined}
            className={`relative flex-1 shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-center text-[13px] font-bold transition sm:px-3 sm:text-sm ${period === value ? "bg-white text-brand-900 shadow-sm" : "text-brand-500 hover:text-brand-800"}`}
          >
            {label}
            <PendingHint />
          </Link>
        ))}
      </nav>

      {/* 1. Money received */}
      <MoneyCard sales={sales} period={period} periodName={periodName} printHref={printHref} />

      {/* 2. Orders: e-book and printed */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Link href={ordersHref} className="group rounded-2xl border border-brand-100 bg-white p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5">
          <p className="flex items-center justify-between text-sm font-bold text-brand-600">
            <span className="flex items-center gap-2"><ShoppingBag className="h-4 w-4" aria-hidden="true" /> E-book orders</span>
            <ArrowRight className="h-4 w-4 text-brand-300 group-hover:text-brand-600" aria-hidden="true" />
          </p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-brand-900">
            {d.pdf.paid} <span className="text-base font-bold text-brand-500">paid</span>
          </p>
          <p className="mt-1 text-sm text-brand-600">
            {pct(d.pdf.people.conversion)} of the {d.pdf.people.total} people who tried, paid
          </p>
          {COMPARED[period] && (
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <Trend value={d.pdf.revenueChange} /> <span className="text-brand-400">money {COMPARED[period]}</span>
            </p>
          )}
        </Link>

        {sales.printAvailable && (
          <Link href={printHref} className="group rounded-2xl border border-brand-100 bg-white p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5">
            <p className="flex items-center justify-between text-sm font-bold text-brand-600">
              <span className="flex items-center gap-2"><Package className="h-4 w-4" aria-hidden="true" /> Printed book orders</span>
              <ArrowRight className="h-4 w-4 text-brand-300 group-hover:text-brand-600" aria-hidden="true" />
            </p>
            <p className="mt-2 text-3xl font-extrabold tabular-nums text-brand-900">
              {d.print.prepaid.count + d.print.cod.count} <span className="text-base font-bold text-brand-500">orders</span>
            </p>
            <p className="mt-1 text-sm text-brand-600">
              {d.print.prepaid.count} paid online · {d.print.cod.count} cash on delivery
            </p>
            <p className="mt-2 text-xs text-brand-500">
              {d.print.cod.delivered} delivered · {d.print.cod.shipped} on the way · {d.print.cod.waiting + d.print.cod.confirmed} not shipped yet
            </p>
          </Link>
        )}
      </div>

      {/* 3. Needs attention (only what has something waiting) */}
      <Attention sales={sales} setupWaiting={setupWaiting} />

      {/* 4. Chart + best sellers */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <DailyChart daily={sales.daily} />
        <TopBooks books={d.topBooks} byId={byId} title={title} periodName={periodName} />
      </div>
    </AdminShell>
  );
}

/** One big number: everything actually received in the period, split into three plain parts. */
function MoneyCard({ sales, period, periodName, printHref }: { sales: SalesOverview; period: OverviewPeriod; periodName: string; printHref: string }) {
  const d = sales.periods[period];
  const total = d.pdf.revenue + (sales.printAvailable ? d.print.received : 0);
  const parts = [
    { label: "E-book (PDF)", value: d.pdf.revenue, sub: count(d.pdf.paid, "order", "orders") },
    ...(sales.printAvailable
      ? [
          { label: "Printed, paid online", value: d.print.prepaid.amount, sub: count(d.print.prepaid.count, "order", "orders") },
          { label: "Printed, cash collected", value: d.print.cod.collected, sub: `${d.print.cod.collectedCount} delivered` },
        ]
      : []),
  ];
  return (
    <section className="mt-4 rounded-2xl border border-brand-100 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
      <p className="text-sm font-bold text-brand-600">Money received · {periodName}</p>
      <p className="mt-1 text-4xl font-black tabular-nums text-green-700 sm:text-5xl">{inr(total)}</p>
      <dl className={`mt-4 grid gap-3 border-t border-brand-50 pt-4 ${parts.length === 3 ? "sm:grid-cols-3" : ""}`}>
        {parts.map((p) => (
          <div key={p.label} className="flex items-baseline justify-between gap-3 sm:block">
            <dt className="text-xs font-semibold text-brand-500">{p.label}</dt>
            <dd className="text-right sm:mt-0.5 sm:text-left">
              <span className="text-lg font-extrabold tabular-nums text-brand-900">{inr(p.value)}</span>
              <span className="ml-1.5 text-xs text-brand-400">{p.sub}</span>
            </dd>
          </div>
        ))}
      </dl>
      {sales.printAvailable && d.print.cod.open > 0 && (
        <Link href={printHref} className="mt-4 block rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 hover:bg-amber-100">
          Not counted yet: <b>{inr(d.print.cod.open)}</b> from {d.print.cod.count - d.print.cod.delivered} cash-on-delivery orders — comes in when the books are delivered.
        </Link>
      )}
    </section>
  );
}

function Attention({ sales, setupWaiting }: { sales: SalesOverview; setupWaiting: string[] }) {
  const items = [
    { href: "/dashboard/print-orders?tab=cod_pending", icon: Package, value: sales.codToConfirm, text: "COD orders to confirm with the buyer" },
    { href: "/dashboard/orders?status=notdownloaded", icon: Download, value: sales.paidNotDownloaded.length, text: "Paid, PDF not downloaded — resend on WhatsApp" },
    { href: "/dashboard/orders?status=paid", icon: MessageCircleOff, value: sales.whatsappMissing.length, text: "Paid, WhatsApp PDF not sent" },
    { href: "/dashboard/orders?period=today&status=failed", icon: CreditCard, value: sales.failedToday.length, text: "Failed payments today (have their number)" },
    { href: "/dashboard/messages", icon: Inbox, value: sales.newMessages, text: "New messages" },
    { href: "/dashboard/setup", icon: Settings, value: setupWaiting.length, text: `Setup waiting: ${setupWaiting.join(", ")}` },
  ].filter((i) => i.value > 0);

  if (items.length === 0) {
    return (
      <p className="mt-4 flex items-center gap-2 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm font-semibold text-green-800">
        <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" /> All good — nothing waiting.
      </p>
    );
  }
  return (
    <section className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 sm:p-5">
      <h2 className="text-base font-extrabold text-amber-900">Needs attention</h2>
      <ul className="mt-2 divide-y divide-amber-100">
        {items.map((i) => (
          <li key={i.text}>
            <Link href={i.href} className="flex items-center gap-3 py-2.5 text-sm text-amber-900 hover:text-amber-950">
              <i.icon className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span className="min-w-0 flex-1">{i.text}</span>
              <b className="shrink-0 rounded-full bg-white px-2.5 py-0.5 tabular-nums ring-1 ring-amber-200">{i.value}</b>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Money received per day, last 14 days: one plain bar per day (today in gold). */
function DailyChart({ daily }: { daily: SalesOverview["daily"] }) {
  const days = daily.map((d) => ({ ...d, total: d.revenue + d.prepaid + d.collected }));
  const max = Math.max(...days.map((d) => d.total), 0);
  const total = days.reduce((s, d) => s + d.total, 0);
  const last = days.length - 1;
  return (
    <section className="min-w-0 rounded-2xl border border-brand-100 bg-white p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-extrabold text-brand-900">Money received per day</h2>
        <p className="text-xs text-brand-500">last 14 days · <b className="text-brand-800">{inr(total)}</b></p>
      </div>
      {max === 0 ? (
        <p className="mt-6 text-sm text-brand-500">Nothing received in the last 14 days.</p>
      ) : (
        <>
          <ol className="mt-5 flex h-36 items-end gap-1 border-b border-brand-200 sm:h-44" aria-label="Money received per day">
            {days.map((d, i) => (
              <li key={d.date} className="group relative flex h-full min-w-0 flex-1 items-end justify-center" tabIndex={0}>
                <span
                  className={`block w-full max-w-8 rounded-t-md ${i === last ? "bg-brand-gold" : "bg-brand-teal/75 group-hover:bg-brand-teal group-focus:bg-brand-teal"}`}
                  style={{ height: `${Math.max((d.total / max) * 100, d.total ? 3 : 0)}%` }}
                />
                <span className={`pointer-events-none absolute bottom-full z-20 mb-1 hidden whitespace-nowrap rounded-lg bg-brand-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg group-hover:block group-focus:block ${i < 3 ? "left-0" : i > last - 3 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
                  <b>{dayLabel(d.date, { weekday: "short", day: "numeric", month: "short" })}: {inr(d.total)}</b>
                  <br />
                  E-book {inr(d.revenue)} · printed {inr(d.prepaid + d.collected)}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-1.5 flex gap-1 text-[10px] text-brand-400" aria-hidden="true">
            {days.map((d, i) => (
              <span key={d.date} className="min-w-0 flex-1 text-center">
                {i === last ? "Today" : i % 2 === last % 2 ? dayLabel(d.date, { day: "numeric" }) : ""}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-brand-400">Tap a bar for the day. Cash on delivery counts on the day it’s delivered.</p>
        </>
      )}
    </section>
  );
}

function TopBooks({ books, byId, title, periodName }: { books: SalesOverview["periods"]["today"]["topBooks"]; byId: Map<number, AdminProduct>; title: (id: number | null) => string; periodName: string }) {
  return (
    <section className="min-w-0 rounded-2xl border border-brand-100 bg-white p-5 shadow-[var(--shadow-card)]">
      <h2 className="flex items-center gap-2 text-base font-extrabold text-brand-900">
        <BadgeCheck className="h-5 w-5 text-brand-500" aria-hidden="true" /> Best-selling e-books · {periodName}
      </h2>
      {books.length === 0 ? (
        <p className="mt-3 text-sm text-brand-500">No e-book sales in this period.</p>
      ) : (
        <ol className="mt-3 divide-y divide-brand-50">
          {books.map((b, i) => {
            const p = b.productId === null ? undefined : byId.get(b.productId);
            const cover = p?.cover_image_mr || p?.cover_image;
            return (
              <li key={String(b.productId)} className="flex items-center gap-3 py-2">
                <span className="w-4 shrink-0 text-center text-sm font-extrabold text-brand-300">{i + 1}</span>
                <span className="h-12 w-9 shrink-0 overflow-hidden rounded-md bg-brand-50 ring-1 ring-brand-100">
                  {cover && (
                    // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP thumbnail
                    <img src={coverThumbSrc(cover)} alt="" width={36} height={48} loading="lazy" className="h-full w-full object-cover" />
                  )}
                </span>
                <p className="font-deva line-clamp-2 min-w-0 flex-1 text-sm font-semibold leading-snug text-brand-900">{title(b.productId)}</p>
                <span className="shrink-0 text-right text-xs text-brand-500">
                  <b className="block text-sm text-brand-900">{b.paid} sold</b>
                  {inr(b.revenue)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
