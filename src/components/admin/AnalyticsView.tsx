import Link from "@/components/admin/AdminLink";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  Filter,
  IndianRupee,
  Info,
  LayoutGrid,
  Megaphone,
  MessageCircle,
  Package,
  RotateCcw,
  ShoppingBasket,
  Target,
  Users,
} from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import { CustomRange, FreshnessBadge, PendingHint, RefreshButton } from "@/components/admin/OrdersClientBits";
import { KpiCard, Trend } from "@/components/admin/OrdersView";
import type { AdminProduct } from "@/lib/admin";
import CampaignSpendInput from "@/components/admin/CampaignSpendInput";
import { FUNNEL_STEPS, PRINT_FUNNEL_STEPS, type Analytics, type CampaignRow, type Counted } from "@/lib/analytics";
import type { PrintSales } from "@/lib/print-stats";
import { coverThumbSrc } from "@/lib/covers";
import type { OrderPeriod } from "@/lib/sales";

// Dashboard → Analytics. One section at a time (section menu at the top,
// ?view=…), so each answers one question; every card says what it shows and
// what to use it for. Phone first: lists are horizontal bars (labels never
// squeezed), day / hour charts are one colour with tap-or-hover numbers and a
// "Show as table" view. The chosen period carries across sections.

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const pct = (n: number | null) => (n === null ? "—" : `${(n * 100).toFixed(n * 100 >= 10 ? 0 : 1)}%`);
const dayLabel = (date: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", ...opts });
const hourLabel = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? "am" : "pm"}`;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LANGUAGE: Record<string, string> = { mr: "मराठी", hi: "हिंदी", en: "English" };

const PERIODS: Array<[OrderPeriod, string]> = [
  ["today", "Today"],
  ["week", "Week"],
  ["month", "Month"],
  ["2m", "2M"],
  ["3m", "3M"],
  ["all", "All"],
  ["custom", "Custom"],
];
const COMPARED: Partial<Record<OrderPeriod, string>> = {
  today: "vs yesterday, same time",
  week: "vs the 7 days before",
  month: "vs the 30 days before",
  "2m": "vs the 60 days before",
  "3m": "vs the 90 days before",
  custom: "vs the same length before",
};

export const ANALYTICS_SECTIONS = ["summary", "funnel", "ads", "lost", "books", "printed", "customers", "timing", "whatsapp"] as const;
export type AnalyticsSection = (typeof ANALYTICS_SECTIONS)[number];

const SECTIONS: Record<AnalyticsSection, { label: string; title: string; icon: React.ElementType; question: string }> = {
  summary: { label: "Summary", title: "Summary", icon: LayoutGrid, question: "How is the store doing, and where should I look first?" },
  funnel: { label: "Funnel", title: "Visitors & funnel", icon: Filter, question: "Of the people who visit, how many reach each step until paying — and where do they leave?" },
  ads: { label: "Ads", title: "Ads & campaigns", icon: Megaphone, question: "Which ads and campaigns bring visits and sales, and do they earn more than they cost?" },
  lost: { label: "Lost sales", title: "Lost sales & payments", icon: RotateCcw, question: "Who tried to buy but didn't pay, why payments failed, and who came back later?" },
  books: { label: "Books", title: "Books", icon: BookOpen, question: "Which books earn the most, and which ones people try to buy but don't finish?" },
  printed: { label: "Printed", title: "Printed books", icon: Package, question: "How many printed books are prepaid and how many are Cash on Delivery — and how much COD cash has actually come in?" },
  customers: { label: "Buyers", title: "Customers", icon: Users, question: "Who buys — new or returning — and who is likely to buy a second book?" },
  timing: { label: "Timing", title: "When people buy", icon: Clock, question: "At what hours and on which days do people buy? Good times to run ads." },
  whatsapp: { label: "WhatsApp", title: "WhatsApp", icon: MessageCircle, question: "Are book PDFs and payment reminders reaching buyers on WhatsApp?" },
};

export default function AnalyticsView({ data, products, period, from, to, view }: {
  data: Analytics;
  products: AdminProduct[];
  period: OrderPeriod;
  from: string;
  to: string;
  view: AnalyticsSection;
}) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const title = (id: number) => {
    const p = byId.get(id);
    return p ? p.title_mr || p.title || p.title_hi || p.title_en || `#${id}` : `#${id}`;
  };
  // Links keep the other choice: a section keeps the period, a period keeps the section.
  const href = (change: { period?: OrderPeriod; view?: AnalyticsSection }) => {
    const p = change.period ?? period;
    const v = change.view ?? view;
    const params = new URLSearchParams();
    if (v !== "summary") params.set("view", v);
    if (p !== "all") params.set("period", p);
    if (p === "custom" && !change.period) {
      if (from) params.set("from", from);
      if (to) params.set("to", to);
    }
    const qs = params.toString();
    return `/dashboard/analytics${qs ? `?${qs}` : ""}`;
  };
  const periodName =
    period === "custom" && (from || to)
      ? [from, to].filter(Boolean).map((d) => dayLabel(d, { day: "numeric", month: "short" })).join(" – ")
      : PERIODS.find(([p]) => p === period)?.[1] ?? "All";
  const section = SECTIONS[view];
  const next = ANALYTICS_SECTIONS[(ANALYTICS_SECTIONS.indexOf(view) + 1) % ANALYTICS_SECTIONS.length];

  return (
    <AdminShell active="analytics" title="Analytics" description="What sells, where sales are lost, and what brings buyers back. Pick a section below." action={<RefreshButton />}>
      {/* Section menu: 4 + 4 on phones (icon above the label), one row on wide screens */}
      <nav aria-label="Analytics sections" className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white p-1.5 ring-1 ring-brand-100 sm:grid-cols-5 lg:grid-cols-9">
        {ANALYTICS_SECTIONS.map((key) => {
          const s = SECTIONS[key];
          const active = key === view;
          return (
            <Link
              key={key}
              href={href({ view: key })}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-[11px] font-bold leading-tight transition sm:text-xs ${
                active ? "bg-brand-teal text-white shadow-sm" : "text-brand-600 hover:bg-brand-50"
              }`}
            >
              <s.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate">{s.label}</span>
              <PendingHint />
            </Link>
          );
        })}
      </nav>

      {/* Period (applies to every section) */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Period" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
          {PERIODS.map(([value, label]) => (
            <Link
              key={value}
              href={href({ period: value })}
              scroll={false}
              aria-current={period === value ? "page" : undefined}
              className={`relative shrink-0 rounded-lg px-3 py-1.5 text-sm font-bold transition ${period === value ? "bg-brand-100 text-brand-900" : "text-brand-500 hover:text-brand-800"}`}
            >
              {label}
              <PendingHint />
            </Link>
          ))}
        </nav>
        <p className="flex flex-wrap items-center gap-2 text-xs text-brand-500">
          <span>
            <b className="text-brand-700">{periodName}</b>
            {COMPARED[period] && <> · % {COMPARED[period]}</>}
          </span>
          <FreshnessBadge readAt={data.readAt} />
        </p>
      </div>
      {period === "custom" && <CustomRange action="/dashboard/analytics" from={from} to={to} hidden={view === "summary" ? {} : { view }} />}

      {/* What this section answers */}
      <header className="mt-6 border-l-4 border-brand-gold pl-3 sm:mt-8">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-brand-900 sm:text-2xl">
          <section.icon className="h-6 w-6 shrink-0 text-brand-500" aria-hidden="true" /> {section.title}
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-brand-600">{section.question}</p>
      </header>

      <div className="mt-4 space-y-5 sm:space-y-6">
        {view === "summary" && <SummarySection data={data} href={href} />}
        {view === "funnel" && <FunnelSection data={data} title={title} />}
        {view === "ads" && <AdsSection data={data} />}
        {view === "lost" && <LostSection data={data} />}
        {view === "books" && <BooksSection data={data} title={title} byId={byId} />}
        {view === "printed" && <PrintedSection data={data} title={title} />}
        {view === "customers" && <CustomersSection data={data} title={title} />}
        {view === "timing" && <TimingSection data={data} />}
        {view === "whatsapp" && <WhatsAppSection data={data} />}
      </div>

      {/* Next section */}
      <Link
        href={href({ view: next })}
        className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-white px-4 py-3 text-sm font-bold text-brand-800 shadow-[var(--shadow-card)] hover:bg-brand-50 sm:mt-8"
      >
        <span className="min-w-0">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-brand-400">Next section</span>
          {SECTIONS[next].title}
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" />
      </Link>

      <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-snug text-brand-400">
        <CalendarClock className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Live payments from 11 Oct 2026 only. “Tried” counts each buyer once per book. Numbers refresh every 30 s (or press Refresh).
      </p>
    </AdminShell>
  );
}

// ---------------------------------------------------------------- sections

/** "12 printed (3 paid online, 9 COD)". */
const printedText = (s: Pick<PrintSales, "prepaid" | "cod">) => `${s.prepaid + s.cod} printed (${s.prepaid} paid online, ${s.cod} COD)`;

type Href = (change: { period?: OrderPeriod; view?: AnalyticsSection }) => string;

function SummarySection({ data, href }: { data: Analytics; href: Href }) {
  const m = data.money;
  const t = data.traffic;
  const visits = t.funnel[0] ?? 0;
  const paidVisits = t.funnel[t.funnel.length - 1] ?? 0;
  const pr = data.print.stats;
  const printedOrders = pr.prepaid.count + pr.cod.count;
  const adPrint = data.ads.print.fromAds;
  const adPaid = data.ads.fromAds.paid + adPrint.prepaid + adPrint.cod;
  const allPaid = adPaid + data.ads.other.paid + data.ads.print.other.prepaid + data.ads.print.other.cod;
  const sold = (h: { paid: number; printed: number }) => h.paid + h.printed;
  const bestHour = [...data.hours].sort((a, b) => sold(b) - sold(a))[0];
  const tiles: Array<{ view: AnalyticsSection; value: string; text: string }> = [
    { view: "funnel", value: t.ready && visits ? pct((paidVisits + t.printOnlyVisits) / visits) : "—", text: t.ready && visits ? `of ${visits.toLocaleString("en-IN")} visits bought an e-book or ordered a printed one` : "visit tracking collecting data" },
    { view: "ads", value: allPaid ? pct(adPaid / allPaid) : "—", text: `of orders came from a Meta ad click (${inr(data.ads.fromAds.revenue + adPrint.received)} received)` },
    { view: "lost", value: inr(data.lost.stillLostValue), text: `still unpaid · ${data.lost.recovered} of ${data.lost.sales} lost sales came back` },
    { view: "books", value: String(data.books.filter((b) => b.paid > 0).length), text: data.books[0] ? `books sold · top earner ${inr(data.books[0].revenue)}` : "books sold" },
    { view: "printed", value: String(printedOrders), text: `printed orders · ${inr(pr.received)} received, ${inr(pr.cod.open)} COD to come` },
    { view: "customers", value: String(data.customers.buyers), text: `buyers · ${data.customers.repeatBuyers} bought again` },
    { view: "timing", value: bestHour && sold(bestHour) ? hourLabel(bestHour.hour) : "—", text: bestHour && sold(bestHour) ? `busiest hour (${sold(bestHour)} orders)` : "no sales yet" },
    { view: "whatsapp", value: String(data.whatsapp.sent), text: data.whatsapp.refused ? `messages sent · ${data.whatsapp.refused} refused` : "messages sent · none refused" },
  ];

  return (
    <>
      {data.insights.length > 0 && (
        <Card title="What the numbers say" icon={Info} about="Findings picked from all sections, most urgent first. Open the section below to see the detail behind each one.">
          <ul className="space-y-2">
            {data.insights.map((i) => {
              const Icon = i.tone === "good" ? CheckCircle2 : i.tone === "bad" ? AlertTriangle : Info;
              const tone = i.tone === "good" ? "border-green-200 bg-green-50 text-green-800" : i.tone === "bad" ? "border-red-200 bg-red-50 text-red-800" : "border-brand-100 bg-brand-50/60 text-brand-800";
              return (
                <li key={i.text} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm leading-snug ${tone}`}>
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0">{i.text}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard label="Money received" value={inr(data.total.received)} icon={IndianRupee} tone="green" foot={<span className="space-y-0.5"><span className="block"><Trend value={data.total.receivedChange} /></span><span className="block">{inr(m.revenue)} e-books + {inr(pr.received)} printed</span></span>} />
        <KpiCard label="E-book orders" value={String(m.paid)} icon={BadgeCheck} tone="blue" foot={<span className="space-y-0.5"><span className="block"><Trend value={m.paidChange} /></span><span className="block">{m.avgOrder === null ? "none paid" : `avg ${inr(m.avgOrder)}`}{m.refunds ? ` · ${m.refunds} refunded (−${inr(m.refundedAmount)})` : ""}</span></span>} />
        <KpiCard label="Printed orders" value={String(printedOrders)} icon={Package} tone="purple" foot={`${pr.prepaid.count} paid online · ${pr.cod.count} COD`} />
        <KpiCard label="E-book conversion" value={pct(m.conversion)} icon={Target} tone="orange" valueClass="text-orange-600" foot={`${m.paid} paid of ${m.tries} who tried`} />
      </div>
      {pr.cod.open > 0 && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Not counted yet: <b>{inr(pr.cod.open)}</b> from cash-on-delivery orders. It becomes “received” when an order is marked Delivered on the Printed page.
        </p>
      )}

      <Card
        title="Money received by day"
        icon={IndianRupee}
        note={`${inr(data.daily.reduce((s, d) => s + d.revenue + d.printReceived, 0))} · ${data.daily.reduce((s, d) => s + d.paid, 0)} e-books, ${data.daily.reduce((s, d) => s + d.printed, 0)} printed`}
        about="E-books and printed books together (after refunds). Cash on delivery counts on the day it is delivered. Tap or hover a bar for that day."
      >
        <ColumnChart
          label="Money received per day"
          items={data.daily.map((d, i, list) => ({
            key: d.date,
            value: d.revenue + d.printReceived,
            axis: list.length <= 16 ? (i % 2 === (list.length - 1) % 2 ? dayLabel(d.date, { day: "numeric" }) : "") : i % 7 === (list.length - 1) % 7 ? dayLabel(d.date, { day: "numeric", month: "short" }) : "",
            tip: [dayLabel(d.date, { weekday: "short", day: "numeric", month: "short" }), `${inr(d.revenue + d.printReceived)} · ${d.paid} e-books · ${d.printed} printed`],
            row: [dayLabel(d.date, { weekday: "short", day: "numeric", month: "short" }), String(d.tries), String(d.paid), String(d.printed), inr(d.revenue + d.printReceived)],
          }))}
          max={inr(Math.max(0, ...data.daily.map((d) => d.revenue + d.printReceived)))}
          headers={["Day", "Tried e-book", "E-books", "Printed", "₹"]}
          newestFirst
        />
      </Card>

      <section>
        <h3 className="text-base font-extrabold text-brand-900 sm:text-lg">Explore by section</h3>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tiles.map((tile) => {
            const s = SECTIONS[tile.view];
            return (
              <li key={tile.view}>
                <Link href={href({ view: tile.view })} className="group flex h-full items-start gap-3 rounded-2xl border border-brand-100 bg-white p-4 shadow-[var(--shadow-card)] transition hover:border-brand-200 hover:bg-brand-50/40">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <s.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 text-sm font-extrabold text-brand-900">
                      {s.title}
                      <ArrowRight className="h-4 w-4 shrink-0 text-brand-400 transition group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                    <span className="mt-1 block text-xl font-extrabold tabular-nums text-brand-900">{tile.value}</span>
                    <span className="block text-xs leading-snug text-brand-500">{tile.text}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function FunnelSection({ data, title }: { data: Analytics; title: (id: number) => string }) {
  const t = data.traffic;
  if (!t.ready) return <TrackingNotReady />;
  if (t.funnel[0] === 0) return <Empty text="No visits recorded in this period yet." />;
  return (
    <>
      <Card
        title="E-books: from visit to payment"
        icon={Filter}
        note={t.since ? `our own count from ${dayLabel(istDay(t.since), { day: "numeric", month: "short" })}` : undefined}
        about="Each bar is how many visits reached that step. The line between bars shows how many went on and how many left — the biggest red drop is where most buyers are lost."
      >
        <Funnel steps={t.funnel} />
        {t.printVisits > 0 && (
          <p className="mt-3 rounded-xl bg-blue-50 px-3 py-2 text-xs leading-snug text-blue-900">
            Besides these, <b>{t.printVisits.toLocaleString("en-IN")}</b> visits ordered a <b>printed book</b> ({t.printOnlyVisits.toLocaleString("en-IN")} of them bought no e-book). Together{" "}
            <b>{pct((t.funnel[t.funnel.length - 1] + t.printOnlyVisits) / t.funnel[0])}</b> of all visits ended in an order.
          </p>
        )}
      </Card>
      <PrintedFunnel data={data} title={title} />
      {t.books.length > 0 && (
        <Card
          title="Funnel per book"
          icon={BookOpen}
          about="The same steps for each book (most viewed first). A red box means fewer than 3 in 10 went on from the step before — look at that book's price, cover, preview or description."
        >
          <ol className="divide-y divide-brand-50">
            {t.books.slice(0, 12).map((b) => (
              <li key={b.productId} className="py-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-deva line-clamp-2 min-w-0 text-sm font-bold leading-snug text-brand-900">{title(b.productId)}</p>
                  <span className="shrink-0 text-xs font-bold tabular-nums text-brand-700">{pct(b.steps[0] ? b.steps[4] / b.steps[0] : null)} paid</span>
                </div>
                <div className="mt-1.5 grid grid-cols-5 gap-1 text-center">
                  {b.steps.map((n, i) => {
                    const prev = i ? b.steps[i - 1] : null;
                    const low = prev !== null && prev >= 5 && n / prev < 0.3;
                    return (
                      <div key={BOOK_STEPS[i]} className={`min-w-0 rounded-lg px-0.5 py-1 ${low ? "bg-red-50 text-red-800" : "bg-brand-50/60 text-brand-900"}`}>
                        <p className="text-sm font-extrabold tabular-nums">{n}</p>
                        <p className="truncate text-[10px] leading-tight opacity-75">{BOOK_STEPS[i]}</p>
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
          {t.books.length > 12 && <p className="mt-1 text-xs text-brand-500">Top 12 of {t.books.length} books shown.</p>}
          <p className="mt-1 text-[11px] leading-snug text-brand-400">Tapping Buy on a book list also counts as a book view.</p>
        </Card>
      )}
    </>
  );
}

/** Printed path: book page → printed checkout → order. Recorded since 27 Dec 2026 (migration 024). */
function PrintedFunnel({ data, title }: { data: Analytics; title: (id: number) => string }) {
  const f = data.traffic.printFunnel;
  return (
    <Card
      title="Printed books: from book page to order"
      icon={Package}
      note={f.since ? `counted from ${dayLabel(istDay(f.since), { day: "numeric", month: "short" })}` : undefined}
      about="Visits that saw a book page, opened the printed checkout (address form), sent an order, and were really placed (cash on delivery, or paid online)."
    >
      {f.steps.length === 0 || f.steps[0] === 0 ? (
        <p className="text-sm text-brand-500">
          {f.since ? "Nothing recorded in this period: this path is counted only from the date above." : "Starts with the first visitor who opens the printed checkout after this update. Older visits can't be counted, because the site didn't record that step."}
        </p>
      ) : (
        <>
          <Funnel steps={f.steps} labels={PRINT_FUNNEL_STEPS} of="book page visits" />
          {f.books.length > 0 && (
            <ul className="mt-4 divide-y divide-brand-50 border-t border-brand-50">
              {f.books.slice(0, 8).map((b) => (
                <li key={b.productId} className="py-2">
                  <p className="font-deva line-clamp-2 text-sm font-bold leading-snug text-brand-900">{title(b.productId)}</p>
                  <p className="mt-0.5 text-xs text-brand-500">
                    {b.steps[0]} saw the book · {b.steps[1]} opened the checkout · <b className="text-brand-700">{b.steps[3]} ordered</b> ({pct(b.steps[1] ? b.steps[3] / b.steps[1] : null)})
                  </p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

function AdsSection({ data }: { data: Analytics }) {
  const t = data.traffic;
  return (
    <>
      <Card
        title="Meta ad clicks vs other visitors"
        icon={Megaphone}
        note={`from ${dayLabel(data.ads.since.slice(0, 10), { day: "numeric", month: "short" })}`}
        about="Orders split by whether the buyer arrived from a Meta ad. Printed money is what has been received; cash on delivery still to come is shown apart."
      >
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <Stat label="E-books · from an ad click" value={inr(data.ads.fromAds.revenue)} sub={`${data.ads.fromAds.paid} paid of ${data.ads.fromAds.tries} who tried · ${pct(rate({ sales: data.ads.fromAds.tries, recovered: data.ads.fromAds.paid }))}`} tone="blue" />
          <Stat label="E-books · other visitors" value={inr(data.ads.other.revenue)} sub={`${data.ads.other.paid} paid of ${data.ads.other.tries} who tried · ${pct(rate({ sales: data.ads.other.tries, recovered: data.ads.other.paid }))}`} />
          {([["Printed · from an ad click", data.ads.print.fromAds, "blue"], ["Printed · other visitors", data.ads.print.other, "neutral"]] as const).map(([label, x, tone]) => (
            <Stat key={label} label={label} value={`${x.prepaid + x.cod} orders`} sub={`${x.prepaid} paid online, ${x.cod} COD · ${inr(x.received)} received${x.due ? ` · ${inr(x.due)} COD to come` : ""}`} tone={tone} />
          ))}
        </div>
      </Card>

      <Card
        title="Campaigns"
        icon={Target}
        note="which link brought each visit and sale"
        about="Visits, e-book sales and printed orders for each campaign (from the ad link's campaign tag), best seller first. Type a campaign's total spend from Ads Manager to see how many rupees it earns per rupee spent."
      >
        {!t.ready ? (
          <TrackingNotReady inline />
        ) : t.campaigns.length === 0 ? (
          <p className="text-sm text-brand-500">No visits recorded in this period yet.</p>
        ) : (
          <>
            <ul className="divide-y divide-brand-50">
              {t.campaigns.slice(0, 20).map((c) => (
                <CampaignItem key={c.key} c={c} />
              ))}
            </ul>
            {t.untrackedSales > 0 && (
              <p className="mt-3 text-[11px] leading-snug text-brand-400">
                {t.untrackedSales} paid order{t.untrackedSales === 1 ? "" : "s"} in this period had no visit record (page opened before tracking started, or the browser blocks storage) and {t.untrackedSales === 1 ? "is" : "are"} not in this list.
              </p>
            )}
          </>
        )}
        <details className="mt-3 text-xs text-brand-500">
          <summary className="cursor-pointer font-semibold text-brand-600">How to tag Meta ads so campaigns show here</summary>
          <p className="mt-2 leading-snug">
            In Ads Manager open each ad → <b>Tracking</b> → <b>URL parameters</b> and paste:
          </p>
          <code className="mt-1 block break-all rounded-lg bg-brand-50 px-2 py-1.5 text-[11px] text-brand-800">
            {"utm_source=facebook&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}"}
          </code>
          <p className="mt-2 leading-snug">Untagged ad clicks show as “Meta ad (no campaign tag)”.</p>
        </details>
      </Card>

      {t.ready && t.ads.length > 0 && (
        <Card title="By ad" icon={Megaphone} about="Each tagged ad: the bar is its visits, the dark part its orders (e-books + printed). Pause ads with many visits and no orders; give more budget to the ones that sell.">
          <BarList
            items={t.ads.map((a) => ({ label: `${a.ad} · ${a.label}`, value: a.visits, fill: a.sales + a.print.prepaid + a.print.cod, right: `${inr(a.revenue + a.print.received)}${a.print.due ? ` + ${inr(a.print.due)} COD` : ""} · ${a.sales} e-book, ${a.print.prepaid + a.print.cod} printed` }))}
            fillLegend="₹ received + COD still to come · bar = visits, dark part = orders"
          />
        </Card>
      )}
    </>
  );
}

function LostSection({ data }: { data: Analytics }) {
  return (
    <>
      <Card
        title="E-books: lost sales & who came back"
        icon={RotateCcw}
        about="A lost sale is a buyer who tried to buy a book in this period but didn't pay (one buyer + one book counts once, however many times they tried). “Came back” = paid for that book later."
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          <Stat label="Lost sales" value={String(data.lost.sales)} sub={`${inr(data.lost.value)} not paid`} tone="red" />
          <Stat label="Came back & paid" value={String(data.lost.recovered)} sub={`${inr(data.lost.recoveredValue)} · ${pct(data.lost.sales ? data.lost.recovered / data.lost.sales : null)}`} tone="green" />
          <Stat label="Still unpaid" value={inr(data.lost.stillLostValue)} sub={`${data.lost.stillLost} sales`} tone="amber" />
          <Stat label="Time to come back" value={data.lost.medianMinutesBack === null ? "—" : minutes(data.lost.medianMinutesBack)} sub={data.lost.otherBook ? `${data.lost.otherBook} bought another book instead` : "typical (median)"} />
        </div>
      </Card>

      {data.lost.print.sales > 0 && (
        <Card title="Printed books: online payment not finished" icon={Package} about="Buyers who filled in their address and opened online payment for a printed book but didn't pay. Their name and number are on the Printed page, so the team can call. No automatic reminder is sent for these.">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
            <Stat label="Not finished" value={String(data.lost.print.sales)} sub={`${inr(data.lost.print.value)} not paid`} tone="red" />
            <Stat label="Ordered later" value={String(data.lost.print.orderedLater)} sub="same book, online or COD" tone="green" />
            <Stat label="Still to win back" value={String(data.lost.print.sales - data.lost.print.orderedLater)} sub="worth a call" tone="amber" />
          </div>
          <Link href="/dashboard/print-orders?tab=pending_payment" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-brand-teal">
            See who they are <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Card>
      )}

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <Card title="How they dropped off" icon={AlertTriangle} about="Where the unpaid tries stopped, and how many of each came back and paid later.">
          <BarList
            items={(
              [
                ["failed", "Payment failed"],
                ["cancelled", "Closed the payment window"],
                ["pending", "Left without paying"],
              ] as const
            ).map(([k, label]) => ({
              label,
              value: data.lost.byKind[k].sales,
              fill: data.lost.byKind[k].recovered,
              right: `${data.lost.byKind[k].recovered} of ${data.lost.byKind[k].sales} back`,
            }))}
            fillLegend="bar = lost sales · dark part = came back and paid"
          />
          <p className="mt-2 text-[11px] leading-snug text-brand-400">
            Before 18 Oct the buyer&apos;s number was only known after paying or a failed payment, so each unfinished try from then counts separately.
          </p>
        </Card>

        <Card title="Does the WhatsApp reminder help?" icon={MessageCircle} about="Of the lost sales with a WhatsApp number: how many came back after getting a payment reminder, compared with those who got none.">
          {data.lost.reminded.sales + data.lost.notReminded.sales === 0 ? (
            <p className="text-sm text-brand-500">No lost sales with a WhatsApp number in this period.</p>
          ) : (
            <>
              <BarList
                percent
                items={[
                  { label: "Got a reminder", value: data.lost.reminded.sales, fill: data.lost.reminded.recovered, right: `${pct(rate(data.lost.reminded))} came back (${data.lost.reminded.recovered} of ${data.lost.reminded.sales})` },
                  { label: "No reminder", value: data.lost.notReminded.sales, fill: data.lost.notReminded.recovered, right: `${pct(rate(data.lost.notReminded))} came back (${data.lost.notReminded.recovered} of ${data.lost.notReminded.sales})` },
                ].filter((i) => i.value > 0)}
                fillLegend="bar = share who came back and paid"
              />
              <p className="mt-2 text-xs text-brand-500">
                Reminded buyers who paid brought in <b className="text-brand-800">{inr(data.lost.reminded.value)}</b>.
              </p>
            </>
          )}
        </Card>
      </div>

      <Card
        title="Why payments failed"
        icon={CreditCard}
        note={`${data.failures.total} failed payments`}
        about="Razorpay's reason for each failed payment, and the app or method the buyer used. “Payment timed out” = the buyer didn't approve in their UPI app in time — not a site problem."
      >
        {data.failures.total === 0 ? (
          <p className="text-sm text-brand-500">No failed payments in this period.</p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-brand-800">Reason (from Razorpay)</h3>
              <BarList items={counted(data.failures.reasons)} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-brand-800">Tried to pay with</h3>
              {data.failures.methods.length ? <BarList items={counted(data.failures.methods)} /> : <p className="mt-2 text-sm text-brand-500">Not known yet.</p>}
            </div>
          </div>
        )}
      </Card>
    </>
  );
}

function BooksSection({ data, title, byId }: { data: Analytics; title: (id: number) => string; byId: Map<number, AdminProduct> }) {
  const printed = new Map(data.print.books.map((b) => [b.productId, b]));
  // E-books first (by e-book money), then books that were only ordered printed.
  const rows = [
    ...data.books,
    ...data.print.books.filter((p) => p.prepaid.count + p.cod.count > 0 && !data.books.some((b) => b.productId === p.productId)).map((p) => ({ productId: p.productId, tries: 0, paid: 0, revenue: 0, conversion: null, lowConversion: false })),
  ].sort((a, b) => b.revenue + (printed.get(b.productId)?.received ?? 0) - (a.revenue + (printed.get(a.productId)?.received ?? 0)));
  if (rows.length === 0) return <Empty text="No orders in this period." />;
  return (
    <>
      <Card
        title="Books by revenue"
        icon={BookOpen}
        note="highest earner first"
        about="For each book: how many people tried to buy the e-book and paid, its printed orders, and the money received from both. A red “few complete” book has many tries but few payments — check its price, cover and description."
      >
        <ol className="divide-y divide-brand-50">
          {rows.slice(0, 15).map((b) => {
            const p = byId.get(b.productId);
            const pr = printed.get(b.productId);
            const cover = p?.cover_image_mr || p?.cover_image;
            return (
              <li key={b.productId} className="flex items-center gap-3 py-2.5">
                <span className="h-12 w-9 shrink-0 overflow-hidden rounded-md bg-brand-50 ring-1 ring-brand-100">
                  {cover && (
                    // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP thumbnail
                    <img src={coverThumbSrc(cover)} alt="" width={36} height={48} loading="lazy" className="h-full w-full object-cover" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-deva line-clamp-2 text-sm font-bold leading-snug text-brand-900">{title(b.productId)}</p>
                  <p className="mt-0.5 text-xs text-brand-500">
                    E-book: {b.paid} paid of {b.tries} tried · <b className={b.lowConversion ? "text-danger-600" : "text-brand-700"}>{pct(b.conversion)}</b>
                    {b.lowConversion && <span className="ml-1 inline-flex items-center gap-0.5 font-semibold text-danger-600"><AlertTriangle className="h-3 w-3" aria-hidden="true" /> few complete</span>}
                  </p>
                  {pr && pr.prepaid.count + pr.cod.count > 0 && (
                    <p className="mt-0.5 text-xs text-brand-500">
                      Printed: <b className="text-brand-700">{pr.prepaid.count + pr.cod.count} orders</b> · {pr.prepaid.count} paid online, {pr.cod.count} COD
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-extrabold tabular-nums text-brand-900">{inr(b.revenue + (pr?.received ?? 0))}</span>
                  {pr && pr.cod.open > 0 && <span className="block text-[11px] font-semibold tabular-nums text-amber-700">+ {inr(pr.cod.open)} COD</span>}
                </span>
              </li>
            );
          })}
        </ol>
        {rows.length > 15 && <p className="mt-2 text-xs text-brand-500">Top 15 of {rows.length} books shown.</p>}
      </Card>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <Card title="E-books by language" icon={BookOpen} about="Which language edition people buy — the number of paid orders and the money from each.">
          {data.languages.length ? (
            <BarList items={data.languages.map((l) => ({ label: LANGUAGE[l.locale] ?? l.locale, value: l.paid, right: `${l.paid} · ${inr(l.revenue)}` }))} deva />
          ) : (
            <p className="text-sm text-brand-500">No paid orders yet.</p>
          )}
        </Card>
        <Card title="Single e-books vs combos" icon={ShoppingBasket} about="Paid e-book orders and money from single books compared with combo packs.">
          <BarList
            items={[
              { label: "Single books", value: data.kinds.single.paid, right: `${data.kinds.single.paid} · ${inr(data.kinds.single.revenue)}` },
              { label: "Combo packs", value: data.kinds.combo.paid, right: `${data.kinds.combo.paid} · ${inr(data.kinds.combo.revenue)}` },
            ]}
          />
        </Card>
      </div>
    </>
  );
}

function PrintedSection({ data, title }: { data: Analytics; title: (id: number) => string }) {
  if (!data.print.available) return <Empty text="Printed orders can't be read right now." />;
  const s = data.print.stats;
  if (s.prepaid.count + s.online.started + s.cod.count + s.cancelled === 0) return <Empty text="No printed-book orders in this period." />;
  const onlineRate = s.online.started ? s.prepaid.count / s.online.started : null;
  return (
    <>
      <Card
        title="Money from printed books"
        icon={IndianRupee}
        about="Prepaid money is already received. COD money only comes in when the courier delivers the book — so it is counted as received only for orders marked Delivered on the Printed page."
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          <Stat label="Prepaid" value={inr(s.prepaid.amount)} sub={`${s.prepaid.count} paid online`} tone="blue" />
          <Stat label="COD orders" value={String(s.cod.count)} sub={`${inr(s.cod.amount)} on delivery`} tone="amber" />
          <Stat label="COD collected" value={inr(s.cod.collected)} sub={`${s.cod.collectedCount} delivered`} tone="green" />
          <Stat label="Received" value={inr(s.received)} sub="prepaid + COD collected" tone="green" />
        </div>
      </Card>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <Card title="Prepaid vs COD" icon={ShoppingBasket} about="Orders placed in this period, by how the buyer chose to pay (cancelled and returned left out).">
          <BarList
            items={[
              { label: "Prepaid (online)", value: s.prepaid.count, right: `${s.prepaid.count} · ${inr(s.prepaid.amount)}` },
              { label: "Cash on Delivery", value: s.cod.count, right: `${s.cod.count} · ${inr(s.cod.amount)}` },
            ]}
          />
          {s.online.started > 0 && (
            <p className="mt-3 text-xs text-brand-500">
              Online: {s.prepaid.count} paid of {s.online.started} started · <b className="text-brand-700">{pct(onlineRate)}</b> finished paying
            </p>
          )}
        </Card>
        <Card title="Where COD orders are" icon={Package} about="COD orders placed in this period, by their step on the Printed page. Only Delivered ones have brought cash in.">
          <BarList
            items={[
              { label: "Waiting to confirm", value: s.cod.waiting, right: String(s.cod.waiting) },
              { label: "Confirmed", value: s.cod.confirmed, right: String(s.cod.confirmed) },
              { label: "Shipped", value: s.cod.shipped, right: String(s.cod.shipped) },
              { label: "Delivered (cash in)", value: s.cod.delivered, right: String(s.cod.delivered) },
            ]}
          />
          {s.cancelled > 0 && <p className="mt-3 text-xs text-brand-500">{s.cancelled} cancelled or returned (not counted above).</p>}
        </Card>
      </div>

      <Card title="Printed books by book" icon={BookOpen} note="most orders first">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-brand-400">
                <th className="py-1.5 font-semibold">Book</th>
                <th className="py-1.5 text-right font-semibold">Prepaid</th>
                <th className="py-1.5 text-right font-semibold">COD orders</th>
                <th className="py-1.5 text-right font-semibold">Delivered</th>
                <th className="py-1.5 text-right font-semibold">Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-50">
              {data.print.books.map((b) => (
                <tr key={b.productId}>
                  <td className="font-deva max-w-[260px] py-2 pr-2 font-semibold leading-snug text-brand-900">{title(b.productId)}</td>
                  <td className="py-2 text-right tabular-nums text-blue-800">
                    {b.prepaid.count} <span className="block text-[11px] text-brand-500">{inr(b.prepaid.amount)}</span>
                  </td>
                  <td className="py-2 text-right tabular-nums text-amber-800">
                    {b.cod.count} <span className="block text-[11px] text-brand-500">{inr(b.cod.amount)}</span>
                  </td>
                  <td className="py-2 text-right tabular-nums text-green-700">{b.cod.delivered}</td>
                  <td className="py-2 text-right font-extrabold tabular-nums text-brand-900">{inr(b.received)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function CustomersSection({ data, title }: { data: Analytics; title: (id: number) => string }) {
  return (
    <>
      <Card title="E-book buyers" icon={Users} about="People who paid in this period (counted by WhatsApp number): first-time buyers and those who have bought more than once.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          <Stat label="Buyers" value={String(data.customers.buyers)} sub="paid in this period" />
          <Stat label="New buyers" value={String(data.customers.newBuyers)} sub="first purchase" tone="green" />
          <Stat label="Repeat buyers" value={String(data.customers.repeatBuyers)} sub="2+ purchases ever" tone="blue" />
          <Stat label="Books per buyer" value={data.customers.booksPerBuyer === null ? "—" : data.customers.booksPerBuyer.toFixed(2)} sub="in this period" />
        </div>
      </Card>
      {data.customers.print.buyers > 0 && (
        <Card title="Printed book buyers" icon={Package} about="People who ordered a printed book in this period (counted by mobile number), and how many of them have also bought an e-book at any time.">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <Stat label="Printed buyers" value={String(data.customers.print.buyers)} sub="ordered in this period" />
            <Stat label="Also bought an e-book" value={String(data.customers.print.alsoEbook)} sub={pct(data.customers.print.alsoEbook / data.customers.print.buyers)} tone="blue" />
            <Stat label="Printed only" value={String(data.customers.print.onlyPrinted)} sub="never bought an e-book" tone="green" />
            <Stat label="Ordered 2+ times" value={String(data.customers.print.repeat)} sub="printed orders, ever" tone="amber" />
          </div>
        </Card>
      )}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <Card title="Second-book chance" icon={Target} about="Buyers (all time) who own only one book — the people most likely to buy a second book or a combo if offered.">
          <p className="text-sm text-brand-700">
            <b className="block text-3xl font-extrabold tabular-nums text-brand-900">{data.customers.oneBookBuyers}</b>
            of {data.customers.allTimeBuyers} buyers own just one book.
          </p>
        </Card>
        <Card title="Often bought together" icon={BookOpen} about="Pairs of books bought by the same person (all time). Good candidates for a combo or a “you may also like” offer.">
          {data.customers.pairs.length ? (
            <ul className="space-y-2">
              {data.customers.pairs.map((p) => (
                <li key={`${p.a}-${p.b}`} className="rounded-xl bg-brand-50/60 px-3 py-2 text-sm">
                  <p className="font-deva line-clamp-2 font-semibold leading-snug text-brand-800">{title(p.a)} <span className="font-sans text-brand-400">+</span> {title(p.b)}</p>
                  <p className="mt-0.5 text-xs text-brand-500">{p.buyers} buyer{p.buyers === 1 ? "" : "s"}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-brand-500">No buyer has two books yet.</p>
          )}
        </Card>
      </div>
    </>
  );
}

function TimingSection({ data }: { data: Analytics }) {
  return (
    <div className="grid gap-5 sm:gap-6 lg:grid-cols-[2fr_1fr]">
      <Card title="By hour of the day" icon={Clock} note="India time" about="E-books paid and printed books ordered, by hour. Tall bars are the best hours to run or boost ads.">
        <ColumnChart
          label="Orders per hour"
          items={data.hours.map((h) => ({
            key: String(h.hour),
            value: h.paid + h.printed,
            axis: h.hour % 3 === 0 ? hourLabel(h.hour) : "",
            tip: [`${hourLabel(h.hour)}–${hourLabel((h.hour + 1) % 24)}`, `${h.paid} e-books · ${h.printed} printed`],
            row: [`${hourLabel(h.hour)}–${hourLabel((h.hour + 1) % 24)}`, String(h.tries), String(h.failed), String(h.paid), String(h.printed)],
          }))}
          max={String(Math.max(0, ...data.hours.map((h) => h.paid + h.printed)))}
          headers={["Hour", "Tried e-book", "Failed", "E-books", "Printed"]}
        />
      </Card>
      <Card title="By day of the week" icon={CalendarClock} about="E-books paid and printed books ordered, by weekday.">
        <ColumnChart
          label="Orders per weekday"
          items={data.weekdays.map((d) => ({
            key: String(d.day),
            value: d.paid + d.printed,
            axis: WEEKDAYS[d.day],
            tip: [WEEKDAYS[d.day], `${d.paid} e-books · ${d.printed} printed`],
            row: [WEEKDAYS[d.day], String(d.tries), String(d.paid), String(d.printed)],
          }))}
          max={String(Math.max(0, ...data.weekdays.map((d) => d.paid + d.printed)))}
          headers={["Day", "Tried e-book", "E-books", "Printed"]}
        />
      </Card>
    </div>
  );
}

function WhatsAppSection({ data }: { data: Analytics }) {
  const w = data.whatsapp;
  return (
    <Card
      title="Messages"
      icon={MessageCircle}
      note={`recorded from ${dayLabel(w.since.slice(0, 10), { day: "numeric", month: "short" })}`}
      about="Book PDFs sent after payment, payment reminders and messages to printed-book buyers, and how many WhatsApp (Interakt) refused. Many refusals at once usually means the Interakt wallet is empty."
    >
      {w.refusingNow && (
        <p className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            The latest messages were all refused — check the Interakt wallet.{" "}
            <Link href="/dashboard/whatsapp?failed=1&period=week" className="underline">See refused</Link>
          </span>
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <Stat label="Messages sent" value={String(w.sent)} sub={w.refused ? `${w.refused} refused` : "none refused"} tone={w.refused ? "amber" : "green"} />
        <Stat label="Book PDFs" value={String(w.pdf.sent)} sub={`${w.paidWithPdf} of ${w.paid} paid got one`} />
        <Stat label="Reminders" value={String(w.reminders.sent)} sub={w.reminders.refused ? `${w.reminders.refused} refused` : "payment reminders"} />
        <Stat label="Downloaded" value={pct(w.paid ? w.downloaded / w.paid : null)} sub={`${w.downloaded} of ${w.paid} paid`} />
        <Stat label="Printed: confirmed" value={String(w.print.confirm.sent)} sub={w.print.confirm.refused ? `${w.print.confirm.refused} refused` : "order received messages"} />
        <Stat label="Printed: dispatched" value={String(w.print.dispatch.sent)} sub={w.print.dispatch.refused ? `${w.print.dispatch.refused} refused` : "sent when marked Shipped"} />
      </div>
      <Link href="/dashboard/whatsapp" className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-brand-teal">
        Every message, and send refused ones again <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </Card>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-dashed border-brand-200 bg-white p-8 text-center text-sm font-semibold text-brand-500">{text}</p>;
}

const BOOK_STEPS = ["Viewed", "Buy", "Details", "Razorpay", "Paid"];
const istDay = (iso: string) => new Date(Date.parse(iso) + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

function TrackingNotReady({ inline = false }: { inline?: boolean }) {
  return (
    <p className={`rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900 ${inline ? "px-3 py-2" : "p-4"}`}>
      Visit tracking is waiting for its database table: run <b className="break-all">supabase/migrations/016_visit_events.sql</b> in the Supabase SQL editor. Numbers start from the first visit after that.
    </p>
  );
}

/** Funnel steps as bars (width = share of all visits) with the drop-off between steps. */
function Funnel({ steps, labels = FUNNEL_STEPS, of = "visits" }: { steps: number[]; labels?: readonly string[]; of?: string }) {
  const top = Math.max(1, steps[0]);
  return (
    <ol className="space-y-1">
      {steps.map((n, i) => {
        const prev = i ? steps[i - 1] : null;
        const goOn = prev ? n / prev : null;
        return (
          <li key={labels[i]}>
            {prev !== null && (
              <p className={`py-0.5 pl-3 text-[11px] font-semibold ${goOn !== null && goOn <= 0.3 ? "text-danger-600" : "text-brand-400"}`}>
                ↓ {pct(goOn)} go on · {(prev - n).toLocaleString("en-IN")} left here
              </p>
            )}
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 font-semibold text-brand-800">{labels[i]}</span>
              <span className="shrink-0 text-xs font-bold tabular-nums text-brand-700">
                {n.toLocaleString("en-IN")}
                {i > 0 && <span className="font-normal text-brand-400"> · {pct(n / top)} of {of}</span>}
              </span>
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-brand-50">
              <div className="h-full rounded-full bg-brand-teal/80" style={{ width: `${Math.max((n / top) * 100, n ? 1.5 : 0)}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function CampaignItem({ c }: { c: CampaignRow }) {
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-bold leading-snug text-brand-900">{c.label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-brand-500">
            {c.tagged && <span className="mr-1 rounded bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-600">{c.source}</span>}
            {c.visits} visits · <b className="text-brand-800">{c.sales} e-book{c.sales === 1 ? "" : "s"}</b> · <b className="text-brand-800">{printedText(c.print)}</b> · {pct(c.conversion)} of visits ordered
          </p>
        </div>
        <span className="shrink-0 text-right">
          <span className="block text-sm font-extrabold tabular-nums text-brand-900">{inr(c.revenue + c.print.received)}</span>
          {c.print.due > 0 && <span className="block text-[11px] font-semibold tabular-nums text-amber-700">+ {inr(c.print.due)} COD</span>}
        </span>
      </div>
      {c.tagged && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <CampaignSpendInput campaign={c.label} spend={c.spend} />
          {c.roas !== null && (
            <span className={`text-xs font-bold ${c.roas >= 1 ? "text-green-700" : "text-danger-600"}`}>
              {c.roas.toFixed(2)}× return · {inr(Math.round(c.allTimeRevenue))} received, all time
            </span>
          )}
          {c.spend ? c.allTimeDue > 0 && <span className="text-xs text-amber-700">up to {((c.allTimeRevenue + c.allTimeDue) / c.spend).toFixed(2)}× if every COD order is delivered</span> : null}
        </div>
      )}
    </li>
  );
}

const rate = (g: { sales: number; recovered: number }) => (g.sales ? g.recovered / g.sales : null);
const counted = (list: Counted) => list.map(([label, n]) => ({ label, value: n, right: String(n) }));

function minutes(m: number) {
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h`;
  return `${Math.round(m / 1440)} days`;
}

/** One chart or group of numbers: title, an optional small note (e.g. the date range), and `about` = what it shows / what to use it for. */
function Card({ title, icon: Icon, note, about, children }: { title: string; icon: React.ElementType; note?: string; about?: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-brand-100 bg-white p-4 shadow-[var(--shadow-card)] sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-brand-900 sm:text-lg">
          <Icon className="h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" /> {title}
        </h3>
        {note && <p className="text-xs text-brand-500">{note}</p>}
      </div>
      {about && <p className="mt-1 max-w-3xl text-[13px] leading-snug text-brand-500">{about}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const STAT_TONES = {
  neutral: "bg-brand-50/60 text-brand-900",
  green: "bg-green-50 text-green-800",
  red: "bg-red-50 text-red-800",
  amber: "bg-amber-50 text-amber-900",
  blue: "bg-blue-50 text-blue-900",
} as const;

function Stat({ label, value, sub, tone = "neutral" }: { label: string; value: string; sub?: string; tone?: keyof typeof STAT_TONES }) {
  return (
    <div className={`min-w-0 rounded-xl p-3 ${STAT_TONES[tone]}`}>
      <p className="text-[11px] font-bold uppercase tracking-wide opacity-75">{label}</p>
      <p className="mt-1 break-words text-xl font-extrabold tabular-nums sm:text-2xl">{value}</p>
      {sub && <p className="mt-0.5 text-[11px] leading-snug opacity-80">{sub}</p>}
    </div>
  );
}

/**
 * Horizontal bars: label above, bar below, number on the right — reads on a
 * 320 px phone. `fill` draws a darker part inside the bar (e.g. came back);
 * `percent` sizes bars by fill ÷ value instead of value.
 */
function BarList({ items, fillLegend, percent = false, deva = false }: {
  items: Array<{ label: string; value: number; fill?: number; right: string }>;
  fillLegend?: string;
  percent?: boolean;
  deva?: boolean;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <>
      <ul className="mt-2 space-y-2.5">
        {items.map((i) => {
          const width = percent ? (i.value ? ((i.fill ?? 0) / i.value) * 100 : 0) : (i.value / max) * 100;
          const fillWidth = !percent && i.fill !== undefined && i.value ? (i.fill / i.value) * 100 : null;
          return (
            <li key={i.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className={`min-w-0 break-words font-semibold text-brand-800 ${deva ? "font-deva" : ""}`}>{i.label}</span>
                <span className="shrink-0 text-xs font-bold tabular-nums text-brand-700">{i.right}</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-brand-50" title={i.right}>
                {/* Plain bars are solid; two-part bars are pale with the darker part inside. */}
                <div
                  className={`relative h-full rounded-full ${!percent && fillWidth === null ? "bg-brand-teal/80" : "bg-brand-teal/30"}`}
                  style={{ width: `${Math.max(width, i.value ? 2 : 0)}%` }}
                >
                  {(percent || fillWidth !== null) && (
                    <div className="absolute inset-y-0 left-0 rounded-full bg-brand-teal" style={{ width: percent ? "100%" : `${fillWidth}%` }} />
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {fillLegend && <p className="mt-2 text-[11px] text-brand-400">{fillLegend}</p>}
    </>
  );
}

/** One-colour column chart (days / hours): tap or hover a column for its numbers; the same numbers as a table below. */
function ColumnChart({ items, label, max, headers, newestFirst = false }: {
  items: Array<{ key: string; value: number; axis: string; tip: [string, string]; row: string[] }>;
  label: string;
  max: string;
  headers: string[];
  newestFirst?: boolean;
}) {
  const top = Math.max(0, ...items.map((i) => i.value));
  const last = items.length - 1;
  if (top === 0) return <p className="mt-2 text-sm text-brand-500">Nothing in this period yet.</p>;
  return (
    <>
      <div className="relative mt-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-brand-100" aria-hidden="true" />
        <span className="pointer-events-none absolute -top-2 right-0 bg-white pl-1 text-[10px] text-brand-400" aria-hidden="true">{max}</span>
        <ol className="flex h-36 items-end gap-[2px] border-b border-brand-200 sm:h-44" aria-label={label}>
          {items.map((i, n) => {
            const h = (i.value / top) * 100;
            return (
              <li key={i.key} className="group relative flex h-full min-w-0 flex-1 items-end justify-center" tabIndex={0}>
                <span className="block w-full max-w-7 rounded-t-[4px] bg-brand-teal/80 transition-colors group-hover:bg-brand-teal group-focus:bg-brand-teal" style={{ height: `${Math.max(h, i.value ? 3 : 0)}%` }} />
                <span
                  className={`pointer-events-none absolute bottom-full z-20 mb-1 hidden whitespace-nowrap ${n < 3 ? "left-0" : n > last - 3 ? "right-0" : "left-1/2 -translate-x-1/2"} rounded-lg bg-brand-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg group-hover:block group-focus:block`}
                >
                  <b>{i.tip[0]}</b>
                  <br />
                  {i.tip[1]}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="mt-1.5 flex gap-[2px] text-[10px] text-brand-400" aria-hidden="true">
          {items.map((i) => (
            <span key={i.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">{i.axis}</span>
          ))}
        </div>
      </div>
      <details className="mt-3 text-xs text-brand-500">
        <summary className="cursor-pointer font-semibold text-brand-600">Show as table</summary>
        <div className="max-h-72 overflow-y-auto">
          <table className="mt-2 w-full text-left">
            <thead>
              <tr className="text-brand-400">
                {headers.map((h, n) => (
                  <th key={h} className={`py-1 font-semibold ${n ? "text-right" : ""}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-50">
              {(newestFirst ? [...items].reverse() : items).map((i) => (
                <tr key={i.key}>
                  {i.row.map((c, n) => (
                    <td key={n} className={`py-1 ${n ? "text-right tabular-nums" : ""} ${n === i.row.length - 1 ? "text-brand-800" : ""}`}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
