// ---------------------------------------------------------------------------
// PURE, CLIENT-SAFE catalog helpers (no DB imports — safe in client components).
// Data fetching lives in `src/lib/products.ts` (server-only, Supabase).
// ---------------------------------------------------------------------------

import { PRINT_PRICE } from "./print-copy";
import { ebookOnSale } from "./store-mode";
import type {
  Product,
  SearchItem,
  Language,
  Category,
  ProductLocale,
} from "@/data/catalog";

export type { Category } from "@/data/catalog";

// ------------------------------- Categories --------------------------------
// Fallback category map (used by the seed script and for any legacy rows
// without a category). Live products carry their own `category` column.
export const CATEGORY_BY_ID: Record<number, Category> = {
  30: "Other",
  27: "Property Law",
  26: "Property Law",
  25: "Other",
  19: "Civil Law",
  16: "Other",
  12: "Property Law",
  8: "Civil Law",
  4: "Property Law",
};

export function categoryOf(p: Product): Category {
  return p.category ?? CATEGORY_BY_ID[p.id] ?? "Other";
}

export const CATEGORIES: Array<Category | "All"> = [
  "All",
  "Property Law",
  "Civil Law",
  "Other",
];

export function filterByCategory(
  items: Product[],
  category: Category | "All",
): Product[] {
  if (category === "All") return items;
  return items.filter((p) => categoryOf(p) === category);
}

// --------------------------------- Language --------------------------------

export function filterByLanguage(
  items: Product[],
  language: Language | "All",
): Product[] {
  if (language === "All") return items;
  return items.filter((p) => productHasLanguage(p, language));
}

export function productHasLanguage(
  product: Pick<Product, "availableLocales" | "language">,
  language: Language,
): boolean {
  const code = language === "Marathi" ? "mr" : language === "Hindi" ? "hi" : "en";
  return product.availableLocales?.length
    ? product.availableLocales.includes(code)
    : product.language === language;
}

export const LANGUAGES: Array<Language | "All"> = [
  "All",
  "Marathi",
  "Hindi",
  "English",
];

export const LANGUAGE_LABELS: Record<Language | "All", string> = {
  All: "सर्व",
  Marathi: "मराठी",
  Hindi: "हिंदी",
  English: "English",
};

const LANGUAGE_BY_LOCALE: Record<ProductLocale, Language> = {
  mr: "Marathi",
  hi: "Hindi",
  en: "English",
};

const LOCALE_BY_LANGUAGE: Record<Language, ProductLocale> = {
  Marathi: "mr",
  Hindi: "hi",
  English: "en",
};

/**
 * The edition a visitor sees and buys: their site language when the book has
 * it, otherwise the book's own edition (a Hindi-only book stays buyable while
 * the site is in Marathi). Idempotent on already-localized products.
 */
export function editionLocaleFor(
  product: Pick<Product, "availableLocales" | "language">,
  preferred: ProductLocale,
): ProductLocale {
  if (productHasLanguage(product, LANGUAGE_BY_LOCALE[preferred])) return preferred;
  return product.availableLocales?.[0] ?? LOCALE_BY_LANGUAGE[product.language] ?? preferred;
}

/** Applies the buyer's selected edition without losing the full locale map. */
export function localizeProduct<T extends Product>(
  product: T,
  preferred: ProductLocale,
): T {
  const locale = editionLocaleFor(product, preferred);
  const edition = product.localized?.[locale] ?? product.localized?.mr;
  if (!edition) return product;
  return {
    ...product,
    title: edition.title || product.title,
    shortDescription: edition.shortDescription || product.shortDescription,
    description: edition.description || product.description,
    pages: edition.pages || product.pages,
    language: LANGUAGE_BY_LOCALE[locale],
    coverImage: edition.coverImage || product.coverImage,
    galleryImages: edition.galleryImages.length
      ? edition.galleryImages
      : product.galleryImages,
    readerPages: edition.readerPages ?? [],
  };
}

export function localizeSearchItem<T extends SearchItem>(
  product: T,
  preferred: ProductLocale,
): T {
  const locale = editionLocaleFor(product, preferred);
  const edition = product.localized?.[locale] ?? product.localized?.mr;
  if (!edition) return product;
  return {
    ...product,
    title: edition.title || product.title,
    pages: edition.pages || product.pages,
    language: LANGUAGE_BY_LOCALE[locale],
  };
}

// --------------------------------- Search ----------------------------------

export function searchProducts(items: Product[], query: string): Product[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter(
    (p) =>
      p.title.toLowerCase().includes(q) ||
      p.shortDescription.toLowerCase().includes(q),
  );
}

// --------------------------------- Sorting ---------------------------------

export type SortKey = "featured" | "price-asc" | "price-desc" | "pages-desc";

export const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: "featured", label: "Featured" },
  { key: "price-asc", label: "किंमत: कमी → जास्त" },
  { key: "price-desc", label: "किंमत: जास्त → कमी" },
  { key: "pages-desc", label: "सर्वाधिक पाने" },
];

/** The price on the book's card: the printed copy's when its e-book isn't sold. */
const shownPrice = (p: Product) => (ebookOnSale(p.id) ? p.price : PRINT_PRICE);

export function sortProducts(items: Product[], key: SortKey): Product[] {
  const arr = [...items];
  switch (key) {
    case "price-asc":
      return arr.sort((a, b) => shownPrice(a) - shownPrice(b));
    case "price-desc":
      return arr.sort((a, b) => shownPrice(b) - shownPrice(a));
    case "pages-desc":
      return arr.sort((a, b) => b.pages - a.pages);
    default:
      return arr.sort(
        (a, b) => Number(!!b.featured) - Number(!!a.featured) || b.id - a.id,
      );
  }
}

// --------------------------------- Pricing ---------------------------------

export function discountPercent(p: Pick<Product, "mrp" | "price">): number {
  if (!p.mrp || p.mrp <= p.price) return 0;
  return Math.round(((p.mrp - p.price) / p.mrp) * 100);
}
