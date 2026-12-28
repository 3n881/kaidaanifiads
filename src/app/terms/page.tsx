import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";
import { SITE } from "@/data/catalog";
import { COD_FEE } from "@/lib/print-copy";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default function Page() {
  return (
    <PolicyPage
      title={{ mr: "नियम आणि अटी (Terms & Conditions)", hi: "नियम और शर्तें (Terms & Conditions)", en: "Terms & Conditions" }}
      intro={`This website is owned and operated by ${SITE.company}. By using it, or by buying an ebook or a printed book, you agree to the following terms.`}
      sections={[
        {
          heading: "1. Our Products",
          body: [
            "Ebooks (PDF): after successful payment, a download link is displayed immediately, and the ebook PDF is also sent on WhatsApp to the mobile number entered during payment. No printed copy is included with an ebook.",
            "Printed books: a printed copy is delivered to the address you enter, anywhere in India. No PDF is included with a printed book. The book page and the checkout show clearly which of the two you are ordering.",
          ],
        },
        {
          heading: "2. Educational Purpose Only",
          body: [
            "The content is provided for educational and informational purposes only. It does not constitute legal advice and does not create an attorney-client relationship. Consult a qualified advocate for advice on your specific situation.",
          ],
        },
        {
          heading: "3. Licence & Usage",
          body: [
            "Your purchase of an ebook grants you a personal, non-transferable licence to read it. Reselling, redistributing, reproducing or publicly sharing the PDF is strictly prohibited. Printed books may not be copied, scanned or reprinted.",
          ],
        },
        {
          heading: "4. Pricing",
          body: [
            "All prices are listed in Indian Rupees (₹) and are inclusive of applicable taxes. Discounted offers are for a limited period and may change without notice.",
            `Online payments are processed securely by Razorpay. Printed books can be ordered with Cash on Delivery for an extra delivery charge of ₹${COD_FEE}; for selected printed books you can also pay online, with free delivery. The total is always shown before you place the order.`,
          ],
        },
        {
          heading: "5. Delivery, Cancellation and Refunds",
          body: [
            "See our Delivery Policy, Cancellation Policy and Refund Policy. They are part of these terms.",
          ],
        },
        {
          heading: "6. Limitation of Liability",
          body: [
            "We are not liable for any loss or damage arising from reliance on the information in our books. Use of the material is at your own discretion.",
          ],
        },
      ]}
    />
  );
}
