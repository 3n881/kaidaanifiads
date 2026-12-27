import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PrintedLanding from "@/components/PrintedLanding";
import { getProductBySlug } from "@/lib/products";
import { PRINT_PRICE, printOnlineAllowed } from "@/lib/print-copy";

// Same for every visitor, cached like a book page.
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<"/printed/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product || !printOnlineAllowed(product.id)) return { title: "छापील पुस्तक", robots: { index: false, follow: false } };
  const title = `📦 छापील पुस्तक घरपोच · ${product.title}`;
  const description = `छापील पुस्तक ₹${PRINT_PRICE} · 5–7 दिवसांत घरपोच · ऑनलाइन पेमेंट किंवा कॅश ऑन डिलिव्हरी`;
  return {
    title,
    description,
    // Direct link only (ads / WhatsApp): not in search results.
    robots: { index: false, follow: false },
    // WhatsApp / Facebook link preview: the book's cover.
    openGraph: { title, description, images: product.coverImage ? [{ url: product.coverImage }] : undefined },
  };
}

/**
 * Printed-only page (owner, 19 Dec): /printed/<slug> for the books whose printed
 * copy can be paid online (ONLINE_PRINT_BOOK_IDS: #16 RTI, #32 Grampanchayat, #4 मालमत्ता वाटप).
 * Any other book → 404.
 */
export default async function PrintedPage({ params }: PageProps<"/printed/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product || !printOnlineAllowed(product.id)) notFound();
  return <PrintedLanding product={product} />;
}
