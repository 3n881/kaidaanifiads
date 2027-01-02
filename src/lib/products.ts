import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getSupabase } from "./supabase/server";
import { ebookOnSale } from "./store-mode";
import { printWording } from "./print-shop-copy";
import { isSupabaseConfigured } from "./supabase/config";
import { categoryOf } from "./catalog";
import {
  ebooks as seedEbooks,
  combos as seedCombos,
  type Product,
  type Category,
  gradientForId,
} from "@/data/catalog";

// Row shape returned by Supabase (snake_case).
// Public catalog columns only — never pdf_path (private storage paths stay
// server-side; the pages are cached and shipped to every visitor).
const PUBLIC_COLUMNS =
  "id, slug, title, short_description, description, mrp, price, pages, language, is_combo, set_size, rating, category, cover_image, gallery_images, available_locales, featured, active, title_mr, title_hi, title_en, short_description_mr, short_description_hi, short_description_en, description_mr, description_hi, description_en, pages_mr, pages_hi, pages_en, cover_image_mr, cover_image_hi, cover_image_en, gallery_images_mr, gallery_images_hi, gallery_images_en, reader_pages_mr, reader_pages_hi, reader_pages_en";
const V4_PUBLIC_COLUMNS =
  "id, slug, title, short_description, description, mrp, price, pages, language, is_combo, set_size, rating, category, cover_image, gallery_images, available_locales, featured, active, title_mr, title_hi, title_en, short_description_mr, short_description_hi, short_description_en, description_mr, description_hi, description_en, pages_mr, pages_hi, pages_en, cover_image_mr, cover_image_hi, cover_image_en, gallery_images_mr, gallery_images_hi, gallery_images_en";
const V3_PUBLIC_COLUMNS =
  "id, slug, title, short_description, description, mrp, price, pages, language, is_combo, set_size, rating, category, cover_image, gallery_images, available_locales, featured, active";
const LEGACY_PUBLIC_COLUMNS =
  "id, slug, title, short_description, description, mrp, price, pages, language, is_combo, set_size, rating, category, cover_image, featured, active";

interface ProductRow {
  id: number;
  slug: string;
  title: string;
  short_description: string | null;
  description: string | null;
  mrp: number;
  price: number;
  pages: number | null;
  language: Product["language"];
  is_combo: boolean;
  set_size: number | null;
  rating: number | string | null;
  category: Category | null;
  cover_image: string | null;
  gallery_images: string[] | null;
  available_locales: Array<"mr" | "hi" | "en"> | null;
  title_mr?: string | null;
  title_hi?: string | null;
  title_en?: string | null;
  short_description_mr?: string | null;
  short_description_hi?: string | null;
  short_description_en?: string | null;
  description_mr?: string | null;
  description_hi?: string | null;
  description_en?: string | null;
  pages_mr?: number | null;
  pages_hi?: number | null;
  pages_en?: number | null;
  cover_image_mr?: string | null;
  cover_image_hi?: string | null;
  cover_image_en?: string | null;
  gallery_images_mr?: string[] | null;
  gallery_images_hi?: string[] | null;
  gallery_images_en?: string[] | null;
  reader_pages_mr?: string[] | null;
  reader_pages_hi?: string[] | null;
  reader_pages_en?: string[] | null;
  featured: boolean | null;
  active: boolean | null;
}

function rowToProduct(r: ProductRow): Product {
  const marathi = {
    title: r.title_mr || r.title,
    shortDescription: r.short_description_mr ?? r.short_description ?? "",
    description: r.description_mr ?? r.description ?? "",
    pages: r.pages_mr ?? r.pages ?? 0,
    coverImage: r.cover_image_mr ?? r.cover_image ?? undefined,
    galleryImages: r.gallery_images_mr ?? r.gallery_images ?? [],
    // Reader pages belong to one edition only — never borrowed from another.
    readerPages: r.reader_pages_mr ?? [],
  };
  const edition = (locale: "hi" | "en") => ({
    title: r[`title_${locale}`] || marathi.title,
    shortDescription:
      r[`short_description_${locale}`] ?? marathi.shortDescription,
    description: r[`description_${locale}`] ?? marathi.description,
    pages: r[`pages_${locale}`] ?? marathi.pages,
    coverImage: r[`cover_image_${locale}`] ?? marathi.coverImage,
    galleryImages: r[`gallery_images_${locale}`] ?? marathi.galleryImages,
    readerPages: r[`reader_pages_${locale}`] ?? [],
  });
  return {
    id: r.id,
    slug: r.slug,
    title: marathi.title,
    shortDescription: marathi.shortDescription,
    description: marathi.description,
    mrp: r.mrp,
    price: r.price,
    pages: marathi.pages,
    language: r.language,
    isCombo: r.is_combo,
    setSize: r.set_size ?? undefined,
    rating: Number(r.rating) || 4.8,
    category: r.category ?? "Other",
    cover: gradientForId(r.id),
    coverImage: marathi.coverImage,
    galleryImages: marathi.galleryImages,
    availableLocales: r.available_locales ?? [],
    localized: { mr: marathi, hi: edition("hi"), en: edition("en") },
    featured: Boolean(r.featured),
    active: r.active ?? true,
  };
}

// ---------------------------------------------------------------------------
// The full active catalog, cached two ways:
// - across requests: Next's data cache for 5 min, tag CATALOG_TAG. Pages that
//   are rendered per request (/order, the dashboard) used to query Supabase on
//   every visit just for the header search box (k6 "Server direct", 11 Oct).
//   Admin saves call updateTag(CATALOG_TAG) so an edit shows at once; changes
//   made outside the app (scripts) appear within 5 min, like the ISR pages.
// - within one request: React cache() — one lookup for layout + page + related.
// ---------------------------------------------------------------------------
export const CATALOG_TAG = "products";

async function fetchCatalogFromSupabase(): Promise<Product[]> {
  const supabase = getSupabase();
  const current = await supabase
    .from("products")
    .select(PUBLIC_COLUMNS)
    .eq("active", true)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: false });
  // Keep the catalogue online while migrations 003/004/007 are being applied.
  if (current.error?.code === "42703") {
    const v4 = await supabase
      .from("products")
      .select(V4_PUBLIC_COLUMNS)
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: false });
    if (!v4.error) {
      return (v4.data as unknown as ProductRow[]).map(rowToProduct);
    }
    const v3 = await supabase
      .from("products")
      .select(V3_PUBLIC_COLUMNS)
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: false });
    if (!v3.error) {
      return (v3.data as unknown as ProductRow[]).map(rowToProduct);
    }
    const legacy = await supabase
      .from("products")
      .select(LEGACY_PUBLIC_COLUMNS)
      .eq("active", true)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: false });
    if (legacy.error) throw legacy.error;
    return (legacy.data as unknown as ProductRow[]).map(rowToProduct);
  }
  if (current.error) throw current.error;
  return (current.data as unknown as ProductRow[]).map(rowToProduct);
}

// Errors are thrown, never cached — a failed read is retried next request.
const loadFromSupabase = cache(
  unstable_cache(fetchCatalogFromSupabase, ["public-catalog-v1"], {
    revalidate: 300,
    tags: [CATALOG_TAG],
  }),
);

/** Books sold only in print (store-mode.ts): descriptions written for the e-book read as a printed book. */
function inPrintWords(product: Product): Product {
  const words = <T extends { shortDescription: string; description: string }>(edition: T): T => ({
    ...edition,
    shortDescription: printWording(edition.shortDescription),
    description: printWording(edition.description),
  });
  const { localized } = product;
  return {
    ...words(product),
    localized: localized && Object.fromEntries(Object.entries(localized).map(([locale, edition]) => [locale, edition && words(edition)])),
  } as Product;
}

/**
 * Loads the catalog. Uses LIVE Supabase whenever it's configured; before keys
 * are added it falls back to the local seed (which makes ZERO DB calls, so it
 * never uses your Supabase credits). Once `.env.local` has your keys, only the
 * live database is used.
 */
async function loadCatalog(): Promise<Product[]> {
  if (!isSupabaseConfigured) return [...seedEbooks, ...seedCombos];
  const catalog = await loadFromSupabase();
  // Outside the cached read, so the stored catalog never depends on the list.
  return catalog.map((product) => (ebookOnSale(product.id) ? product : inPrintWords(product)));
}

// --------------------------------- Reads -----------------------------------

export async function getAllProducts(): Promise<Product[]> {
  return loadCatalog();
}

export async function getEbooks(): Promise<Product[]> {
  return (await loadCatalog()).filter((p) => !p.isCombo);
}

export async function getCombos(): Promise<Product[]> {
  return (await loadCatalog()).filter((p) => p.isCombo);
}

export async function getFeaturedEbooks(): Promise<Product[]> {
  const list = await getEbooks();
  const featured = list.filter((p) => p.featured);
  return featured.length ? featured : list;
}

export async function getFeaturedCombos(): Promise<Product[]> {
  const list = await getCombos();
  const featured = list.filter((p) => p.featured);
  return featured.length ? featured : list;
}

export async function getProductBySlug(
  slug: string,
): Promise<Product | undefined> {
  return (await loadCatalog()).find((p) => p.slug === slug);
}

export async function getEbookBySlug(
  slug: string,
): Promise<Product | undefined> {
  return (await getEbooks()).find((p) => p.slug === slug);
}

export async function getComboBySlug(
  slug: string,
): Promise<Product | undefined> {
  return (await getCombos()).find((p) => p.slug === slug);
}

/** A book or set and everything linked to it through combo_items — the sets
 *  holding its books and those sets' books: the choices of the offer picker on
 *  its page (client, 28 Oct). Visible products only. `members` = the book ids
 *  of each set. Empty when the product is not linked to anything. */
export async function getProductFamily(
  product: Product,
): Promise<{ items: Product[]; members: Record<number, number[]> }> {
  const none = { items: [], members: {} };
  if (!isSupabaseConfigured) return none;
  const { data, error } = await getSupabase().from("combo_items").select("combo_id, product_id");
  if (error || !data?.length) return none;
  const catalog = new Map((await loadCatalog()).map((p) => [p.id, p]));
  const links = data
    .map((l) => ({ combo: Number(l.combo_id), book: Number(l.product_id) }))
    .filter((l) => catalog.has(l.combo) && catalog.has(l.book));
  const books = product.isCombo ? links.filter((l) => l.combo === product.id).map((l) => l.book) : [product.id];
  const comboIds = new Set(links.filter((l) => books.includes(l.book)).map((l) => l.combo));
  if (!comboIds.size) return none;
  const members: Record<number, number[]> = {};
  for (const l of links) if (comboIds.has(l.combo)) (members[l.combo] ??= []).push(l.book);
  for (const list of Object.values(members)) list.sort((a, b) => a - b);
  const ids = [...new Set(Object.values(members).flat())].sort((a, b) => a - b);
  const items = [...ids, ...[...comboIds].sort((a, b) => a - b)].map((id) => catalog.get(id)!);
  return { items, members };
}

/** Related products for a detail page: every other title (ebooks and
 *  combos, as on the previous site), same category first. */
export async function getRelated(
  product: Product,
  limit = 8,
): Promise<Product[]> {
  const pool = (await loadCatalog()).filter((p) => p.id !== product.id);
  const cat = categoryOf(product);
  const sameCat = pool.filter((p) => categoryOf(p) === cat);
  const rest = pool.filter((p) => categoryOf(p) !== cat);
  return [...sameCat, ...rest].slice(0, limit);
}
