import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";

export const metadata: Metadata = { title: "Cancellation Policy" };

export default function Page() {
  return (
    <PolicyPage
      title={{ mr: "रद्द करण्याचे धोरण (Cancellation Policy)", hi: "रद्दीकरण नीति (Cancellation Policy)", en: "Cancellation Policy" }}
      intro="This policy explains when an order can be cancelled."
      sections={[
        {
          heading: "1. Ebooks (PDF)",
          body: [
            "Our ebooks are delivered instantly after successful payment. Because delivery is immediate and digital, orders cannot be cancelled once the download link has been sent.",
          ],
        },
        {
          heading: "2. Printed Books",
          body: [
            "You can cancel a printed book order free of charge until it is dispatched. Message us on WhatsApp or call us with your order number (it starts with P-). If you had paid online, the full amount is refunded to the original payment method within 5–7 business days.",
            "Once the book has been dispatched, the order can no longer be cancelled. If it arrives damaged, wrong or incomplete, see our Refund Policy.",
          ],
        },
        {
          heading: "3. Failed or Pending Payments",
          body: [
            "If a payment fails or remains pending, the order is not confirmed and no amount is captured. Any amount debited for a failed transaction is automatically reversed by your bank/gateway, typically within 5–7 business days.",
          ],
        },
        {
          heading: "4. Need Help?",
          body: [
            "For any cancellation query, contact our support team on WhatsApp or email with your order number or transaction details.",
          ],
        },
      ]}
    />
  );
}
