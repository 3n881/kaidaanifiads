// CLIENT-SAFE: legal-advice request (/consultation). Free to send (owner,
// 1 Dec): the visitor leaves their details, the team calls, and the fee and
// time are agreed on that call. (28 Nov – 1 Dec it was a ₹999 online booking.)
// Topics follow the books, so a buyer lands on their subject.
import type { Locale } from "./i18n";

export const TOPICS = ["land", "property", "house", "marriage", "rti", "atrocity", "credit_society", "gram_panchayat", "exams", "other"] as const;
export type Topic = (typeof TOPICS)[number];

/** Which topic a book belongs to (product id → topic). Unknown books → "other". */
const BOOK_TOPIC: Record<number, Topic> = {
  26: "land", 39: "land",
  4: "property", 27: "property",
  12: "house",
  8: "marriage",
  16: "rti", 30: "rti",
  19: "atrocity",
  25: "credit_society",
  32: "gram_panchayat", 33: "gram_panchayat", 34: "gram_panchayat", 35: "gram_panchayat", 36: "gram_panchayat", 37: "gram_panchayat", 38: "gram_panchayat",
  40: "exams",
};
export const topicForBook = (productId: number | null | undefined): Topic => (productId ? BOOK_TOPIC[productId] ?? "other" : "other");
export const isTopic = (v: unknown): v is Topic => (TOPICS as readonly string[]).includes(String(v));

export const SLOTS = ["morning", "afternoon", "evening"] as const;
export type Slot = (typeof SLOTS)[number];
export const MODES = ["phone", "whatsapp", "video"] as const;
export type Mode = (typeof MODES)[number];

type Copy = {
  heroTitle: string;
  heroText: string;
  freeBadge: string;
  points: string[];
  stepsTitle: string;
  steps: [string, string, string];
  topics: Record<Topic, string>;
  fromBook: (title: string) => string;
  formTitle: string;
  formSub: string;
  topic: string;
  name: string;
  namePlaceholder: string;
  phone: string;
  phoneHint: string;
  phonePlaceholder: string;
  district: string;
  districtPlaceholder: string;
  problem: string;
  problemPlaceholder: string;
  problemHint: string;
  slot: string;
  slots: Record<Slot, string>;
  mode: string;
  modes: Record<Mode, string>;
  language: string;
  languages: Record<Locale, string>;
  consent: string;
  submit: string;
  privacyNote: string;
  faqTitle: string;
  faq: { q: string; a: string }[];
  errors: { name: string; phone: string; district: string; description: string; consent: string; first: string };
  busy: string;
  doneTitle: string;
  doneText: string;
  requestNo: string;
  summary: string;
  backHome: string;
  cardTitle: string;
  cardText: string;
  cardButton: string;
};

const MR: Copy = {
  heroTitle: "कायदेशीर सल्ला हवा आहे?",
  heroText: "तुमची माहिती भरा — आमची टीम तुम्हाला कॉल करेल, तुमचा प्रश्न समजून घेईल आणि पुढचे मार्गदर्शन करेल.",
  freeBadge: "विनंती पाठवणे पूर्णपणे मोफत",
  points: ["जमीन, वारसा, घर, RTI, विवाह, ग्रामपंचायत व इतर प्रश्न", "मराठी, हिंदी किंवा इंग्रजीत बोला", "24 तासांत आमच्या टीमचा कॉल", "सल्ल्याची वेळ व शुल्क कॉलवर सांगितले जाईल"],
  stepsTitle: "कसे होते?",
  steps: ["खालील फॉर्ममध्ये तुमची माहिती भरा", "आमची टीम 24 तासांत तुम्हाला कॉल करेल", "सल्ल्याची वेळ व शुल्क कॉलवर ठरवा"],
  topics: {
    land: "जमीन, मोजणी, हद्द व शेत रस्ता",
    property: "मालमत्ता वाटप व वारसा हक्क",
    house: "घर / फ्लॅट खरेदी",
    marriage: "विवाह, घटस्फोट व पोटगी",
    rti: "माहिती अधिकार (RTI)",
    atrocity: "अ‍ॅट्रॉसिटी कायदा",
    credit_society: "पतसंस्था / बँक फसवणूक",
    gram_panchayat: "ग्रामपंचायत व ग्रामसेवक",
    exams: "स्पर्धा परीक्षा मार्गदर्शन",
    other: "इतर प्रश्न",
  },
  fromBook: (title) => `तुम्ही घेतलेले पुस्तक: ${title}`,
  formTitle: "तुमची माहिती भरा",
  formSub: "आमची टीम तुम्हाला कॉल करेल",
  topic: "कोणत्या विषयावर सल्ला हवा?",
  name: "पूर्ण नाव",
  namePlaceholder: "उदा. राहुल पाटील",
  phone: "मोबाईल / WhatsApp नंबर",
  phoneHint: "याच नंबरवर आमची टीम कॉल करेल",
  phonePlaceholder: "10 अंकी नंबर",
  district: "जिल्हा",
  districtPlaceholder: "उदा. पुणे",
  problem: "तुमचा प्रश्न थोडक्यात",
  problemPlaceholder: "उदा. शेजाऱ्याने शेताचा रस्ता अडवला आहे…",
  problemHint: "दोन-तीन ओळी पुरेशा आहेत. बाकी कॉलवर सांगा.",
  slot: "कॉलसाठी सोयीची वेळ",
  slots: { morning: "सकाळ (10–1)", afternoon: "दुपार (1–4)", evening: "संध्याकाळ (4–7)" },
  mode: "कसे बोलायला आवडेल?",
  modes: { phone: "फोन कॉल", whatsapp: "WhatsApp कॉल", video: "व्हिडिओ कॉल" },
  language: "भाषा",
  languages: { mr: "मराठी", hi: "हिंदी", en: "English" },
  consent: "आमच्या टीमने या माहितीसाठी मला कॉल / WhatsApp करावे यास मी सहमत आहे.",
  submit: "माहिती पाठवा — आम्ही कॉल करू",
  privacyNote: "तुमची माहिती फक्त तुमच्याशी संपर्कासाठी वापरली जाईल.",
  faqTitle: "नेहमीचे प्रश्न",
  faq: [
    { q: "माहिती पाठवल्यावर काय होईल?", a: "24 तासांत आमची टीम तुमच्या नंबरवर कॉल करेल, तुमचा प्रश्न समजून घेईल आणि सल्ल्याची वेळ ठरवेल." },
    { q: "सल्ल्याचे शुल्क किती?", a: "विनंती पाठवणे मोफत आहे. सल्ल्याचे शुल्क तुमच्या प्रश्नानुसार आमची टीम कॉलवर सांगेल." },
    { q: "कागदपत्रे पाठवायची का?", a: "आवश्यक असल्यास आमची टीम कॉलनंतर WhatsApp वर कागदपत्रे मागवेल." },
  ],
  errors: {
    name: "कृपया योग्य नाव लिहा — फक्त अक्षरे, किमान 2.",
    phone: "कृपया योग्य 10 अंकी मोबाईल नंबर टाका.",
    district: "जिल्हा लिहा.",
    description: "तुमचा प्रश्न थोडक्यात लिहा.",
    consent: "पुढे जाण्यासाठी ही चौकट निवडा.",
    first: "लाल रंगातील माहिती तपासा.",
  },
  busy: "माहिती सध्या पाठवता आली नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.",
  doneTitle: "तुमची माहिती मिळाली! ✅",
  doneText: "आमची टीम 24 तासांत तुम्हाला कॉल करेल. कृपया या नंबरवरचे कॉल घ्या.",
  requestNo: "विनंती क्रमांक",
  summary: "तुम्ही दिलेली माहिती",
  backHome: "मुख्यपृष्ठावर जा",
  cardTitle: "कायदेशीर सल्ला हवा आहे?",
  cardText: "तुमची माहिती भरा — आमची टीम तुम्हाला कॉल करेल.",
  cardButton: "माहिती भरा",
};

const HI: Copy = {
  ...MR,
  heroTitle: "कानूनी सलाह चाहिए?",
  heroText: "अपनी जानकारी भरें — हमारी टीम आपको कॉल करेगी, आपका सवाल समझेगी और आगे मार्गदर्शन करेगी।",
  freeBadge: "अनुरोध भेजना पूरी तरह मुफ्त",
  points: ["ज़मीन, विरासत, घर, RTI, विवाह, ग्राम पंचायत व अन्य सवाल", "मराठी, हिंदी या अंग्रेज़ी में बात करें", "24 घंटे में हमारी टीम का कॉल", "सलाह का समय व शुल्क कॉल पर बताया जाएगा"],
  stepsTitle: "कैसे होता है?",
  steps: ["नीचे फ़ॉर्म में अपनी जानकारी भरें", "हमारी टीम 24 घंटे में आपको कॉल करेगी", "सलाह का समय व शुल्क कॉल पर तय करें"],
  topics: {
    land: "ज़मीन, नाप, सीमा व खेत का रास्ता",
    property: "संपत्ति बँटवारा व विरासत",
    house: "घर / फ़्लैट ख़रीद",
    marriage: "विवाह, तलाक़ व भरण-पोषण",
    rti: "सूचना का अधिकार (RTI)",
    atrocity: "अत्याचार निवारण कानून",
    credit_society: "पतसंस्था / बैंक धोखाधड़ी",
    gram_panchayat: "ग्राम पंचायत व ग्राम सेवक",
    exams: "प्रतियोगी परीक्षा मार्गदर्शन",
    other: "अन्य सवाल",
  },
  fromBook: (title) => `आपकी ली हुई किताब: ${title}`,
  formTitle: "अपनी जानकारी भरें",
  formSub: "हमारी टीम आपको कॉल करेगी",
  topic: "किस विषय पर सलाह चाहिए?",
  name: "पूरा नाम",
  namePlaceholder: "जैसे राहुल शर्मा",
  phone: "मोबाइल / WhatsApp नंबर",
  phoneHint: "इसी नंबर पर हमारी टीम कॉल करेगी",
  phonePlaceholder: "10 अंकों का नंबर",
  district: "ज़िला",
  districtPlaceholder: "जैसे पुणे",
  problem: "आपका सवाल संक्षेप में",
  problemPlaceholder: "जैसे पड़ोसी ने खेत का रास्ता रोक दिया है…",
  problemHint: "दो-तीन लाइनें काफ़ी हैं। बाकी कॉल पर बताएँ।",
  slot: "कॉल के लिए सुविधा का समय",
  slots: { morning: "सुबह (10–1)", afternoon: "दोपहर (1–4)", evening: "शाम (4–7)" },
  mode: "कैसे बात करना पसंद करेंगे?",
  modes: { phone: "फ़ोन कॉल", whatsapp: "WhatsApp कॉल", video: "वीडियो कॉल" },
  language: "भाषा",
  consent: "मैं सहमत हूँ कि इस जानकारी के लिए हमारी टीम मुझे कॉल / WhatsApp करे।",
  submit: "जानकारी भेजें — हम कॉल करेंगे",
  privacyNote: "आपकी जानकारी सिर्फ़ आपसे संपर्क के लिए उपयोग होगी।",
  faqTitle: "अक्सर पूछे जाने वाले सवाल",
  faq: [
    { q: "जानकारी भेजने के बाद क्या होगा?", a: "24 घंटे में हमारी टीम आपके नंबर पर कॉल करेगी, आपका सवाल समझेगी और सलाह का समय तय करेगी।" },
    { q: "सलाह का शुल्क कितना है?", a: "अनुरोध भेजना मुफ्त है। सलाह का शुल्क आपके सवाल के अनुसार हमारी टीम कॉल पर बताएगी।" },
    { q: "क्या दस्तावेज़ भेजने हैं?", a: "ज़रूरत हो तो हमारी टीम कॉल के बाद WhatsApp पर दस्तावेज़ माँगेगी।" },
  ],
  errors: {
    name: "कृपया सही नाम लिखें — केवल अक्षर, कम से कम 2।",
    phone: "कृपया सही 10 अंकों का मोबाइल नंबर डालें।",
    district: "ज़िला लिखें।",
    description: "अपना सवाल संक्षेप में लिखें।",
    consent: "आगे बढ़ने के लिए यह बॉक्स चुनें।",
    first: "लाल रंग वाली जानकारी जाँचें।",
  },
  busy: "जानकारी अभी नहीं भेजी जा सकी। कृपया थोड़ी देर बाद फिर कोशिश करें।",
  doneTitle: "आपकी जानकारी मिल गई! ✅",
  doneText: "हमारी टीम 24 घंटे में आपको कॉल करेगी। कृपया इस नंबर पर आने वाले कॉल उठाएँ।",
  requestNo: "अनुरोध क्रमांक",
  summary: "आपकी दी हुई जानकारी",
  backHome: "मुख्य पृष्ठ पर जाएँ",
  cardTitle: "कानूनी सलाह चाहिए?",
  cardText: "अपनी जानकारी भरें — हमारी टीम आपको कॉल करेगी।",
  cardButton: "जानकारी भरें",
};

const EN: Copy = {
  ...MR,
  heroTitle: "Need legal advice?",
  heroText: "Leave your details — our team will call you, understand your question and guide you on the next steps.",
  freeBadge: "Sending a request is completely free",
  points: ["Land, inheritance, house, RTI, marriage, gram panchayat and more", "Talk in Marathi, Hindi or English", "A call from our team within 24 hours", "Time and fee for the advice are shared on the call"],
  stepsTitle: "How it works",
  steps: ["Fill in your details below", "Our team calls you within 24 hours", "Agree the time and fee on the call"],
  topics: {
    land: "Land, measurement, boundaries & farm road",
    property: "Property sharing & inheritance",
    house: "Buying a house / flat",
    marriage: "Marriage, divorce & maintenance",
    rti: "Right to Information (RTI)",
    atrocity: "Atrocities Act",
    credit_society: "Credit society / bank fraud",
    gram_panchayat: "Gram panchayat & gram sevak",
    exams: "Competitive exam guidance",
    other: "Other question",
  },
  fromBook: (title) => `Your book: ${title}`,
  formTitle: "Fill in your details",
  formSub: "Our team will call you",
  topic: "What is your question about?",
  name: "Full name",
  namePlaceholder: "e.g. Rahul Patil",
  phone: "Mobile / WhatsApp number",
  phoneHint: "Our team will call this number",
  phonePlaceholder: "10-digit number",
  district: "District",
  districtPlaceholder: "e.g. Pune",
  problem: "Your question in short",
  problemPlaceholder: "e.g. My neighbour has blocked the road to my farm…",
  problemHint: "Two or three lines are enough. Tell us the rest on the call.",
  slot: "Best time to call you",
  slots: { morning: "Morning (10–1)", afternoon: "Afternoon (1–4)", evening: "Evening (4–7)" },
  mode: "How would you like to talk?",
  modes: { phone: "Phone call", whatsapp: "WhatsApp call", video: "Video call" },
  language: "Language",
  consent: "I agree that your team calls / WhatsApps me about this.",
  submit: "Send my details — we'll call you",
  privacyNote: "Your details are used only to contact you.",
  faqTitle: "Questions",
  faq: [
    { q: "What happens after I send my details?", a: "Within 24 hours our team calls your number, understands your question and fixes a time for the advice." },
    { q: "How much does the advice cost?", a: "Sending a request is free. Our team tells you the fee on the call, depending on your question." },
    { q: "Do I send documents?", a: "If needed, our team asks for documents on WhatsApp after the call." },
  ],
  errors: {
    name: "Please enter your real name — letters only, at least 2.",
    phone: "Please enter a valid 10-digit mobile number.",
    district: "Enter your district.",
    description: "Describe your question in short.",
    consent: "Please tick this box to continue.",
    first: "Please check the fields in red.",
  },
  busy: "We could not send your details right now. Please try again in a moment.",
  doneTitle: "We have your details! ✅",
  doneText: "Our team will call you within 24 hours. Please pick up calls on this number.",
  requestNo: "Request number",
  summary: "Your details",
  backHome: "Go to home page",
  cardTitle: "Need legal advice?",
  cardText: "Leave your details — our team will call you.",
  cardButton: "Fill in details",
};

export const CONSULT_COPY: Record<Locale, Copy> = { mr: MR, hi: HI, en: EN };
