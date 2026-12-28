import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";
import { SITE } from "@/data/catalog";

export const metadata: Metadata = { title: "Data Deletion" };

export default function Page() {
  return (
    <PolicyPage
      title={{ mr: "माहिती हटवण्याचे धोरण (Data Deletion Policy)", hi: "डेटा हटाने की नीति (Data Deletion Policy)", en: "Data Deletion Policy" }}
      intro="You have the right to request deletion of the personal data we hold about you."
      sections={[
        {
          heading: "1. What Data We Hold",
          body: [
            "Every order creates a record with your name, mobile / WhatsApp number and what you bought. Printed book orders also hold your delivery address. If you asked for a call about legal advice, we hold the details you entered in that form.",
          ],
        },
        {
          heading: "2. How to Request Deletion",
          body: [
            `Email us at ${SITE.email} with your payment reference, or message us from the WhatsApp number you provided, using the subject ‘Data Deletion Request’. We will verify the request and delete eligible personal data within 30 days.`,
          ],
        },
        {
          heading: "3. What Happens After Deletion",
          body: [
            "Once deleted, you will lose access to your past purchases on the ‘My Books’ page. We may retain minimal transaction records where required by law (e.g. for tax/accounting).",
          ],
        },
      ]}
    />
  );
}
