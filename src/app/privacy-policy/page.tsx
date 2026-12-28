import type { Metadata } from "next";
import PolicyPage from "@/components/PolicyPage";
import { SITE } from "@/data/catalog";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Page() {
  return (
    <PolicyPage
      title={{ mr: "गोपनीयता धोरण (Privacy Policy)", hi: "गोपनीयता नीति (Privacy Policy)", en: "Privacy Policy" }}
      intro={`We respect your privacy. This policy explains what information ${SITE.company} collects when you use this website or buy our ebooks and printed books, and how we use it.`}
      sections={[
        {
          heading: "1. Information We Collect",
          body: [
            "You can purchase without creating an account. When you press Buy, we ask for your name and your WhatsApp number before the payment window opens; we store them with your order to send the ebook to that WhatsApp number, to provide My Books access and to support your order. We pass the same number to Razorpay so you do not have to type it again. Your name and number are also remembered on your own device to fill in the form next time. Payment is processed by Razorpay; we do not store your card, UPI or bank details.",
            "For a printed book we also ask for your delivery address (house, area, city, district, state and PIN code). If you ask our team to call you about legal advice, we store what you enter in that form: your name, mobile number, district, your question and your preferred time and language.",
          ],
        },
        {
          heading: "2. How We Use Your Information",
          body: [
            "Your name and WhatsApp number are used solely to deliver the purchased ebook on WhatsApp, to send payment reminders if you start a payment and it does not complete (for example, if you close the payment window), to provide purchase recovery through My Books, and to offer order support. We send only order-related messages unless you separately consent to marketing.",
            "For printed books, your name, address and number are used to deliver the book, to call or message you to confirm the order, and to send order and dispatch updates on WhatsApp. Details from the legal advice form are used only so our team can contact you about your request.",
            "Offers and new books on WhatsApp: the Buy form says, above the Continue button, that by continuing you accept our Terms and this Privacy Policy and receive the ebook, order messages and news about offers and new books on WhatsApp. We store your number, the book you were viewing, your language and the time and wording of your consent. We send at most a few messages a month. Reply STOP on WhatsApp, or contact us, to stop them at any time; we then stop messaging you and keep only a record that you opted out.",
          ],
        },
        {
          heading: "3. Sharing of Information",
          body: [
            "We do not sell or rent your personal information. We share it only with service providers that help us operate — such as the payment gateway (Razorpay) the WhatsApp delivery provider (Interakt), and the post or courier company that delivers a printed book — strictly to fulfil your order, and with Meta for measuring our posts and ads (see section 4).",
          ],
        },
        {
          heading: "4. Cookies and Ad Measurement (Meta Pixel)",
          body: [
            "We use the Meta (Facebook/Instagram) Pixel to measure how our Instagram and Facebook posts and ads perform. It uses cookies and tells Meta which of our pages you open, which book you view, when you start a payment and when a purchase completes or a Cash on Delivery order is placed (book, price and an order number). The Pixel does not run on the order page, My Books or our admin pages. When a purchase completes, our server also reports it to Meta (Conversions API) so it is counted even if your browser blocks the Pixel: the book, price and order number, your mobile number, e-mail, first name and, for printed books, city and PIN code only in scrambled (hashed) form, and Meta's cookie IDs, your browser type and IP address from when you pressed Buy — we delete the browser type and IP address right after sending. We never send Meta your full name or address in readable form, your payment details or your private download link. Meta processes this information under its own privacy policy. You can limit this through your browser (clear or block cookies) or your Facebook/Instagram ad settings.",
          ],
        },
        {
          heading: "5. Our Own Visit Statistics",
          body: [
            "To see which of our posts and ads bring visitors and where people stop before paying, our own website keeps simple visit statistics, stored only with us (not shared with anyone). Your browser keeps a random ID in its local storage, and we record the steps of a visit: the page you landed on, the books you view, when you tap Buy, fill in the form and open the payment window, together with how you arrived — the campaign tags in the link (utm), whether you came from a Facebook/Instagram ad, and the website that linked to us. When you buy, the same random visit ID and campaign tags are saved with your order so we can tell which post or ad led to the sale. These statistics contain no name, phone number, IP address or anything you type, and they are not recorded on the order page, My Books or our admin pages. You can clear them at any time by clearing your browser's site data.",
          ],
        },
        {
          heading: "6. Data Security",
          body: [
            "We take reasonable technical and organisational measures to protect your information. No method of transmission over the Internet is 100% secure.",
          ],
        },
        {
          heading: "7. Your Rights",
          body: [
            "You may request access to, correction of, or deletion of your personal data at any time by contacting us (see our Data Deletion policy).",
          ],
        },
      ]}
    />
  );
}
