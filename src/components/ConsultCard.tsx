import Link from "next/link";
import { ArrowRight, PhoneCall } from "lucide-react";
import { CONSULT_COPY } from "@/lib/consult-copy";
import type { Locale } from "@/lib/i18n";

/**
 * "Need legal advice? Leave your details — our team will call you." Opens
 * /consultation on the book's topic. `prominent`: the big, bold block on the
 * download page after paying (owner, 1 Dec); otherwise a compact card (book pages).
 */
export default function ConsultCard({ productId, locale, prominent = false, className = "" }: { productId: number | null; locale: Locale; prominent?: boolean; className?: string }) {
  const c = CONSULT_COPY[locale];
  const href = `/consultation${productId ? `?book=${productId}` : ""}`;

  if (prominent) {
    return (
      <Link href={href} className={`font-deva block rounded-3xl bg-brand-teal p-5 text-center text-white shadow-xl ring-4 ring-brand-gold/60 transition hover:brightness-110 ${className}`}>
        <span className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-brand-gold text-brand-teal">
          <PhoneCall className="h-6 w-6" aria-hidden="true" />
        </span>
        <span className="block text-2xl font-black leading-tight">{c.cardTitle}</span>
        <span className="mt-1.5 block text-base font-bold text-white/90">{c.cardText}</span>
        <span className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-gold px-6 py-3 text-base font-extrabold text-brand-teal shadow-lg">
          {c.cardButton} <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className={`font-deva flex items-center gap-3 rounded-2xl border-2 border-brand-gold/50 bg-brand-gold/10 p-3 text-left transition hover:bg-brand-gold/20 ${className}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-teal text-white">
        <PhoneCall className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-sm font-extrabold text-brand-900">{c.cardTitle}</span>
        <span className="block text-[11px] font-semibold text-brand-600">{c.cardText}</span>
      </span>
      <span className="shrink-0 rounded-lg bg-brand-teal px-2.5 py-1.5 text-xs font-bold text-white">{c.cardButton}</span>
    </Link>
  );
}
