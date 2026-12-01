"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Check, CheckCircle2, ChevronDown, Loader2, MessageCircle, Phone, PhoneCall, Send, ShieldCheck, Video } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { loadSavedBuyer } from "@/lib/buyer";
import { CONSULT_COPY, MODES, SLOTS, TOPICS, type Mode, type Slot, type Topic } from "@/lib/consult-copy";
import { checkConsult, type ConsultField } from "@/lib/consult-form";
import { trackPixel } from "@/lib/meta-pixel";
import { visitForCheckout } from "@/lib/visit-tracking";
import type { Locale } from "@/lib/i18n";

const MODE_ICON: Record<Mode, React.ElementType> = { phone: Phone, whatsapp: MessageCircle, video: Video };

/**
 * Legal-advice request (owner, 1 Dec): free to send — name, number, district,
 * the question and when / how to call; the team calls and agrees fee and time.
 * Opens on the topic of the book the buyer came from (?book=<id>). Texts follow
 * the website language. Phone: info, form, pinned send button; computers:
 * info + FAQ left, form right.
 */
export default function ConsultationBooking({ initialTopic, bookId, bookTitle }: { initialTopic: Topic; bookId: number | null; bookTitle: string | null }) {
  const { locale } = useLanguage();
  const c = CONSULT_COPY[locale];
  const [form, setForm] = useState({
    topic: initialTopic,
    name: "",
    phone: "",
    district: "",
    description: "",
    slot: "morning" as Slot,
    mode: "phone" as Mode,
    language: locale as Locale,
    consent: false,
  });
  const [touched, setTouched] = useState<Partial<Record<ConsultField, boolean>>>({});
  const [showAll, setShowAll] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ requestNo: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Name + number remembered from an earlier purchase on this device.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const saved = loadSavedBuyer();
      setForm((f) => ({ ...f, name: f.name || saved.name, phone: f.phone || saved.phone }));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  // Pinned send bar (phones) lifts the WhatsApp button; the back-to-top button hides on form pages.
  useEffect(() => {
    if (done) return;
    document.body.dataset.buybar = "on";
    document.body.dataset.form = "on";
    return () => {
      delete document.body.dataset.buybar;
      delete document.body.dataset.form;
    };
  }, [done]);

  const { bad } = checkConsult(form);
  const badSet = new Set(bad);
  const wrong = (f: ConsultField) => badSet.has(f) && (showAll || touched[f]);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setError("");
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (bad.length) {
      setShowAll(true);
      setError(c.errors.first);
      formRef.current?.querySelector<HTMLElement>(`[name="${bad[0]}"]`)?.focus();
      return;
    }
    const clean = checkConsult(form).form;
    setSending(true);
    try {
      const response = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...clean, productId: bookId, locale, visit: visitForCheckout() }),
      });
      const data = (await response.json().catch(() => ({}))) as { bookingNo?: string; bookingId?: string };
      if (!response.ok || !data.bookingNo) throw new Error("failed");
      trackPixel("Lead", { content_name: c.topics[clean.topic], content_category: "consultation" }, data.bookingId);
      setDone({ requestNo: data.bookingNo });
      window.scrollTo({ top: 0 });
    } catch {
      setError(c.busy);
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <div className="container-x py-8">
        <div className="font-deva mx-auto max-w-lg rounded-3xl border border-green-100 bg-white p-5 text-center shadow-sm sm:p-8">
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
            <Check className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-black text-brand-teal">{c.doneTitle}</h1>
          <p className="mt-2 text-base font-semibold text-brand-800">{c.doneText}</p>
          <p className="mt-4 inline-block rounded-xl bg-brand-50 px-4 py-2 text-sm">
            {c.requestNo}: <strong className="font-mono text-brand-900">{done.requestNo}</strong>
          </p>
          <div className="mt-5 rounded-2xl border border-brand-100 p-4 text-left text-sm text-brand-800">
            <p className="mb-1 text-xs font-bold text-brand-500">{c.summary}</p>
            <p className="font-bold text-brand-900">{c.topics[form.topic]}</p>
            <p className="mt-1">{form.name} · {form.phone} · {form.district}</p>
            <p className="mt-1">{c.slots[form.slot]} · {c.modes[form.mode]} · {c.languages[form.language]}</p>
          </div>
          <Link href="/" className="mt-5 inline-flex rounded-xl bg-brand-teal px-5 py-2.5 text-sm font-bold text-white">{c.backHome}</Link>
        </div>
      </div>
    );
  }

  const input = "font-deva h-12 w-full rounded-xl border-2 bg-white px-3 text-base text-brand-900 outline-none transition placeholder:text-sm placeholder:text-brand-300 focus:border-brand-teal";
  const label = "font-deva mb-1 flex items-center gap-1 text-xs font-bold text-brand-800";
  const err = (f: ConsultField) => wrong(f) && <span role="alert" className="font-deva mt-1 block text-[11px] font-semibold text-danger-600">{c.errors[f]}</span>;
  const chip = (selected: boolean) =>
    `font-deva flex items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-2.5 text-center text-xs font-bold transition sm:text-sm ${selected ? "border-green-600 bg-green-50 text-green-800" : "border-brand-100 bg-white text-brand-700"}`;

  const sendButton = (extra = "") => (
    <button type="submit" form="consult-form" disabled={sending} className={`font-deva inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-gold px-4 py-3.5 text-base font-extrabold text-brand-teal shadow-lg transition hover:brightness-95 active:scale-[0.98] disabled:opacity-70 ${extra}`}>
      {sending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
      {c.submit}
    </button>
  );

  const info = (
    <div className="space-y-5">
      <div className="rounded-3xl bg-brand-teal p-5 text-white sm:p-7">
        <span className="font-deva inline-flex items-center gap-1.5 rounded-full bg-green-500/20 px-3 py-1 text-xs font-bold text-green-200">
          <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" /> {c.freeBadge}
        </span>
        <h1 className="font-deva mt-3 text-2xl font-black leading-tight sm:text-3xl">{c.heroTitle}</h1>
        <p className="font-deva mt-2 text-base leading-relaxed text-white/90">{c.heroText}</p>
        <ul className="font-deva mt-4 grid gap-1.5 text-sm sm:grid-cols-2">
          {c.points.map((p) => (
            <li key={p} className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" /> {p}</li>
          ))}
        </ul>
      </div>
      <div className="rounded-2xl border border-brand-100 bg-white p-4 shadow-sm">
        <h2 className="font-deva mb-3 text-sm font-extrabold text-brand-900">{c.stepsTitle}</h2>
        <ol className="font-deva grid gap-2 sm:grid-cols-3">
          {c.steps.map((s, i) => (
            <li key={s} className="flex items-start gap-2 text-sm text-brand-700">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-teal text-xs font-bold text-white">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );

  const faq = (
    <div className="divide-y divide-brand-100 rounded-2xl border border-brand-100 bg-white">
      <h2 className="font-deva px-4 py-3 text-sm font-extrabold text-brand-900">{c.faqTitle}</h2>
      {c.faq.map((item) => (
        <details key={item.q} className="group px-4 py-3">
          <summary className="font-deva flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-brand-800">
            {item.q} <ChevronDown className="h-4 w-4 shrink-0 text-brand-400 transition group-open:rotate-180" />
          </summary>
          <p className="font-deva mt-2 text-sm text-brand-600">{item.a}</p>
        </details>
      ))}
    </div>
  );

  return (
    <div className="container-x py-5 lg:py-8">
      <div className="grid gap-6 lg:grid-cols-[1fr_440px] lg:gap-8">
        <div className="space-y-5">
          {info}
          <div className="hidden lg:block">{faq}</div>
        </div>

        <form id="consult-form" ref={formRef} onSubmit={submit} noValidate className="space-y-4 rounded-3xl border border-brand-100 bg-white p-4 shadow-sm sm:p-5 lg:sticky lg:top-24 lg:self-start">
          <div>
            <h2 className="font-deva text-lg font-black text-brand-teal">{c.formTitle}</h2>
            <p className="font-deva text-xs font-semibold text-green-700">{c.formSub}</p>
          </div>
          {bookTitle && (
            <p className="font-deva flex items-start gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800">
              <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {c.fromBook(bookTitle)}
            </p>
          )}

          <label className="block">
            <span className={label}>{c.topic}</span>
            <select name="topic" value={form.topic} onChange={(e) => set("topic", e.target.value as Topic)} className={`${input} border-brand-100`}>
              {TOPICS.map((t) => <option key={t} value={t}>{c.topics[t]}</option>)}
            </select>
          </label>

          <label className="block">
            <span className={label}>{c.name} <span className="text-danger-600">*</span></span>
            <input name="name" value={form.name} autoComplete="name" placeholder={c.namePlaceholder} onChange={(e) => set("name", e.target.value)} onBlur={() => setTouched((t) => ({ ...t, name: true }))} aria-invalid={!!wrong("name")} className={`${input} ${wrong("name") ? "border-danger-500" : "border-brand-100"}`} />
            {err("name")}
          </label>

          <label className="block">
            <span className={label}>{c.phone} <span className="text-danger-600">*</span></span>
            <div className={`flex h-12 items-center overflow-hidden rounded-xl border-2 bg-white focus-within:border-brand-teal ${wrong("phone") ? "border-danger-500" : "border-brand-100"}`}>
              <span className="border-r border-brand-100 px-3 text-base font-semibold text-brand-500">+91</span>
              <input name="phone" value={form.phone} inputMode="numeric" autoComplete="tel-national" placeholder={c.phonePlaceholder} onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))} onBlur={() => setTouched((t) => ({ ...t, phone: true }))} aria-invalid={!!wrong("phone")} className="font-deva h-full min-w-0 flex-1 bg-transparent px-3 text-base text-brand-900 outline-none placeholder:text-sm placeholder:text-brand-300" />
            </div>
            {err("phone") || <span className="font-deva mt-1 block text-[11px] text-brand-500">{c.phoneHint}</span>}
          </label>

          <label className="block">
            <span className={label}>{c.district} <span className="text-danger-600">*</span></span>
            <input name="district" value={form.district} placeholder={c.districtPlaceholder} onChange={(e) => set("district", e.target.value)} onBlur={() => setTouched((t) => ({ ...t, district: true }))} aria-invalid={!!wrong("district")} className={`${input} ${wrong("district") ? "border-danger-500" : "border-brand-100"}`} />
            {err("district")}
          </label>

          <label className="block">
            <span className={label}>{c.problem} <span className="text-danger-600">*</span></span>
            <textarea name="description" value={form.description} rows={3} placeholder={c.problemPlaceholder} onChange={(e) => set("description", e.target.value)} onBlur={() => setTouched((t) => ({ ...t, description: true }))} aria-invalid={!!wrong("description")} className={`font-deva w-full rounded-xl border-2 bg-white px-3 py-2.5 text-base text-brand-900 outline-none placeholder:text-sm placeholder:text-brand-300 focus:border-brand-teal ${wrong("description") ? "border-danger-500" : "border-brand-100"}`} />
            {err("description") || <span className="font-deva mt-1 block text-[11px] text-brand-500">{c.problemHint}</span>}
          </label>

          <fieldset>
            <legend className={label}>{c.slot}</legend>
            <div className="grid grid-cols-3 gap-2">
              {SLOTS.map((s) => <button key={s} type="button" aria-pressed={form.slot === s} onClick={() => set("slot", s)} className={chip(form.slot === s)}>{c.slots[s]}</button>)}
            </div>
          </fieldset>

          <fieldset>
            <legend className={label}>{c.mode}</legend>
            <div className="grid grid-cols-3 gap-2">
              {MODES.map((m) => {
                const Icon = MODE_ICON[m];
                return <button key={m} type="button" aria-pressed={form.mode === m} onClick={() => set("mode", m)} className={chip(form.mode === m)}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {c.modes[m]}</button>;
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className={label}>{c.language}</legend>
            <div className="grid grid-cols-3 gap-2">
              {(["mr", "hi", "en"] as const).map((l) => <button key={l} type="button" aria-pressed={form.language === l} onClick={() => set("language", l)} className={chip(form.language === l)}>{c.languages[l]}</button>)}
            </div>
          </fieldset>

          <label className={`font-deva flex items-start gap-2 rounded-xl border-2 p-3 text-xs leading-relaxed text-brand-700 ${wrong("consent") ? "border-danger-500" : "border-brand-100"}`}>
            <input type="checkbox" name="consent" checked={form.consent} onChange={(e) => set("consent", e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-green-600" />
            <span>{c.consent}</span>
          </label>
          {err("consent")}

          {error && <p role="alert" className="font-deva rounded-xl border border-danger-500/30 bg-danger-500/5 px-3 py-2 text-sm font-semibold text-danger-600">{error}</p>}
          <div className="hidden sm:block">{sendButton()}</div>
          <p className="font-deva flex items-center justify-center gap-1 text-center text-[11px] text-brand-500"><ShieldCheck className="h-3.5 w-3.5 text-green-600" aria-hidden="true" /> {c.privacyNote}</p>
        </form>

        <div className="lg:hidden">{faq}</div>
      </div>

      {/* phones: send button pinned above the bottom menu */}
      <div className="fixed inset-x-0 bottom-14 z-40 border-t border-brand-100 bg-white/95 px-4 pb-2.5 pt-2 shadow-[0_-4px_16px_rgba(10,35,66,0.08)] backdrop-blur sm:hidden">
        <div className="mx-auto max-w-md">{sendButton("py-3 text-sm")}</div>
      </div>
      <div className="h-24 sm:hidden" aria-hidden="true" />
    </div>
  );
}
