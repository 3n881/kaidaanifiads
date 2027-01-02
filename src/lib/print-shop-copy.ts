// CLIENT-SAFE: texts for the books sold only as the printed copy
// (the "E-book" switch in Dashboard → Products, src/lib/store-mode.ts). No ₹50 / ₹449 here: checkout only.
import type { Locale } from "./i18n";

type Faq = Array<{ q: string; a: string }>;

export const PRINT_SHOP_COPY: Record<Locale, {
  card: string;
  badge: string;
  noPdf: string;
  faq: (payOnline: boolean) => Faq;
}> = {
  mr: {
    card: "ऑर्डर करा",
    badge: "छापील पुस्तक",
    noPdf: "नाही, ही फक्त छापील प्रत आहे.",
    faq: (payOnline) => [
      { q: "हे पुस्तक मला कसे मिळेल?", a: "हे छापील पुस्तक आहे. ऑर्डर करताना तुमचा पत्ता भरा — साधारण 5 ते 7 दिवसांत पुस्तक घरपोच मिळते." },
      payOnline
        ? { q: "पेमेंट कसे करायचे?", a: "ऑनलाइन (UPI, GPay, PhonePe, Paytm, कार्ड — Razorpay द्वारे सुरक्षित, डिलिव्हरी मोफत) किंवा कॅश ऑन डिलिव्हरी — पुस्तक हातात आल्यावर रोख पैसे द्या." }
        : { q: "पेमेंट कसे करायचे?", a: "कॅश ऑन डिलिव्हरी — आधी पैसे द्यायची गरज नाही. पुस्तक हातात आल्यावर कुरिअरवाल्याला रोख पैसे द्या." },
      { q: "सोबत PDF मिळेल का?", a: "नाही, ही फक्त छापील प्रत आहे." },
      { q: "हे पुस्तक कायदेशीर सल्ला देते का?", a: "नाही. हे पुस्तक केवळ संदर्भ आणि शैक्षणिक उद्देशाने आहे. हा कोणत्याही प्रकारचा कायदेशीर सल्ला (Legal Advice) नाही. तुमच्या विशिष्ट कायदेशीर समस्येसाठी नेहमी तज्ञ वकिलाचा सल्ला घ्या." },
    ],
  },
  hi: {
    card: "ऑर्डर करें",
    badge: "छपी किताब",
    noPdf: "नहीं, यह केवल छपी प्रति है।",
    faq: (payOnline) => [
      { q: "यह किताब मुझे कैसे मिलेगी?", a: "यह छपी हुई किताब है। ऑर्डर करते समय अपना पता भरें — लगभग 5 से 7 दिनों में किताब घर पर मिल जाती है।" },
      payOnline
        ? { q: "भुगतान कैसे करें?", a: "ऑनलाइन (UPI, GPay, PhonePe, Paytm, कार्ड — Razorpay द्वारा सुरक्षित, डिलीवरी मुफ्त) या कैश ऑन डिलीवरी — किताब हाथ में आने पर नकद दें।" }
        : { q: "भुगतान कैसे करें?", a: "कैश ऑन डिलीवरी — पहले पैसे देने की ज़रूरत नहीं। किताब हाथ में आने पर कूरियर वाले को नकद दें।" },
      { q: "क्या साथ में PDF मिलेगी?", a: "नहीं, यह केवल छपी प्रति है।" },
      { q: "क्या यह पुस्तक कानूनी सलाह देती है?", a: "नहीं। यह पुस्तक केवल संदर्भ और शैक्षणिक उद्देश्य के लिए है। यह किसी भी प्रकार की कानूनी सलाह (Legal Advice) नहीं है। अपनी विशेष कानूनी समस्या के लिए हमेशा किसी योग्य वकील की सलाह लें।" },
    ],
  },
  en: {
    card: "Order now",
    badge: "Printed book",
    noPdf: "No, this is the printed copy only.",
    faq: (payOnline) => [
      { q: "How will I get this book?", a: "This is a printed book. Enter your address when you order — it usually reaches your home in 5 to 7 days." },
      payOnline
        ? { q: "How do I pay?", a: "Online (UPI, Google Pay, PhonePe, Paytm, card — secured by Razorpay, free delivery) or Cash on Delivery — pay in cash when the book arrives." }
        : { q: "How do I pay?", a: "Cash on Delivery — nothing to pay in advance. Pay the courier in cash when the book arrives." },
      { q: "Do I also get the PDF?", a: "No, this is the printed copy only." },
      { q: "Does this book give legal advice?", a: "No. This book is for reference and education only. It is not legal advice of any kind. Always consult a qualified advocate for your specific legal problem." },
    ],
  },
};

/**
 * A few book descriptions (written for the e-book) say "PDF" or "ई-बुक". While a
 * book is sold only in print they are shown in printed-book words; the stored text stays.
 */
export const printWording = (text: string) =>
  text
    .replace(/एकाच PDF मध्ये/g, "एकाच छापील संचात")
    .replace(/ई-बुक/g, "पुस्तक");
