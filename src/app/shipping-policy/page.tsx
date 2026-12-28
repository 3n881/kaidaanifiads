import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";
import { COD_FEE } from "@/lib/print-copy";

export const metadata: Metadata = { title: "Delivery Policy" };

export default function Page() {
  return (
    <PolicyPage
      title={{ mr: "वितरण धोरण (Delivery / Shipping Policy)", hi: "डिलीवरी नीति (Delivery / Shipping Policy)", en: "Delivery / Shipping Policy" }}
      intro="We sell ebooks (PDF), which are delivered online, and printed books, which are delivered to your address in India."
      sections={[
        {
          heading: "1. Ebooks (PDF)",
          body: [
            "Immediately after successful payment, the website displays the download link and attempts to start the download automatically. No account is required. The ebook PDF is also sent on WhatsApp to the mobile number entered during payment, and the purchase stays available on the same device through ‘माझी पुस्तके (My Books)’.",
          ],
        },
        {
          heading: "2. Ebook Delivery Time",
          body: [
            "Delivery is instant in most cases, with no delivery charge. If you do not receive your link within 24 hours, contact our support team and we will resend it promptly.",
          ],
        },
        {
          heading: "3. Printed Books",
          body: [
            "Printed books are sent by post or courier to the address you enter at checkout, anywhere in India. Delivery usually takes about 5–7 days after the order; remote areas can take longer. We may call or message you to confirm a Cash on Delivery order before sending it.",
            "When your book is dispatched, we send an update on WhatsApp with the courier and tracking number, where available.",
          ],
        },
        {
          heading: "4. Delivery Charges for Printed Books",
          body: [
            `Paid online: free delivery (online payment is available for selected printed books). Cash on Delivery: ₹${COD_FEE} delivery charge, included in the total shown at checkout. You pay the courier when the book arrives.`,
          ],
        },
        {
          heading: "5. Delivery Problems",
          body: [
            "Please enter a complete address with PIN code and a working mobile number. If your printed book has not arrived within 10 days, contact us with your order number and we will check it with the courier. If it arrives damaged, wrong or incomplete, see our Refund Policy.",
          ],
        },
      ]}
    />
  );
}
