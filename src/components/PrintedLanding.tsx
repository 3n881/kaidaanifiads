"use client";

import Link from "next/link";
import { CheckCircle2, Package, ShieldCheck, Truck } from "lucide-react";
import type { Product } from "@/data/catalog";
import { editionLocaleFor, localizeProduct } from "@/lib/catalog";
import { previewPdfUrl } from "@/lib/previews";
import { PRINTED_PAGE_COPY, PRINT_COPY, PRINT_PRICE, printPages } from "@/lib/print-copy";
import { PRINT_SHOP_COPY } from "@/lib/print-shop-copy";
import { ebookOnSale } from "@/lib/store-mode";
import ProductGallery from "./ProductGallery";
import StickyBuyBar from "./StickyBuyBar";
import ExpandableText from "./ExpandableText";
import { TrackViewContent } from "./MetaPixel";
import { useLanguage } from "./LanguageProvider";

/**
 * Printed-only page (owner, 19 Dec) for the books whose printed copy can be paid
 * online (#16 RTI, #32 Grampanchayat). Same photos and description as the book
 * page, but only the printed copy: ₹399 (online, free delivery; COD available — its
 * total shows only at checkout), and Order goes to the
 * existing printed checkout. Reached by direct link (ads, WhatsApp) only.
 */
export default function PrintedLanding({ product: source }: { product: Product }) {
  const { locale } = useLanguage();
  // Texts follow the book's edition, like the book page (a Hindi-only book reads in Hindi).
  const editionLocale = editionLocaleFor(source, locale);
  const product = localizeProduct(source, locale);
  const c = PRINTED_PAGE_COPY[editionLocale];
  const pt = PRINT_COPY[editionLocale];
  const href = `/print-order/${source.slug}`;
  // "You can buy the PDF separately" only while this book's e-book is on sale.
  const pdfAnswer = ebookOnSale(source.id) ? null : PRINT_SHOP_COPY[editionLocale].noPdf;
  const faq = c.faq.map(([q, a]): [string, string] => [q, pdfAnswer && q.includes("PDF") ? pdfAnswer : a]);
  // Same printed offer in the preview reader and the phone bar.
  const print = { href, label: pt.printOrderShort, price: PRINT_PRICE };
  const previewUrl = source.availableLocales?.includes(editionLocale) ? previewPdfUrl(product.slug, editionLocale) : null;

  const orderButton = (extra = "") => (
    <Link
      href={href}
      className={`font-deva inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-gold px-5 py-3.5 text-base font-extrabold text-brand-teal shadow-lg transition hover:brightness-95 active:scale-[0.98] ${extra}`}
    >
      <Package className="h-5 w-5 shrink-0" aria-hidden="true" /> {c.order(PRINT_PRICE)}
    </Link>
  );

  return (
    <div className="container-x py-5 lg:py-8">
      {/* Meta ViewContent + our book_view step, as a printed view (price ₹399). */}
      <TrackViewContent product={{ id: source.id, title: `${pt.print} · ${product.title}`, price: PRINT_PRICE }} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-10">
        <div className="min-w-0">
          <ProductGallery key={`${product.id}-${locale}`} product={product} previewUrl={previewUrl} labelsLocale={editionLocale} print={print} />
        </div>

        <div className="font-deva min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-extrabold text-blue-800 ring-1 ring-blue-100">{c.badge}</span>
          <h1 className="mt-3 text-2xl font-black leading-snug text-brand-teal sm:text-3xl">{product.title}</h1>
          {product.shortDescription && <p className="mt-2 text-sm leading-relaxed text-brand-700 sm:text-base">{product.shortDescription}</p>}

          {/* Price: ₹399 (online = free delivery); COD available, its total shows at checkout (owner, 19 Dec) */}
          <section className="mt-5 rounded-2xl border-2 border-green-600 bg-green-50 p-4 sm:p-5" aria-label={c.priceTitle}>
            <p className="text-xs font-bold text-green-800">{c.priceTitle}</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl font-black text-green-700">₹{PRINT_PRICE}</span>
              {printPages(product) > 0 && <span className="text-sm font-semibold text-brand-600">· {printPages(product)} {editionLocale === "en" ? "pages" : editionLocale === "hi" ? "पृष्ठ" : "पाने"}</span>}
            </p>
            <ul className="mt-3 space-y-1.5 text-[13px] font-semibold text-brand-800">
              <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden="true" /> {c.onlineLine(PRINT_PRICE)}</li>
              <li className="flex gap-2"><Truck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" /> {c.codLine}</li>
            </ul>
            <div className="mt-4 hidden lg:block">{orderButton()}</div>
            <p className="mt-2 flex items-center gap-1 text-[11px] text-brand-500">
              <ShieldCheck className="h-3.5 w-3.5 text-green-600" aria-hidden="true" /> {pt.deliveryTime}
            </p>
          </section>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] font-bold text-brand-700 sm:text-xs">
            {c.chips.map((chip) => (
              <span key={chip} className="rounded-xl bg-white px-2 py-2.5 ring-1 ring-brand-100">{chip}</span>
            ))}
          </div>

          {/* How to order */}
          <section className="mt-6">
            <h2 className="text-base font-extrabold text-brand-900">{c.stepsTitle}</h2>
            <ol className="mt-2 grid gap-2 sm:grid-cols-3">
              {c.steps.map((step, i) => (
                <li key={step} className="flex items-center gap-2 rounded-xl bg-brand-50/70 p-3 text-sm font-semibold text-brand-800">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-teal text-xs font-bold text-white">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </section>

          {/* About the book */}
          {product.description && (
            <section className="mt-6">
              <h2 className="text-base font-extrabold text-brand-900">{c.aboutTitle}</h2>
              <div className="mt-2 text-sm leading-relaxed text-brand-700">
                <ExpandableText text={product.description} clampChars={420} />
              </div>
            </section>
          )}

          {/* FAQ */}
          <section className="mt-6">
            <h2 className="text-base font-extrabold text-brand-900">{c.faqTitle}</h2>
            <div className="mt-2 divide-y divide-brand-100 rounded-2xl border border-brand-100 bg-white">
              {faq.map(([q, a]) => (
                <details key={q} className="group p-3">
                  <summary className="cursor-pointer list-none text-sm font-bold text-brand-900">{q}</summary>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-brand-600">{a}</p>
                </details>
              ))}
            </div>
          </section>

          <div className="mt-6 hidden lg:block">{orderButton()}</div>
        </div>
      </div>

      {/* Phones: price + order button pinned at the bottom (same bar as book pages). */}
      <StickyBuyBar product={product} print={print} />
      <div className="h-28 lg:hidden" aria-hidden="true" />
    </div>
  );
}
