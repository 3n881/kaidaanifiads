import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";

export const metadata: Metadata = { title: "Refund Policy" };

export default function Page() {
  return (
    <PolicyPage
      title={{ mr: "परतावा धोरण (Refund Policy)", hi: "रिफंड नीति (Refund Policy)", en: "Refund Policy" }}
      intro="Please read this policy before purchasing. The rules are different for ebooks (PDF) and for printed books."
      sections={[
        {
          heading: "1. Ebooks (PDF) — No Refund After Download",
          body: [
            "Because our ebooks are digital PDF files that are delivered instantly, once the ebook link has been delivered and/or the PDF has been downloaded, the purchase is non-refundable.",
          ],
        },
        {
          heading: "2. Ebooks — When a Refund May Apply",
          body: [
            "If you were charged but did not receive your ebook link within 24 hours, or you were charged more than once for the same order due to a technical error, you are eligible for a full refund of the affected amount.",
          ],
        },
        {
          heading: "3. Printed Books — Damaged, Wrong or Incomplete",
          body: [
            "If your printed book arrives damaged, is the wrong book, or has missing pages or books, contact us within 7 days of delivery with your order number (it starts with P-) and a photo of the book and the packet. We will send a free replacement. If a replacement is not possible, we will refund the full amount you paid.",
            "Printed books cannot be returned or refunded for other reasons, such as a change of mind.",
          ],
        },
        {
          heading: "4. How to Request a Refund",
          body: [
            "Contact us on WhatsApp or email. For an ebook, send your Razorpay payment reference within 7 days of the transaction. For a printed book, send your order number within 7 days of delivery. Refunds for orders paid by Cash on Delivery are sent to your bank account or UPI ID. Approved refunds of online payments are processed to the original payment method within 5–7 business days.",
          ],
        },
      ]}
    />
  );
}
