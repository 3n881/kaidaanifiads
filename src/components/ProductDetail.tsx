"use client";

import { useState } from "react";
import Link from "next/link";
import { preconnect, preload } from "react-dom";
import {
  FileText,
  Zap,
  Star,
  ChevronRight,
  BookOpen,
  Flame,
  ShieldCheck,
  Share2,
  ChevronDown,
  MessageCircle,
  CheckCircle2,
  Circle,
  Check,
  Users,
  Package,
  Smartphone,
} from "lucide-react";
import type { Product } from "@/data/catalog";
import {
  LANGUAGE_LABELS,
  discountPercent,
  categoryOf,
  editionLocaleFor,
  localizeProduct,
} from "@/lib/catalog";
import { SITE } from "@/data/catalog";
import { coverSrc, coverSrcSet, PHONE_COVER_MAX, PHONE_COVER_SIZES, PHONE_MEDIA, WIDE_COVER_SIZES, WIDE_MEDIA } from "@/lib/covers";
import { previewPdfUrl } from "@/lib/previews";
import { SITE_URL } from "@/lib/supabase/config";
import BuyButton from "./BuyButton";
import StickyBuyBar from "./StickyBuyBar";
import { TrackViewContent } from "./MetaPixel";
import ExpandableText from "./ExpandableText";
import DisclaimerBanner from "./DisclaimerBanner";
import Carousel from "./Carousel";
import ProductGallery from "./ProductGallery";
import ConsultCard from "./ConsultCard";
import { useLanguage } from "./LanguageProvider";
import { UI_COPY } from "@/lib/i18n";
import { replaceProductAddress } from "@/lib/meta-pixel";
import { PRODUCT_COPY } from "@/lib/product-copy";
import { PRINT_COPY, PRINT_PRICE, printOnlineAllowed, printPages } from "@/lib/print-copy";
import { PRINT_SHOP_COPY } from "@/lib/print-shop-copy";
import { ebookOnSale } from "@/lib/store-mode";
// Printed copy = Cash on Delivery only. The book page shows the book price (₹399);
// the ₹50 COD delivery charge and the ₹449 total are shown on the checkout page (client, 28 Nov).

const PAYMENT_METHODS = ["UPI", "GPay", "PhonePe", "Paytm", "Visa / MC", "NetBanking"];

export default function ProductDetail({
  product: openedProduct,
  relatedProducts = [],
  family = [],
  members = {},
  purchases,
}: {
  product: Product;
  relatedProducts?: Product[];
  /** The books and sets linked to this product (the offer picker); empty when none. */
  family?: Product[];
  /** Book ids of each set in `family`. */
  members?: Record<number, number[]>;
  /** All-time purchases, Razorpay + ours (`getTotalPurchases`, rounded down). */
  purchases?: number;
}) {
  const { locale } = useLanguage();
  // Offer picker (client, 28 Oct): the page opens on the product of its address
  // and switches in place to any book or set of its group — title, price,
  // preview, description, Buy and the address all follow the selection.
  const [selectedId, setSelectedId] = useState(openedProduct.id);
  // E-book (default, unchanged flow) or printed copy for home delivery (client, 26 Nov).
  const [format, setFormat] = useState<"ebook" | "print">("ebook");
  const sourceProduct = family.find((item) => item.id === selectedId) ?? openedProduct;
  // Sold only in print (store-mode.ts): the page is printed-only, with nothing to pick.
  const ebookSold = ebookOnSale(sourceProduct.id);
  const isPrint = !ebookSold || format === "print";
  const product = localizeProduct(sourceProduct, locale);
  // Every other title, each shown in its own edition (as on the previous site).
  const related = relatedProducts.map((item) => localizeProduct(item, locale));
  const editionLocale = editionLocaleFor(sourceProduct, locale);
  const previewUrl = sourceProduct.availableLocales?.includes(editionLocale)
    ? previewPdfUrl(product.slug, editionLocale)
    : null;
  // Labels follow the edition on show (a Hindi-only book reads in Hindi).
  const copy = UI_COPY[editionLocale];
  const t = PRODUCT_COPY[editionLocale];
  const pt = PRINT_COPY[editionLocale];
  // #16 RTI 3-in-1 and #32 Grampanchayat combo: printed copy can also be paid online (client, 6 + 12 Dec); others COD only.
  const printPayOnline = printOnlineAllowed(product.id);
  const printHref = `/print-order/${product.slug}`;
  const group = family.map((item) => localizeProduct(item, locale));
  const byId = new Map(group.map((item) => [item.id, item]));
  const sizeOf = (item: Product) => (item.isCombo ? item.setSize ?? members[item.id]?.length ?? 0 : 1);
  const comboBooks = (members[product.id] ?? []).flatMap((id) => byId.get(id) ?? []);
  // The single book the buyer is "on": the shown one, or the opened one while a set is shown.
  const anchorId = !product.isCombo ? product.id : !openedProduct.isCombo ? openedProduct.id : null;
  const tiers = !ebookSold ? [] : buildTiers(group, members, product, openedProduct.id, sizeOf);
  const select = (item: Product) => {
    setSelectedId(item.id);
    replaceProductAddress(`/${item.isCombo ? "combos" : "ebooks"}/${item.slug}`);
  };
  // The same choice as buttons in the phone's bottom bar (seen without scrolling).
  // Otherwise the bar carries the format choice (e-book / printed): on phones the
  // preview fills the first screen, so the printed option is seen without scrolling.
  const barOptions = tiers.length
    ? tiers.map((tier) => ({
        key: String(tier.size),
        label: t.pill(tier.size),
        price: tier.shown.price,
        best: tier.best,
        selected: tier.selected,
        onSelect: () => select(tier.shown),
      }))
    : !ebookSold ? [] : [
        { key: "ebook", label: pt.ebook, price: product.price, selected: !isPrint, onSelect: () => setFormat("ebook") },
        { key: "print", label: `📦 ${pt.print}`, price: PRINT_PRICE, selected: isPrint, onSelect: () => setFormat("print") },
      ];
  // Keep the purchase action consistent for single books and combo packs.
  // The selected product's localized download text and current price always follow the selection.
  const buyLabel = `${copy.downloadNow} · ₹${product.price}`;
  // The first screen is the opened product's cover (server-rendered, preloaded).
  const heroImage = openedProduct.coverImage;
  // Warm the TLS connection so the Razorpay popup opens faster on Buy.
  preconnect("https://checkout.razorpay.com");
  preconnect("https://api.razorpay.com");
  // The cover is this page's LCP element — start fetching it from <head>.
  // One preload per screen size, matching the <picture> in ProductGallery
  // (phones max 600 px, larger screens up to 800 px).
  if (heroImage) {
    const phoneSet = coverSrcSet(heroImage, PHONE_COVER_MAX);
    const wideSet = coverSrcSet(heroImage);
    if (phoneSet && wideSet) {
      preload(coverSrc(heroImage), {
        as: "image",
        fetchPriority: "high",
        media: PHONE_MEDIA,
        imageSrcSet: phoneSet,
        imageSizes: PHONE_COVER_SIZES,
      });
      preload(coverSrc(heroImage), {
        as: "image",
        fetchPriority: "high",
        media: WIDE_MEDIA,
        imageSrcSet: wideSet,
        imageSizes: WIDE_COVER_SIZES,
      });
    } else {
      preload(coverSrc(heroImage), { as: "image", fetchPriority: "high" });
    }
  }
  const pct = discountPercent(product);
  const backHref = product.isCombo ? "/combos" : "/ebooks";
  const backLabel = product.isCombo ? t.combos : t.ebooks;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.shortDescription,
    category: categoryOf(product),
    inLanguage: product.language,
    brand: { "@type": "Brand", name: SITE.name },
    offers: {
      "@type": "Offer",
      price: ebookSold ? product.price : PRINT_PRICE,
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      url: `${SITE_URL.replace(/\/$/, "")}/${
        product.isCombo ? "combos" : "ebooks"
      }/${product.slug}`,
    },
  };

  // Printed copy chosen: the phone bar and the preview reader both order it.
  const printOffer = isPrint ? { href: printHref, label: pt.printOrderShort, price: PRINT_PRICE } : undefined;

  // Sold only in print: a COD-only book must not show UPI / card logos.
  const showPayMethods = ebookSold || printPayOnline;
  const faq = ebookSold ? t.faq : PRINT_SHOP_COPY[editionLocale].faq(printPayOnline);

  return (
    <div className="container-x py-6 lg:py-8">
      <TrackViewContent product={ebookSold ? sourceProduct : { id: sourceProduct.id, title: sourceProduct.title, price: PRINT_PRICE }} />
      <StickyBuyBar
        product={product}
        label={copy.downloadNow}
        options={barOptions}
        print={printOffer}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Breadcrumb */}
      <nav className="mb-4 flex items-center gap-1 text-xs text-brand-400 lg:mb-6">
        <Link href="/" className="hover:text-brand-700">
          {t.home}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={backHref} className="hover:text-brand-700">
          {backLabel}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="font-deva truncate text-brand-600">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[380px_1fr] lg:gap-8">
        {/* Preview viewer — full width on phones; the sticky bar keeps price
            and Buy on screen (as on the previous site). */}
        <div className="mx-auto w-full max-w-md lg:sticky lg:top-24 lg:max-w-none lg:self-start">
          <ProductGallery key={`${product.id}-${locale}`} product={product} previewUrl={previewUrl} labelsLocale={editionLocale} print={printOffer} />
        </div>

        {/* Info — styling follows the original site's book page */}
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-brand-gold/30 bg-brand-teal px-2 py-0.5 text-brand-gold">
              <span className="text-[8px] font-bold uppercase tracking-wider opacity-80">ID</span>
              <span className="border-l border-brand-gold/20 pl-1.5 font-mono text-[11px] font-bold tracking-widest">
                {product.id}
              </span>
            </span>
            {product.isCombo && (
              <span className="badge-combo font-deva inline-block rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                Combo Pack{product.setSize ? ` · ${product.setSize} Book Set` : ""}
              </span>
            )}
          </div>
          <h1 className="font-deva mb-3 text-xl font-black leading-tight text-brand-teal sm:text-2xl md:text-3xl lg:text-4xl">
            {product.title}
          </h1>

          {/* trust row */}
          <div className="font-deva mb-3 flex flex-wrap items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-0.5" aria-label={`${product.rating}/5`}>
              {[0, 1, 2, 3, 4].map((n) => (
                <Star key={n} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
              ))}
              <span className="ml-1 font-semibold text-gray-700">{product.rating}/5</span>
            </span>
            <span className="text-gray-300">|</span>
            <span>
              📦 <strong className="text-gray-700">{SITE.stats.trust}</strong> {t.readersTrust}
            </span>
            <span className="text-gray-300">|</span>
            <span className="font-medium text-green-600">{isPrint ? `✓ ${pt.printNote}` : t.instantDelivery}</span>
          </div>

          {/* format: e-book (PDF) or printed copy */}
          {ebookSold && <FormatPicker format={format} onChange={setFormat} ebookPrice={product.price} pt={pt} />}

          {/* price — or the offer cards on a book that is also sold in combos */}
          {isPrint ? (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-3 md:p-4">
              <div className="flex flex-col">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-black tracking-tight text-green-600 sm:text-4xl md:text-5xl">₹{PRINT_PRICE}</span>
                  <span className="font-deva text-[10px] font-bold text-gray-500 sm:text-xs">{pt.print}</span>
                </div>
                <span className="font-deva mt-0.5 text-[10px] font-semibold text-gray-500">
                  {printPayOnline ? pt.payBoth : pt.payOnDelivery}
                </span>
              </div>
              <span className="font-deva ml-auto inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2 py-1 text-[10px] font-bold text-blue-800 md:text-xs">
                <Package className="h-3.5 w-3.5" aria-hidden="true" /> {pt.printNote}
              </span>
            </div>
          ) : tiers.length > 0 ? (
            <OfferCards tiers={tiers} current={product} anchorId={anchorId} members={members} byId={byId} onSelect={select} t={t} />
          ) : (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-green-100 bg-green-50/60 p-3 md:p-4">
            <div className="flex flex-col">
              {product.mrp > product.price && (
                <span className="text-[11px] font-semibold text-gray-400 line-through decoration-red-400/60">
                  ₹{product.mrp}
                </span>
              )}
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-black tracking-tight text-green-600 sm:text-4xl md:text-5xl">
                  ₹{product.price}
                </span>
                <span className="font-deva text-[10px] font-bold text-gray-500 sm:text-xs">{t.only}</span>
              </div>
              <span className="font-deva mt-0.5 text-[10px] font-semibold text-gray-500">
                {t.taxes}
              </span>
            </div>
            {pct > 0 && (
              <div className="ml-auto flex flex-col items-end gap-1.5">
                <span className="font-deva animate-pulse rounded-lg border border-red-200 bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 md:text-xs">
                  {pct}% {t.off}
                </span>
                <span className="font-deva inline-flex items-center gap-1 rounded-lg border border-red-100 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600">
                  <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {copy.limitedOffer}
                </span>
              </div>
            )}
          </div>
          )}

          {/* notices */}
          <div className="font-deva mb-3 space-y-1.5">
            <p className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-[11px] font-medium text-blue-800">
              {isPrint ? (printPayOnline ? pt.printNoticeBoth : pt.printNotice) : t.digitalOnly}
            </p>
            {!isPrint && (
              <p className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800">
                {t.noRefund}
              </p>
            )}
          </div>

          {/* buy */}
          <div id="buy-now" className="mb-4 flex flex-col gap-2">
            {purchases ? (
              <p className="font-deva flex items-center justify-center gap-1.5 rounded-lg border border-green-100 bg-green-50 px-3 py-1.5 text-center text-xs font-bold text-green-800 sm:text-sm">
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t.purchases(purchases.toLocaleString("en-IN"))}
              </p>
            ) : null}
            {isPrint ? (
              <Link href={printHref} className="font-deva flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-brand-gold px-6 py-3 text-center text-lg leading-tight font-extrabold text-brand-teal shadow-lg transition-all hover:-translate-y-0.5 hover:bg-brand-gold/90 active:scale-[0.98]">
                <Package className="h-5 w-5 shrink-0" aria-hidden="true" /> {pt.printOrder(PRINT_PRICE)}
              </Link>
            ) : (
              <BuyButton
                product={product}
                label={buyLabel}
                className="font-deva flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-brand-gold px-6 py-3 text-center text-lg leading-tight font-extrabold text-brand-teal shadow-lg transition-all hover:-translate-y-0.5 hover:bg-brand-gold/90 active:scale-[0.98]"
              />
            )}
            <p className="font-deva flex items-center justify-center gap-1 text-center text-[10px] text-brand-500">
              <ShieldCheck className="h-3.5 w-3.5 text-green-600" aria-hidden="true" />
              {isPrint ? pt.deliveryTime : t.buyNote}
            </p>
            {!isPrint && <WhatsAppHint text={t.whatsappHint} />}
          </div>

          {/* Everything below Buy is under the first screen on phones: .cv-auto lets
              the browser skip laying it out until it is scrolled to (page speed). */}
          <div className="cv-auto">
          {/* what's inside a set */}
          {ebookSold && product.isCombo && comboBooks.length > 0 && <BookChecklist books={comboBooks} price={product.price} t={t} />}


          {/* chips */}
          <div className="font-deva mb-4 flex flex-wrap gap-2 text-[10px] font-medium text-brand-500 md:text-xs">
            {isPrint ? (
              <>
                <Chip icon={Package} title={`${pt.print} (${LANGUAGE_LABELS[product.language]})`} />
                <Chip icon={BookOpen} title={`${printPages(product)} ${t.pages}`} />
                <Chip icon={Zap} title={pt.printNote} />
              </>
            ) : (
              <>
                <Chip icon={FileText} title={`PDF (${LANGUAGE_LABELS[product.language]})`} />
                <Chip icon={BookOpen} title={`${product.pages} ${t.pages}`} />
                <Chip icon={Zap} title={t.instantDownload} />
              </>
            )}
          </div>

          {/* mini how to buy (e-book steps; the printed copy has its own checkout page) */}
          {ebookSold && (
          <div className={`mb-4 rounded-2xl border border-brand-teal/10 bg-brand-teal/5 p-3 sm:p-4 ${isPrint ? "hidden" : ""}`}>
            <h4 className="font-deva mb-3 text-center text-[9px] font-black uppercase tracking-[0.2em] text-brand-teal/60 sm:text-[10px]">
              {t.howToBuy}
            </h4>
            <div className="flex items-start justify-between gap-1 text-center">
              {t.steps.map((s, i) => (
                <div key={s.label} className="flex flex-1 items-center">
                  <div className="flex flex-1 flex-col items-center gap-1">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-black shadow-sm ${
                        i === t.steps.length - 1 ? "border-green-200 bg-green-500 text-white" : "border-brand-teal/20 bg-white text-brand-teal"
                      }`}
                    >
                      {i === t.steps.length - 1 ? "✓" : i + 1}
                    </span>
                    <span className="font-deva text-[9px] font-bold leading-tight text-gray-800 sm:text-[10px]">
                      {s.label}
                      {s.en && (
                        <>
                          <br />
                          <span className="font-medium opacity-60">{s.en}</span>
                        </>
                      )}
                    </span>
                  </div>
                  {i < t.steps.length - 1 && <div className="mb-4 h-px w-3 shrink-0 bg-brand-teal/20 sm:w-4" />}
                </div>
              ))}
            </div>
          </div>
          )}

          {/* paid consultation on this book's topic (client, 28 Nov) */}
          <ConsultCard productId={sourceProduct.id} locale={locale} className="mb-4" />

          {/* description */}
          <div className="mt-6">
            <h3 className="font-deva mb-1 text-sm font-bold text-brand-teal sm:text-base">
              {t.description}
            </h3>
            <div className="mt-2">
              <ExpandableText text={product.description} />
            </div>
          </div>

          {/* buy again + payment methods + share */}
          <div className="relative mt-6 w-full overflow-hidden rounded-2xl border border-gray-100 bg-white p-5 shadow-lg">
            <div className="pointer-events-none absolute right-0 top-0 -mr-10 -mt-10 h-28 w-28 rounded-full bg-brand-gold/10 blur-2xl" />
            <div className="relative z-10 flex flex-col gap-3">
              {isPrint ? (
                <Link href={printHref} className="font-deva flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-brand-gold px-6 py-2 text-center leading-tight font-extrabold text-brand-teal shadow-lg transition-all hover:-translate-y-0.5 hover:bg-brand-gold/90 active:scale-[0.98]">
                  <Package className="h-4 w-4 shrink-0" aria-hidden="true" /> {pt.printOrder(PRINT_PRICE)}
                </Link>
              ) : (
                <BuyButton
                  product={product}
                  label={buyLabel}
                  className="font-deva flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-brand-gold px-6 py-2 text-center leading-tight font-extrabold text-brand-teal shadow-lg transition-all hover:-translate-y-0.5 hover:bg-brand-gold/90 active:scale-[0.98]"
                />
              )}
              <p className="font-deva flex items-center justify-center gap-1.5 text-center text-[10px] text-brand-500">
                <ShieldCheck className="h-3.5 w-3.5 text-green-600" /> {showPayMethods ? t.securePayment : pt.payOnDelivery}
              </p>
              {!isPrint && <WhatsAppHint text={t.whatsappHint} />}
              {showPayMethods && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <span key={method} className="rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-semibold text-gray-500">
                      {method}
                    </span>
                  ))}
                </div>
              )}
              <div className="border-t border-gray-100 pt-3">
                <ShareButton title={product.title} label={t.share} copied={t.copied} />
              </div>
            </div>
          </div>

          </div>

          {/* FAQ */}
          <div className="cv-auto mt-8">
            <h3 className="font-deva flex items-center gap-2 text-base font-bold text-brand-teal sm:text-lg">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" /> {t.faqTitle}
            </h3>
            <div className="mt-3 divide-y divide-brand-100 rounded-2xl border border-brand-100 bg-white">
              {faq.map((item) => (
                <details key={item.q} className="group px-4 py-3">
                  <summary className="font-deva flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-brand-800">
                    {item.q}
                    <ChevronDown className="h-4 w-4 shrink-0 text-brand-400 transition group-open:rotate-180" />
                  </summary>
                  <p className="font-deva mt-2 text-sm leading-relaxed text-brand-600">{item.a}</p>
                </details>
              ))}
            </div>
          </div>

          <DisclaimerBanner className="mt-8" />
        </div>
      </div>

      {/* Related products */}
      {related.length > 0 && (
        <section className="cv-auto mt-16">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-deva text-xl font-extrabold text-brand-900 sm:text-2xl">
                {t.relatedTitle}
              </h2>
              <p className="font-deva mt-1 text-sm text-brand-500">
                {t.relatedBody}
              </p>
            </div>
            <Link
              href="/ebooks"
              className="font-deva flex-shrink-0 text-sm font-semibold text-brand-teal hover:underline"
            >
              {t.viewAll}
            </Link>
          </div>
          <Carousel products={related} />
        </section>
      )}
      {/* room for the always-on mobile buy bar */}
      <div className={`${barOptions.length ? "h-36" : "h-20"} lg:hidden`} aria-hidden="true" />
    </div>
  );
}

/** E-book (PDF) or printed copy — two big cards above the price (client, 26 Nov). */
function FormatPicker({
  format,
  onChange,
  ebookPrice,
  pt,
}: {
  format: "ebook" | "print";
  onChange: (format: "ebook" | "print") => void;
  ebookPrice: number;
  pt: (typeof PRINT_COPY)["mr"];
}) {
  const options = [
    { key: "ebook" as const, icon: Smartphone, title: pt.ebook, note: pt.ebookNote, price: ebookPrice, badge: null },
    { key: "print" as const, icon: Package, title: pt.print, note: pt.printNote, price: PRINT_PRICE, badge: pt.printBadge },
  ];
  return (
    <div className="mb-3">
      <p className="font-deva mb-1.5 text-xs font-bold text-brand-700">{pt.formatTitle}</p>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={pt.formatTitle}>
        {options.map(({ key, icon: Icon, title, note, price, badge }) => {
          const selected = format === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(key)}
              className={`font-deva relative flex items-start gap-2 rounded-2xl border-2 p-2.5 text-left transition sm:p-3 ${
                selected ? "border-green-600 bg-green-50 shadow-sm" : "border-brand-100 bg-white hover:border-brand-200"
              }`}
            >
              {badge && (
                <span className="absolute -top-2 right-2 rounded-full bg-brand-gold px-2 py-0.5 text-[9px] font-extrabold text-brand-teal shadow-sm">
                  {badge}
                </span>
              )}
              <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${selected ? "bg-green-600 text-white" : "bg-brand-50 text-brand-600"}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[13px] font-extrabold text-brand-900 sm:text-sm">{title}</span>
                <span className="block text-[10px] font-semibold text-brand-500 sm:text-[11px]">{note}</span>
                <span className="mt-0.5 block text-lg font-black text-green-600">₹{price}</span>
              </span>
              {selected ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" aria-hidden="true" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-brand-200" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Chip({ icon: Icon, title }: { icon: React.ElementType; title: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-gray-100 bg-gray-50 px-2.5 py-1">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {title}
    </span>
  );
}

type Tier = {
  size: number;
  items: Product[];
  /** The item this tier sells right now (the shown one, or the best match). */
  shown: Product;
  selected: boolean;
  best: boolean;
  /** Against buying the books one by one at the single-book price. */
  saving: number;
  extra: number;
};

/** One tier per set size of the group (1 book, 2 books, 3 books …). A tier
 *  offers the shown product if it is in it, else the one holding the opened
 *  book, else one holding the shown set's books, else its first item. */
function buildTiers(
  group: Product[],
  members: Record<number, number[]>,
  current: Product,
  openedId: number,
  sizeOf: (item: Product) => number,
): Tier[] {
  if (!group.length) return [];
  const sizes = [...new Set(group.map(sizeOf))].sort((a, b) => a - b);
  const top = sizes[sizes.length - 1];
  const singles = group.filter((item) => !item.isCombo);
  const base = singles.length ? Math.min(...singles.map((item) => item.price)) : 0;
  const holds = (item: Product, id: number) => item.id === id || (members[item.id] ?? []).includes(id);
  const focus = current.isCombo ? members[current.id] ?? [] : [current.id];
  return sizes.map((size) => {
    const items = group.filter((item) => sizeOf(item) === size);
    const shown =
      items.find((item) => item.id === current.id) ??
      items.find((item) => holds(item, openedId)) ??
      items.find((item) => focus.some((id) => holds(item, id))) ??
      items[0];
    return {
      size,
      items,
      shown,
      selected: shown.id === current.id,
      best: size === top && size > 1,
      saving: size > 1 && base ? size * base - shown.price : 0,
      extra: size > 1 && base ? shown.price - base : 0,
    };
  });
}

/** Text-only offer cards, one per tier, with the price per book and the
 *  saving; a tier with several products asks which (book / other book). One
 *  tap switches the whole page to it. */
function OfferCards({
  tiers,
  current,
  anchorId,
  members,
  byId,
  onSelect,
  t,
}: {
  tiers: Tier[];
  current: Product;
  anchorId: number | null;
  members: Record<number, number[]>;
  byId: Map<number, Product>;
  onSelect: (item: Product) => void;
  t: (typeof PRODUCT_COPY)[keyof typeof PRODUCT_COPY];
}) {
  const top = tiers[tiers.length - 1]?.size ?? 1;
  // A set seen from the anchor book: "+ the other book(s)"; otherwise all its books.
  const chipLabel = (item: Product) => {
    if (!item.isCombo) return item.title;
    const books = (members[item.id] ?? []).flatMap((id) => byId.get(id) ?? []);
    const others = anchorId && books.some((b) => b.id === anchorId) ? books.filter((b) => b.id !== anchorId) : books;
    const names = others.map((b) => b.title).join(" + ") || item.title;
    return others.length < books.length ? `+ ${names}` : names;
  };
  return (
    <section className="mb-3" aria-label={t.offerPick}>
      <h3 className="font-deva mb-2 text-sm font-extrabold text-brand-teal">{t.offerPick}</h3>
      <div className="space-y-2" role="radiogroup">
        {tiers.map((tier) => (
          <div
            key={tier.size}
            className={`rounded-2xl border-2 transition ${tier.selected ? "border-green-500 bg-green-50" : "border-brand-100 bg-white"}`}
          >
            <button
              type="button"
              role="radio"
              aria-checked={tier.selected}
              onClick={() => onSelect(tier.shown)}
              className="flex w-full items-center gap-3 p-3 text-left"
            >
              {tier.selected ? (
                <CheckCircle2 className="h-6 w-6 shrink-0 text-green-600" aria-hidden="true" />
              ) : (
                <Circle className="h-6 w-6 shrink-0 text-brand-200" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1">
                <span className="font-deva flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-extrabold leading-tight text-brand-900">
                  {tier.size === 1 ? (anchorId ? t.thisBookOnly : t.pill(1)) : t.setOf(tier.size)}
                  {tier.best && (
                    <span className="rounded-md bg-brand-gold px-1.5 py-0.5 text-[10px] font-extrabold text-brand-teal">⭐ {t.bestValue}</span>
                  )}
                </span>
                {tier.size > 1 && tier.saving > 0 && (
                  <span className="font-deva mt-0.5 block text-xs font-bold text-green-700">
                    {t.perBook(Math.round(tier.shown.price / tier.size))} · {tier.size === top ? t.save(tier.saving) : t.justMore(tier.extra)}
                  </span>
                )}
              </span>
              <span className="flex shrink-0 flex-col items-end leading-tight">
                {tier.shown.mrp > tier.shown.price && <span className="text-xs font-semibold text-gray-400 line-through">₹{tier.shown.mrp}</span>}
                <span className="text-2xl font-black text-green-600">₹{tier.shown.price}</span>
              </span>
            </button>
            {/* Several products of this size: which one? */}
            {tier.selected && tier.items.length > 1 && (
              <div className="px-3 pb-3">
                <p className="font-deva mb-1.5 text-xs font-bold text-brand-600">{tier.size === 1 ? t.pickBook : t.pickSecond}</p>
                <div className="flex flex-wrap gap-2">
                  {tier.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelect(item)}
                      aria-pressed={item.id === current.id}
                      className={`font-deva rounded-full border px-3 py-1.5 text-left text-xs font-bold leading-snug ${
                        item.id === current.id ? "border-green-600 bg-white text-green-800 ring-1 ring-green-600" : "border-brand-200 bg-white text-brand-700"
                      }`}
                    >
                      {chipLabel(item)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="font-deva mt-1.5 text-[10px] font-semibold text-gray-500">{t.taxes}</p>
    </section>
  );
}

/** Text-only "you get" list for a combo, with the price if bought one by one. */
function BookChecklist({
  books,
  price,
  t,
}: {
  books: Product[];
  price: number;
  t: (typeof PRODUCT_COPY)[keyof typeof PRODUCT_COPY];
}) {
  const sum = books.reduce((total, b) => total + b.price, 0);
  return (
    <section className="mb-4 rounded-2xl border border-green-200 bg-white p-3">
      <h3 className="font-deva mb-2 text-sm font-extrabold text-brand-teal">
        {t.youGet} ({books.length})
      </h3>
      <ul className="space-y-1.5">
        {books.map((b) => (
          <li key={b.id}>
            <Link href={`/ebooks/${b.slug}`} className="font-deva flex items-start gap-2 text-sm font-semibold leading-snug text-brand-900 hover:underline">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden="true" />
              <span className="min-w-0 flex-1">{b.title}</span>
              <span className="shrink-0 text-xs font-medium text-brand-400">
                {b.pages} {t.pages}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="font-deva mt-2 text-[11px] font-medium text-brand-500">📄 {t.onePdf}</p>
      {sum > price && (
        <p className="font-deva mt-2 rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-bold text-green-800">{t.separately(sum, price)}</p>
      )}
    </section>
  );
}

/** Under the Buy buttons: Razorpay asks for a mobile number next — say it is
 *  the WhatsApp number the PDF goes to. */
function WhatsAppHint({ text }: { text: string }) {
  return (
    <p className="font-deva flex items-start justify-center gap-1.5 rounded-lg border border-green-100 bg-green-50 px-3 py-1.5 text-center text-[11px] font-semibold leading-snug text-green-800">
      <MessageCircle className="mt-px h-3.5 w-3.5 shrink-0 text-green-600" aria-hidden="true" />
      {text}
    </p>
  );
}

/** Native share sheet on phones; copies the link elsewhere. */
function ShareButton({ title, label, copied }: { title: string; label: string; copied: string }) {
  const share = async () => {
    const url = window.location.href.split("#")[0];
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      window.alert(copied);
    } catch {
      // Share sheet dismissed — nothing to do.
    }
  };
  return (
    <button
      type="button"
      onClick={share}
      className="font-deva inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-200 px-4 py-2.5 text-sm font-bold text-brand-700 transition hover:bg-brand-50"
    >
      <Share2 className="h-4 w-4" /> {label}
    </button>
  );
}
