import type { Metadata } from "next";
import ConsultationBooking from "@/components/ConsultationBooking";
import { getAllProducts } from "@/lib/products";
import { isTopic, topicForBook } from "@/lib/consult-copy";

export const metadata: Metadata = {
  title: "कायदेशीर सल्ला · Legal advice",
  description: "कायदेशीर सल्ला हवा आहे? तुमची माहिती भरा — आमची टीम तुम्हाला कॉल करेल. जमीन, वारसा, RTI, विवाह, ग्रामपंचायत व इतर प्रश्न.",
};

/**
 * Legal-advice request (free to send since 1 Dec; team calls). ?book=<id> opens on that book's
 * topic ("you bought X"); ?topic=<key> picks a topic; otherwise the buyer chooses.
 */
export default async function ConsultationPage({ searchParams }: PageProps<"/consultation">) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k]) ?? "";
  const bookId = Number(one("book")) || null;
  let bookTitle: string | null = null;
  if (bookId) {
    try {
      const book = (await getAllProducts()).find((p) => p.id === bookId);
      bookTitle = book?.title ?? null;
    } catch {
      bookTitle = null;
    }
  }
  const topicParam = one("topic");
  const initialTopic = isTopic(topicParam) ? topicParam : topicForBook(bookTitle ? bookId : null);
  return <ConsultationBooking initialTopic={initialTopic} bookId={bookTitle ? bookId : null} bookTitle={bookTitle} />;
}
