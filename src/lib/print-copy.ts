// CLIENT-SAFE: the printed-book option (client, 26 Nov): every book can also
// be ordered as a printed copy for home delivery. Cash on Delivery only (client,
// 28 Nov): ₹399 book + ₹50 delivery = ₹449, paid in cash when the book arrives.
// (Online payment was offered 26–28 Nov; the code path stays, switched off.)
// Printed copy only (no PDF).
import type { Locale } from "./i18n";

export const PRINT_PRICE = 399;
export const COD_FEE = 50;
export type PrintPayment = "online" | "cod";
export const printTotal = (payment: PrintPayment) => PRINT_PRICE + (payment === "cod" ? COD_FEE : 0);

// Books whose printed copy can ALSO be paid online (₹399, free delivery) — client, 6 Dec:
// #16 RTI ब्रह्मास्त्र 3-in-1; 12 Dec: + #32 ग्रामपंचायत संपूर्ण कॉम्बो (3 Book Set).
// Every other printed book stays Cash on Delivery only.
// The server checks this list too, so a browser can't pick online for another book.
// 27 Dec: + #4 मालमत्ता, वाटप व कायदेशीर हक्क (3 Books Set).
// A book here gets: online ₹399 on its printed checkout, the /printed/<slug> page,
// and the "delivery in 5–7 days" WhatsApp confirmation (print-messages.ts).
export const ONLINE_PRINT_BOOK_IDS: readonly number[] = [4, 16, 32];
// Printed edition with a different page count than the e-book PDF (client, 27 Dec:
// #4's printed books are the new 102 + 120 + 115 pages; its PDF is still the old 149).
const PRINT_PAGES: Readonly<Record<number, number>> = { 4: 337 };
export const printPages = (product: { id: number; pages: number }) => PRINT_PAGES[product.id] ?? product.pages;
export const printOnlineAllowed = (productId: number) => ONLINE_PRINT_BOOK_IDS.includes(productId);

export const PRINT_COPY: Record<Locale, {
  // book page
  formatTitle: string;
  ebook: string;
  ebookNote: string;
  print: string;
  printNote: string;
  printBadge: string;
  printOrder: (price: number) => string;
  printOrderShort: string;
  printNotice: string;
  payOnDelivery: string;
  printNoticeBoth: string;
  payBoth: string;
  priceBreakdown: (book: number, fee: number) => string;
  codOnlyTitle: string;
  codOnlyNote: (total: number) => string;
  // checkout page
  pageTitle: string;
  back: string;
  steps: [string, string, string];
  printedCopy: string;
  addressTitle: string;
  name: string;
  namePlaceholder: string;
  phone: string;
  phoneHint: string;
  phonePlaceholder: string;
  house: string;
  housePlaceholder: string;
  area: string;
  areaPlaceholder: string;
  landmark: string;
  landmarkPlaceholder: string;
  optional: string;
  pincode: string;
  city: string;
  cityPlaceholder: string;
  district: string;
  districtPlaceholder: string;
  state: string;
  paymentTitle: string;
  online: string;
  onlineNote: string;
  recommended: string;
  cod: string;
  codNote: (fee: number) => string;
  summaryTitle: string;
  bookLine: string;
  delivery: string;
  free: string;
  codFee: string;
  total: string;
  payOnline: (total: number) => string;
  placeCod: (total: number) => string;
  deliveryTime: string;
  agree: string;
  terms: string;
  privacy: string;
  errors: {
    name: string;
    phone: string;
    house: string;
    area: string;
    pincode: string;
    city: string;
    district: string;
    state: string;
    first: string;
  };
  // after ordering
  doneTitle: string;
  doneOnline: string;
  /** Books without the automatic WhatsApp confirmation: the team contacts the buyer. */
  doneCod: () => string;
  orderNo: string;
  shipTo: string;
  whatsappUpdate: string;
  /** Order placed, clear enough that nobody orders again (owner, 28 Dec). */
  arrives: string;
  arrivesNote: string;
  codCash: (total: number) => string;
  paidOnline: (total: number) => string;
  noRepeat: string;
  whatsappConfirm: string;
  alreadyTitle: string;
  alreadyNote: (date: string) => string;
  orderAnother: string;
  continueShopping: string;
  busy: string;
  payNotDone: string;
  payFailed: string;
  // the choice after the address (books that can be paid online)
  choosePay: string;
  payNow: string;
  changeAddress: string;
}> = {
  mr: {
    formatTitle: "पुस्तक कसे हवे?",
    ebook: "ई-बुक (PDF)",
    ebookNote: "लगेच WhatsApp वर",
    print: "छापील पुस्तक",
    printNote: "घरपोच · कॅश ऑन डिलिव्हरी",
    printBadge: "नवीन",
    printOrder: (price) => `छापील पुस्तक मागवा · ₹${price}`,
    printOrderShort: "छापील पुस्तक मागवा",
    printNotice: "📦 छापील पुस्तक तुमच्या पत्त्यावर पाठवले जाईल · फक्त कॅश ऑन डिलिव्हरी: पुस्तक हातात आल्यावर पैसे द्या. ऑर्डर कन्फर्म करण्यासाठी आम्ही तुम्हाला कॉल किंवा मेसेज करू.",
    payOnDelivery: "कॅश ऑन डिलिव्हरी · पुस्तक हातात आल्यावर पैसे द्या",
    printNoticeBoth: "📦 छापील पुस्तक तुमच्या पत्त्यावर पाठवले जाईल · ऑनलाइन पेमेंट (डिलिव्हरी मोफत) किंवा कॅश ऑन डिलिव्हरी — तुम्ही निवडा.",
    payBoth: "ऑनलाइन पेमेंट किंवा कॅश ऑन डिलिव्हरी",
    priceBreakdown: (book, fee) => `पुस्तक ₹${book} + डिलिव्हरी ₹${fee} · कॅश ऑन डिलिव्हरी`,
    codOnlyTitle: "पेमेंट: कॅश ऑन डिलिव्हरी (COD)",
    codOnlyNote: (total) => `तुमची ऑर्डर कन्फर्म करण्यासाठी आम्ही तुम्हाला कॉल किंवा मेसेज करू. पुस्तक हातात आल्यावर कुरिअरवाल्याला ₹${total} रोख द्या.`,
    pageTitle: "छापील पुस्तक ऑर्डर",
    back: "पुस्तकाकडे परत",
    steps: ["पत्ता", "पेमेंट", "ऑर्डर"],
    printedCopy: "छापील प्रत · घरपोच",
    addressTitle: "डिलिव्हरीचा पत्ता",
    name: "पूर्ण नाव",
    namePlaceholder: "उदा. राहुल पाटील",
    phone: "मोबाईल / WhatsApp नंबर",
    phoneHint: "डिलिव्हरीसाठी कुरिअरवाला याच नंबरवर फोन करेल",
    phonePlaceholder: "10 अंकी नंबर",
    house: "घर / फ्लॅट नंबर, इमारत",
    housePlaceholder: "उदा. घर नं. 12, साई अपार्टमेंट",
    area: "रस्ता / परिसर / गाव",
    areaPlaceholder: "उदा. शिवाजी नगर, मु. पो. वडगाव",
    landmark: "जवळची खूण",
    landmarkPlaceholder: "उदा. ग्रामपंचायत कार्यालयाजवळ",
    optional: "ऐच्छिक",
    pincode: "पिनकोड",
    city: "शहर / तालुका",
    cityPlaceholder: "उदा. बारामती",
    district: "जिल्हा",
    districtPlaceholder: "उदा. पुणे",
    state: "राज्य",
    paymentTitle: "पेमेंट कसे करणार?",
    online: "ऑनलाइन पेमेंट",
    onlineNote: "UPI / GPay / PhonePe / Card · डिलिव्हरी मोफत",
    recommended: "शिफारस",
    cod: "कॅश ऑन डिलिव्हरी (COD)",
    codNote: (fee) => `पुस्तक हातात आल्यावर रोख द्या · डिलिव्हरी शुल्क ₹${fee}`,
    summaryTitle: "ऑर्डरचा सारांश",
    bookLine: "छापील पुस्तक",
    delivery: "डिलिव्हरी",
    free: "मोफत",
    codFee: "डिलिव्हरी शुल्क (COD)",
    total: "एकूण",
    payOnline: (total) => `ऑर्डर करा · ₹${total} पेमेंट करा`,
    placeCod: (total) => `ऑर्डर कन्फर्म करा · ₹${total} (COD)`,
    deliveryTime: "🚚 ऑर्डरनंतर साधारण 5–7 दिवसांत डिलिव्हरी",
    agree: "पुढे गेल्यास अटी व गोपनीयता धोरण लागू.",
    terms: "अटी",
    privacy: "गोपनीयता धोरण",
    errors: {
      name: "कृपया योग्य नाव लिहा — फक्त अक्षरे, किमान 2.",
      phone: "कृपया योग्य 10 अंकी मोबाईल नंबर टाका.",
      house: "घर / फ्लॅट नंबर किंवा इमारत लिहा.",
      area: "रस्ता / परिसर / गाव लिहा.",
      pincode: "6 अंकी योग्य पिनकोड टाका.",
      city: "शहर / तालुका लिहा.",
      district: "जिल्हा लिहा.",
      state: "राज्य निवडा.",
      first: "लाल रंगातील माहिती तपासा.",
    },
    doneTitle: "अभिनंदन! तुमची ऑर्डर झाली 🎉",
    arrives: "5 ते 7 दिवसांत",
    arrivesNote: "पुस्तक तुमच्या घरी पोहोचेल",
    codCash: (total) => `पुस्तक हातात आल्यावर ₹${total} रोख द्या`,
    paidOnline: (total) => `₹${total} ऑनलाइन भरले, आता काहीही द्यायचे नाही`,
    noRepeat: "ऑर्डर नोंदवली आहे. पुन्हा ऑर्डर करण्याची गरज नाही.",
    whatsappConfirm: "ऑर्डरची माहिती तुमच्या WhatsApp वर पाठवत आहोत. पुस्तक पाठवल्यावरही तिथेच कळवू.",
    alreadyTitle: "हे पुस्तक तुम्ही आधीच ऑर्डर केले आहे ✅",
    alreadyNote: (date) => `तुमची ऑर्डर ${date} रोजी नोंदवली आहे. पुन्हा ऑर्डर करण्याची गरज नाही.`,
    orderAnother: "अजून एक प्रत हवी आहे",
    doneOnline: "पेमेंट यशस्वी झाले. तुमचे छापील पुस्तक लवकरच पाठवले जाईल.",
    doneCod: () => `ऑर्डर कन्फर्म करण्यासाठी आम्ही लवकरच कॉल किंवा मेसेज करू.`,
    orderNo: "ऑर्डर नंबर",
    shipTo: "या पत्त्यावर पाठवले जाईल",
    whatsappUpdate: "पुस्तक पाठवल्यावर आम्ही WhatsApp वर कळवू.",
    continueShopping: "इतर पुस्तके पाहा",
    busy: "ऑर्डर सध्या घेता आली नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.",
    payNotDone: "पेमेंट पूर्ण झाले नाही. काळजी नको, तुमचा पत्ता सेव्ह आहे. आता कसे मागवायचे ते निवडा:",
    payFailed: "पेमेंट अयशस्वी झाले. काळजी नको, तुमचा पत्ता सेव्ह आहे. आता कसे मागवायचे ते निवडा:",
    choosePay: "पुढे: पेमेंट निवडा",
    payNow: "आत्ता पेमेंट करा (Pay Now)",
    changeAddress: "पत्ता बदला",
  },
  hi: {
    formatTitle: "किताब कैसे चाहिए?",
    ebook: "ई-बुक (PDF)",
    ebookNote: "तुरंत WhatsApp पर",
    print: "छपी हुई किताब",
    printNote: "घर पर · कैश ऑन डिलीवरी",
    printBadge: "नया",
    printOrder: (price) => `छपी किताब मंगवाएँ · ₹${price}`,
    printOrderShort: "छपी किताब मंगवाएँ",
    printNotice: "📦 छपी किताब आपके पते पर भेजी जाएगी · केवल कैश ऑन डिलीवरी: किताब हाथ में आने पर भुगतान करें। ऑर्डर कन्फर्म करने के लिए हम आपको कॉल या मैसेज करेंगे।",
    payOnDelivery: "कैश ऑन डिलीवरी · किताब हाथ में आने पर भुगतान करें",
    printNoticeBoth: "📦 छपी किताब आपके पते पर भेजी जाएगी · ऑनलाइन भुगतान (डिलीवरी मुफ्त) या कैश ऑन डिलीवरी — आप चुनें।",
    payBoth: "ऑनलाइन भुगतान या कैश ऑन डिलीवरी",
    priceBreakdown: (book, fee) => `किताब ₹${book} + डिलीवरी ₹${fee} · कैश ऑन डिलीवरी`,
    codOnlyTitle: "भुगतान: कैश ऑन डिलीवरी (COD)",
    codOnlyNote: (total) => `आपका ऑर्डर कन्फर्म करने के लिए हम आपको कॉल या मैसेज करेंगे। किताब हाथ में आने पर कूरियर वाले को ₹${total} नकद दें।`,
    pageTitle: "छपी किताब ऑर्डर",
    back: "किताब पर वापस",
    steps: ["पता", "भुगतान", "ऑर्डर"],
    printedCopy: "छपी प्रति · घर पर डिलीवरी",
    addressTitle: "डिलीवरी का पता",
    name: "पूरा नाम",
    namePlaceholder: "जैसे राहुल शर्मा",
    phone: "मोबाइल / WhatsApp नंबर",
    phoneHint: "डिलीवरी के लिए कूरियर वाला इसी नंबर पर फ़ोन करेगा",
    phonePlaceholder: "10 अंकों का नंबर",
    house: "मकान / फ़्लैट नंबर, इमारत",
    housePlaceholder: "जैसे मकान नं. 12, साई अपार्टमेंट",
    area: "सड़क / इलाका / गाँव",
    areaPlaceholder: "जैसे शिवाजी नगर",
    landmark: "पास की पहचान",
    landmarkPlaceholder: "जैसे पंचायत कार्यालय के पास",
    optional: "वैकल्पिक",
    pincode: "पिनकोड",
    city: "शहर / तहसील",
    cityPlaceholder: "जैसे बारामती",
    district: "ज़िला",
    districtPlaceholder: "जैसे पुणे",
    state: "राज्य",
    paymentTitle: "भुगतान कैसे करेंगे?",
    online: "ऑनलाइन भुगतान",
    onlineNote: "UPI / GPay / PhonePe / Card · डिलीवरी मुफ्त",
    recommended: "सुझाव",
    cod: "कैश ऑन डिलीवरी (COD)",
    codNote: (fee) => `किताब हाथ में आने पर नकद दें · डिलीवरी शुल्क ₹${fee}`,
    summaryTitle: "ऑर्डर सारांश",
    bookLine: "छपी किताब",
    delivery: "डिलीवरी",
    free: "मुफ्त",
    codFee: "डिलीवरी शुल्क (COD)",
    total: "कुल",
    payOnline: (total) => `ऑर्डर करें · ₹${total} भुगतान करें`,
    placeCod: (total) => `ऑर्डर कन्फर्म करें · ₹${total} (COD)`,
    deliveryTime: "🚚 ऑर्डर के बाद लगभग 5–7 दिनों में डिलीवरी",
    agree: "आगे बढ़ने पर नियम व गोपनीयता नीति लागू।",
    terms: "नियम",
    privacy: "गोपनीयता नीति",
    errors: {
      name: "कृपया सही नाम लिखें — केवल अक्षर, कम से कम 2।",
      phone: "कृपया सही 10 अंकों का मोबाइल नंबर डालें।",
      house: "मकान / फ़्लैट नंबर या इमारत लिखें।",
      area: "सड़क / इलाका / गाँव लिखें।",
      pincode: "6 अंकों का सही पिनकोड डालें।",
      city: "शहर / तहसील लिखें।",
      district: "ज़िला लिखें।",
      state: "राज्य चुनें।",
      first: "लाल रंग वाली जानकारी जाँचें।",
    },
    doneTitle: "बधाई हो! आपका ऑर्डर हो गया 🎉",
    arrives: "5 से 7 दिनों में",
    arrivesNote: "किताब आपके घर पहुँचेगी",
    codCash: (total) => `किताब हाथ में आने पर ₹${total} नकद दें`,
    paidOnline: (total) => `₹${total} ऑनलाइन मिल गए, अब कुछ नहीं देना है`,
    noRepeat: "ऑर्डर दर्ज हो गया है। दोबारा ऑर्डर करने की ज़रूरत नहीं।",
    whatsappConfirm: "ऑर्डर की जानकारी आपके WhatsApp पर भेज रहे हैं। किताब भेजने पर भी वहीं बताएँगे।",
    alreadyTitle: "यह किताब आप पहले ही ऑर्डर कर चुके हैं ✅",
    alreadyNote: (date) => `आपका ऑर्डर ${date} को दर्ज हुआ है। दोबारा ऑर्डर करने की ज़रूरत नहीं।`,
    orderAnother: "एक और प्रति चाहिए",
    doneOnline: "भुगतान सफल रहा। आपकी छपी किताब जल्द भेजी जाएगी।",
    doneCod: () => `ऑर्डर कन्फर्म करने के लिए हम जल्द ही कॉल या मैसेज करेंगे।`,
    orderNo: "ऑर्डर नंबर",
    shipTo: "इस पते पर भेजी जाएगी",
    whatsappUpdate: "किताब भेजने पर हम WhatsApp पर बताएँगे।",
    continueShopping: "दूसरी किताबें देखें",
    busy: "ऑर्डर अभी नहीं ली जा सकी। कृपया थोड़ी देर बाद फिर कोशिश करें।",
    payNotDone: "भुगतान पूरा नहीं हुआ। चिंता न करें, आपका पता सेव है। अब कैसे मंगवाना है, चुनें:",
    payFailed: "भुगतान असफल रहा। चिंता न करें, आपका पता सेव है। अब कैसे मंगवाना है, चुनें:",
    choosePay: "आगे: भुगतान चुनें",
    payNow: "अभी भुगतान करें (Pay Now)",
    changeAddress: "पता बदलें",
  },
  en: {
    formatTitle: "Choose a format",
    ebook: "E-book (PDF)",
    ebookNote: "Instantly on WhatsApp",
    print: "Printed book",
    printNote: "Home delivery · Cash on Delivery",
    printBadge: "New",
    printOrder: (price) => `Order printed book · ₹${price}`,
    printOrderShort: "Order printed book",
    printNotice: "📦 The printed book is shipped to your address · Cash on Delivery only: pay when it arrives. We will call or message you to confirm your order.",
    payOnDelivery: "Cash on Delivery · pay when the book arrives",
    printNoticeBoth: "📦 The printed book is shipped to your address · Pay online (free delivery) or Cash on Delivery — your choice.",
    payBoth: "Pay online or Cash on Delivery",
    priceBreakdown: (book, fee) => `Book ₹${book} + delivery ₹${fee} · Cash on Delivery`,
    codOnlyTitle: "Payment: Cash on Delivery (COD)",
    codOnlyNote: (total) => `We will call or message you to confirm your order. Pay ₹${total} in cash to the courier when the book arrives.`,
    pageTitle: "Printed book order",
    back: "Back to the book",
    steps: ["Address", "Payment", "Order"],
    printedCopy: "Printed copy · home delivery",
    addressTitle: "Delivery address",
    name: "Full name",
    namePlaceholder: "e.g. Rahul Patil",
    phone: "Mobile / WhatsApp number",
    phoneHint: "The courier will call this number for delivery",
    phonePlaceholder: "10-digit number",
    house: "House / flat no., building",
    housePlaceholder: "e.g. House 12, Sai Apartment",
    area: "Street / area / village",
    areaPlaceholder: "e.g. Shivaji Nagar",
    landmark: "Landmark",
    landmarkPlaceholder: "e.g. near the gram panchayat office",
    optional: "optional",
    pincode: "PIN code",
    city: "City / taluka",
    cityPlaceholder: "e.g. Baramati",
    district: "District",
    districtPlaceholder: "e.g. Pune",
    state: "State",
    paymentTitle: "How will you pay?",
    online: "Pay online",
    onlineNote: "UPI / GPay / PhonePe / Card · free delivery",
    recommended: "Recommended",
    cod: "Cash on Delivery (COD)",
    codNote: (fee) => `Pay cash when the book arrives · ₹${fee} delivery charge`,
    summaryTitle: "Order summary",
    bookLine: "Printed book",
    delivery: "Delivery",
    free: "Free",
    codFee: "Delivery (COD)",
    total: "Total",
    payOnline: (total) => `Place order · pay ₹${total}`,
    placeCod: (total) => `Confirm order · ₹${total} (COD)`,
    deliveryTime: "🚚 Delivered in about 5–7 days after ordering",
    agree: "By continuing you accept the Terms and Privacy Policy.",
    terms: "Terms",
    privacy: "Privacy Policy",
    errors: {
      name: "Please enter your real name — letters only, at least 2.",
      phone: "Please enter a valid 10-digit mobile number.",
      house: "Enter the house / flat number or building.",
      area: "Enter the street / area / village.",
      pincode: "Enter a valid 6-digit PIN code.",
      city: "Enter the city / taluka.",
      district: "Enter the district.",
      state: "Choose the state.",
      first: "Please check the fields in red.",
    },
    doneTitle: "Congratulations! Your order is placed 🎉",
    arrives: "In 5 to 7 days",
    arrivesNote: "the book will reach your home",
    codCash: (total) => `Pay ₹${total} in cash when the book arrives`,
    paidOnline: (total) => `₹${total} paid online, nothing more to pay`,
    noRepeat: "Your order is recorded. No need to order again.",
    whatsappConfirm: "We are sending the order details to your WhatsApp. We'll message you there when it ships too.",
    alreadyTitle: "You have already ordered this book ✅",
    alreadyNote: (date) => `Your order was placed on ${date}. No need to order again.`,
    orderAnother: "I want one more copy",
    doneOnline: "Payment successful. Your printed book will be shipped soon.",
    doneCod: () => `We will call or message you soon to confirm your order.`,
    orderNo: "Order number",
    shipTo: "Will be delivered to",
    whatsappUpdate: "We'll message you on WhatsApp when it ships.",
    continueShopping: "See more books",
    busy: "We could not take the order right now. Please try again in a moment.",
    payNotDone: "Payment was not completed. Don't worry, your address is saved. Choose how to order:",
    payFailed: "Payment failed. Don't worry, your address is saved. Choose how to order:",
    choosePay: "Next: choose payment",
    payNow: "Pay now",
    changeAddress: "Change address",
  },
};

// Printed-only landing page /printed/<slug> (owner, 19 Dec): for the books in
// ONLINE_PRINT_BOOK_IDS, a page that sells only the printed copy (direct link
// for ads / WhatsApp; not linked from menus, not indexed).
export const PRINTED_PAGE_COPY: Record<Locale, {
  badge: string;
  priceTitle: string;
  onlineLine: (price: number) => string;
  /** No amount here (owner, 19 Dec): the COD total and charge show at checkout. */
  codLine: string;
  order: (price: number) => string;
  chips: [string, string, string];
  stepsTitle: string;
  steps: [string, string, string];
  aboutTitle: string;
  faqTitle: string;
  faq: Array<[string, string]>;
}> = {
  mr: {
    badge: "📦 छापील पुस्तक · घरपोच डिलिव्हरी",
    priceTitle: "छापील पुस्तकाची किंमत",
    onlineLine: (p) => `ऑनलाइन पेमेंट (UPI / GPay / PhonePe / Card): ₹${p} · डिलिव्हरी मोफत`,
    codLine: "कॅश ऑन डिलिव्हरी उपलब्ध · पुस्तक हातात आल्यावर पैसे द्या",
    order: (p) => `छापील पुस्तक ऑर्डर करा · ₹${p}`,
    chips: ["🚚 5–7 दिवसांत घरपोच", "💳 ऑनलाइन किंवा COD", "📖 छापील प्रत"],
    stepsTitle: "ऑर्डर कशी करायची?",
    steps: ["पत्ता भरा", "ऑनलाइन पेमेंट किंवा COD निवडा", "पुस्तक घरपोच मिळवा"],
    aboutTitle: "पुस्तकाबद्दल",
    faqTitle: "नेहमीचे प्रश्न",
    faq: [
      ["पुस्तक किती दिवसांत मिळेल?", "ऑर्डरनंतर साधारण 5 ते 7 दिवसांत पोस्ट / कुरिअरने तुमच्या पत्त्यावर पोहोचते. पाठवल्यावर WhatsApp वर कळवतो."],
      ["कॅश ऑन डिलिव्हरी आहे का?", "हो. पुस्तक हातात आल्यावर कुरिअरवाल्याला रोख पैसे द्या. ऑनलाइन पेमेंट केल्यास डिलिव्हरी मोफत."],
      ["सोबत PDF मिळेल का?", "नाही, ही छापील प्रत आहे. PDF (ई-बुक) हवे असल्यास वेबसाइटवर वेगळे घेता येते."],
    ],
  },
  hi: {
    badge: "📦 छपी किताब · घर तक डिलीवरी",
    priceTitle: "छपी किताब की कीमत",
    onlineLine: (p) => `ऑनलाइन भुगतान (UPI / GPay / PhonePe / Card): ₹${p} · डिलीवरी मुफ्त`,
    codLine: "कैश ऑन डिलीवरी उपलब्ध · किताब हाथ में आने पर भुगतान करें",
    order: (p) => `छपी किताब ऑर्डर करें · ₹${p}`,
    chips: ["🚚 5–7 दिनों में घर तक", "💳 ऑनलाइन या COD", "📖 छपी प्रति"],
    stepsTitle: "ऑर्डर कैसे करें?",
    steps: ["पता भरें", "ऑनलाइन भुगतान या COD चुनें", "किताब घर पर पाएं"],
    aboutTitle: "किताब के बारे में",
    faqTitle: "अक्सर पूछे जाने वाले प्रश्न",
    faq: [
      ["किताब कितने दिनों में मिलेगी?", "ऑर्डर के बाद लगभग 5 से 7 दिनों में पोस्ट / कूरियर से आपके पते पर पहुंचती है। भेजने पर WhatsApp पर बताते हैं।"],
      ["क्या कैश ऑन डिलीवरी है?", "हाँ। किताब हाथ में आने पर कूरियर वाले को नकद दें। ऑनलाइन भुगतान पर डिलीवरी मुफ्त।"],
      ["क्या साथ में PDF मिलेगी?", "नहीं, यह छपी प्रति है। PDF (ई-बुक) वेबसाइट पर अलग से ली जा सकती है।"],
    ],
  },
  en: {
    badge: "📦 Printed book · home delivery",
    priceTitle: "Printed book price",
    onlineLine: (p) => `Pay online (UPI / GPay / PhonePe / Card): ₹${p} · free delivery`,
    codLine: "Cash on Delivery available · pay when the book arrives",
    order: (p) => `Order the printed book · ₹${p}`,
    chips: ["🚚 Home delivery in 5–7 days", "💳 Online or COD", "📖 Printed copy"],
    stepsTitle: "How to order",
    steps: ["Enter your address", "Pay online or choose COD", "Get the book at home"],
    aboutTitle: "About the book",
    faqTitle: "Common questions",
    faq: [
      ["When will the book arrive?", "Usually 5 to 7 days after ordering, by post / courier. We tell you on WhatsApp when it ships."],
      ["Is Cash on Delivery available?", "Yes. Pay the courier in cash when the book arrives. Paying online makes delivery free."],
      ["Do I also get the PDF?", "No, this is the printed copy. The PDF (e-book) can be bought separately on the website."],
    ],
  },
};
