export type AppLanguage = "en" | "hi" | "hinglish" | "ta" | "bn" | "mr" | "gu";

export interface LanguageOption {
  id: AppLanguage;
  nativeLabel: string;
  shortLabel: string;
  htmlLang: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { id: "en", nativeLabel: "English", shortLabel: "EN", htmlLang: "en" },
  { id: "hinglish", nativeLabel: "Hinglish", shortLabel: "Hi-En", htmlLang: "en-IN" },
  { id: "hi", nativeLabel: "हिंदी", shortLabel: "हिं", htmlLang: "hi" },
  { id: "mr", nativeLabel: "मराठी", shortLabel: "म", htmlLang: "mr" },
  { id: "gu", nativeLabel: "ગુજરાતી", shortLabel: "ગુ", htmlLang: "gu" },
  { id: "ta", nativeLabel: "தமிழ்", shortLabel: "த", htmlLang: "ta" },
  { id: "bn", nativeLabel: "বাংলা", shortLabel: "বা", htmlLang: "bn" },
];

type TranslationKey =
  | "nav.chart"
  | "nav.wheel"
  | "nav.dasha"
  | "nav.rashifal"
  | "nav.pricing"
  | "nav.explore"
  | "nav.createChart"
  | "nav.deityMantra"
  | "nav.regional"
  | "nav.jyotishaChat"
  | "nav.childWallpaper"
  | "nav.liveLockscreen"
  | "nav.sky"
  | "nav.match"
  | "nav.atlas"
  | "nav.predictions"
  | "nav.faceReading"
  | "nav.palmReading"
  | "nav.profiles"
  | "nav.gallery"
  | "nav.feedback"
  | "nav.account"
  | "nav.home"
  | "nav.masterEngine"
  | "footer.tagline"
  | "footer.cta"
  | "region.activePrefix"
  | "region.change"
  | "deity.title"
  | "deity.eyebrow"
  | "deity.generateFree"
  | "deity.unlockHd"
  | "regional.title"
  | "regional.eyebrow"
  | "regional.applyAll"
  | "chat.title"
  | "chat.eyebrow"
  | "pricing.title"
  | "pricing.eyebrow"
  | "gen.stylesLabel"
  | "gen.emptyTitle"
  | "gen.emptyBody"
  | "gen.emptyCta";

const EN: Record<TranslationKey, string> = {
  "nav.chart": "Chart",
  "nav.wheel": "Wheel",
  "nav.dasha": "Daśā",
  "nav.rashifal": "Rashifal",
  "nav.pricing": "Pricing",
  "nav.explore": "Explore",
  "nav.createChart": "Create Chart",
  "nav.deityMantra": "Deity Mantra",
  "nav.regional": "Regional Vedic",
  "nav.jyotishaChat": "Jyotiṣa Chat",
  "nav.childWallpaper": "Child Wallpaper",
  "nav.liveLockscreen": "Live Lockscreen",
  "nav.sky": "Live Sky",
  "nav.match": "Matchmaking",
  "nav.atlas": "Nakshatra Atlas",
  "nav.predictions": "Predictions",
  "nav.faceReading": "Face Reading",
  "nav.palmReading": "Palm Reading",
  "nav.profiles": "Saved Profiles",
  "nav.gallery": "Gallery",
  "nav.feedback": "Feedback",
  "nav.account": "Account",
  "nav.home": "Home",
  "nav.masterEngine": "Master Engine",
  "footer.tagline":
    "Accurate Vedic birth charts, planetary yantras, and downloadable wallpapers drawn directly from your birth time and place.",
  "footer.cta": "Explore free tools & INR pricing →",
  "region.activePrefix": "Active regional mode:",
  "region.change": "Change region",
  "deity.title": "Deity & Bīja Mantra Wallpaper",
  "deity.eyebrow": "Gilded Temple-Frame Devotional Art · Free Preview · Download HD",
  "deity.generateFree": "Generate Free Preview",
  "deity.unlockHd": "Unlock Clean HD Download",
  "regional.title": "Pan-India Regional Astrology",
  "regional.eyebrow": "All 28 States & 8 UTs · Real Pañchāṅga Reckoning · Native Scripts",
  "regional.applyAll": "Apply across all services",
  "chat.title": "Ask Jyotiṣa with chart memory",
  "chat.eyebrow": "Persistent Chart Memory · English / Hinglish / हिंदी · Direct UPI Wallet",
  "pricing.title": "Start free, pay only for HD artwork",
  "pricing.eyebrow": "Simple INR pricing · Direct UPI QR (0% gateway fee)",
  "gen.stylesLabel": "Aesthetic style presets",
  "gen.emptyTitle": "Your live lock-screen preview",
  "gen.emptyBody": "Fill in your birth details and tap below to render your exact yantra, nakṣatra & kundli artwork live.",
  "gen.emptyCta": "Create my wallpaper",
};

const TRANSLATIONS: Record<AppLanguage, Partial<Record<TranslationKey, string>>> = {
  en: EN,
  hinglish: {
    "nav.chart": "Kundli",
    "nav.wheel": "Chakra",
    "nav.dasha": "Daśā",
    "nav.rashifal": "Rashifal",
    "nav.pricing": "Pricing",
    "nav.explore": "Explore",
    "nav.createChart": "Kundli Banayein",
    "nav.deityMantra": "Devtā Mantra Art",
    "nav.regional": "Regional Jyotiṣa",
    "nav.jyotishaChat": "Jyotiṣa Chat",
    "nav.childWallpaper": "Child Wallpaper",
    "nav.liveLockscreen": "Live Lockscreen",
    "nav.sky": "Live Gochar",
    "nav.match": "Kundli Milan",
    "nav.atlas": "Nakshatra Atlas",
    "nav.predictions": "Bhavishya",
    "nav.faceReading": "Face Reading",
    "nav.palmReading": "Hast Rekha",
    "nav.profiles": "Saved Profiles",
    "nav.gallery": "Gallery",
    "nav.feedback": "Feedback",
    "nav.account": "Account",
    "nav.home": "Home",
    "footer.tagline":
      "Exact Lāhiri Vedic kundli, yantra, devtā mantra art aur HD wallpapers — sidha aapke janm samay aur jagah se.",
    "footer.cta": "Free tools & INR pricing dekhein →",
    "region.activePrefix": "Active regional mode:",
    "region.change": "Region badlein",
    "deity.title": "Devtā & Bīja Mantra Wallpaper",
    "deity.eyebrow": "Temple-Frame Devotional Art · Preview Free · HD Download",
    "deity.generateFree": "Free Preview Banayein",
    "deity.unlockHd": "Clean HD Download Unlock Karein",
    "regional.title": "All-India Regional Jyotiṣa",
    "regional.eyebrow": "28 States & 8 UTs · Real Pañchāṅga · Native Scripts",
    "regional.applyAll": "Poore app par apply karein",
    "chat.title": "Apni kundli yaad rakhne wala AI Jyotiṣa",
    "chat.eyebrow": "Chart Memory · English / Hinglish / हिंदी · Direct UPI Wallet",
    "pricing.title": "Free shuru karein, sirf HD artwork ke liye pay karein",
    "pricing.eyebrow": "Seedha INR pricing · Direct UPI QR (0% gateway fee)",
    "gen.stylesLabel": "Aesthetic style presets",
    "gen.emptyTitle": "Aapka live lock-screen preview",
    "gen.emptyBody": "Apni birth details bharein aur neeche tap karein — aapka exact yantra, nakṣatra aur kundli artwork yahin live banega.",
    "gen.emptyCta": "Mera wallpaper banayein",
  },
  hi: {
    "nav.chart": "कुंडली",
    "nav.wheel": "चक्र",
    "nav.dasha": "दशा",
    "nav.rashifal": "राशिफल",
    "nav.pricing": "मूल्य",
    "nav.explore": "अन्वेषण",
    "nav.createChart": "कुंडली बनाएं",
    "nav.deityMantra": "देवता मंत्र कला",
    "nav.regional": "क्षेत्रीय ज्योतिष",
    "nav.jyotishaChat": "ज्योतिष चैट",
    "nav.childWallpaper": "बाल वॉलपेपर",
    "nav.liveLockscreen": "लाइव लॉकस्क्रीन",
    "nav.sky": "वर्तमान गोचर",
    "nav.match": "कुंडली मिलान",
    "nav.atlas": "नक्षत्र एटलस",
    "nav.predictions": "भविष्यफल",
    "nav.faceReading": "मुख सामुद्रिक",
    "nav.palmReading": "हस्तरेखा",
    "nav.profiles": "सहेजी कुंडली",
    "nav.gallery": "गैलरी",
    "nav.feedback": "सुझाव",
    "nav.account": "खाता",
    "nav.home": "मुख्य पृष्ठ",
    "footer.tagline":
      "आपके जन्म समय और स्थान से निर्मित सटीक लाहिड़ी वैदिक कुंडली, यंत्र, देवता मंत्र चित्र और HD वॉलपेपर।",
    "footer.cta": "निःशुल्क टूल और मूल्य देखें →",
    "region.activePrefix": "सक्रिय क्षेत्रीय पद्धति:",
    "region.change": "क्षेत्र बदलें",
    "deity.title": "देवता एवं बीज मंत्र वॉलपेपर",
    "deity.eyebrow": "स्वर्ण मंदिर-फ़्रेम भक्ति कला · निःशुल्क प्रीव्यू · HD डाउनलोड",
    "deity.generateFree": "निःशुल्क प्रीव्यू बनाएं",
    "deity.unlockHd": "HD डाउनलोड अनलॉक करें",
    "regional.title": "अखिल भारतीय क्षेत्रीय ज्योतिष",
    "regional.eyebrow": "28 राज्य और 8 केंद्र शासित प्रदेश · असली पंचांग गणना",
    "regional.applyAll": "पूरे ऐप पर लागू करें",
    "chat.title": "कुंडली स्मृति के साथ ज्योतिष संवाद",
    "chat.eyebrow": "कुंडली मेमोरी · English / Hinglish / हिंदी · Direct UPI वॉलेट",
    "pricing.title": "निःशुल्क शुरुआत करें, केवल HD कला का भुगतान करें",
    "pricing.eyebrow": "सरल INR मूल्य · Direct UPI QR (0% शुल्क)",
    "gen.stylesLabel": "डिज़ाइन व एस्थेटिक स्टाइल",
    "gen.emptyTitle": "आपका लाइव लॉक-स्क्रीन प्रीव्यू",
    "gen.emptyBody": "अपना जन्म विवरण भरें और नीचे दबाएं — आपका सटीक यंत्र, नक्षत्र और कुंडली वॉलपेपर यहीं लाइव बनेगा।",
    "gen.emptyCta": "मेरा वॉलपेपर बनाएं",
  },
  mr: {
    "nav.chart": "कुंडली",
    "nav.wheel": "चक्र",
    "nav.dasha": "दशा",
    "nav.rashifal": "राशिभविष्य",
    "nav.pricing": "दरपत्रक",
    "nav.explore": "अधिक",
    "nav.createChart": "कुंडली बनवा",
    "nav.deityMantra": "देवता मंत्र कला",
    "nav.regional": "प्रादेशिक ज्योतिष",
    "nav.jyotishaChat": "ज्योतिष संवाद",
    "nav.childWallpaper": "बाल वॉलपेपर",
    "nav.liveLockscreen": "लाईव्ह लॉकस्क्रीन",
    "nav.match": "गुणमिलन",
    "region.activePrefix": "सक्रिय प्रादेशिक पद्धत:",
    "region.change": "प्रदेश बदला",
    "deity.title": "देवता आणि बीज मंत्र वॉलपेपर",
    "regional.title": "भारतीय प्रादेशिक ज्योतिष पद्धती",
    "regional.applyAll": "सर्व सेवांवर लागू करा",
    "chat.title": "कुंडली स्मरणासह ज्योतिष संवाद",
    "pricing.title": "मोफत सुरू करा, फक्त HD कलाकृतीसाठी पैसे द्या",
    "gen.stylesLabel": "डिझाइन व सौंदर्य शैली",
    "gen.emptyTitle": "तुमचा लाईव्ह लॉक-स्क्रीन प्रीव्ह्यू",
    "gen.emptyBody": "जन्म तपशील भरा आणि खाली क्लिक करा — तुमचे अचूक यंत्र आणि कुंडली वॉलपेपर येथे लाईव्ह तयार होईल.",
    "gen.emptyCta": "माझा वॉलपेपर बनवा",
  },
  gu: {
    "nav.chart": "કુંડળી",
    "nav.wheel": "ચક્ર",
    "nav.dasha": "દશા",
    "nav.rashifal": "રાશિફળ",
    "nav.pricing": "કિંમત",
    "nav.explore": "વધુ",
    "nav.createChart": "કુંડળી બનાવો",
    "nav.deityMantra": "દેવતા મંત્ર કલા",
    "nav.regional": "પ્રાદેશિક જ્યોતિષ",
    "nav.jyotishaChat": "જ્યોતિષ ચેટ",
    "nav.childWallpaper": "બાળ વોલપેપર",
    "nav.liveLockscreen": "લાઇવ લોકસ્ક્રીન",
    "nav.match": "ગુણમિલન",
    "region.activePrefix": "સક્રિય પ્રાદેશિક પદ્ધતિ:",
    "region.change": "પ્રદેશ બદલો",
    "deity.title": "દેવતા અને બીજ મંત્ર વોલપેપર",
    "regional.title": "ભારતીય પ્રાદેશિક જ્યોતિષ",
    "regional.applyAll": "સમગ્ર એપ પર લાગુ કરો",
    "chat.title": "કુંડળી મેમરી સાથે જ્યોતિષ ચેટ",
    "pricing.title": "મફત શરૂ કરો, ફક્ત HD આર્ટવર્ક માટે ચૂકવો",
    "gen.stylesLabel": "ડિઝાઇન અને એસ્થેટિક સ્ટાઇલ",
    "gen.emptyTitle": "તમારું લાઇવ લોક-સ્ક્રીન પ્રિવ્યૂ",
    "gen.emptyBody": "જન્મ વિગતો ભરો અને નીચે દબાવો — તમારું સચોટ યંત્ર અને કુંડળી વોલપેપર અહીં લાઇવ બનશે.",
    "gen.emptyCta": "મારું વોલપેપર બનાવો",
  },
  ta: {
    "nav.chart": "ஜாதகம்",
    "nav.wheel": "சக்கரம்",
    "nav.dasha": "தசை",
    "nav.rashifal": "ராசிபலன்",
    "nav.pricing": "விலை",
    "nav.explore": "மேலும்",
    "nav.createChart": "ஜாதகம் உருவாக்கு",
    "nav.deityMantra": "தெய்வ மந்திர ஓவியம்",
    "nav.regional": "மண்டல ஜோதிடம்",
    "nav.jyotishaChat": "ஜோதிட உரையாடல்",
    "nav.childWallpaper": "குழந்தை வால்பேப்பர்",
    "nav.liveLockscreen": "நேரடி பூட்டுத்திரை",
    "nav.match": "திருமணப் பொருத்தம்",
    "region.activePrefix": "செயலில் உள்ள முறை:",
    "region.change": "மாற்று",
    "deity.title": "தெய்வம் & பீஜ மந்திர வால்பேப்பர்",
    "regional.title": "இந்திய மண்டல ஜோதிடம்",
    "regional.applyAll": "எல்லா சேவைகளிலும் பயன்படுத்து",
    "chat.title": "ஜாதக நினைவோடு ஜோதிட உரையாடல்",
    "pricing.title": "இலவசமாக தொடங்குங்கள், HD படத்திற்கு மட்டுமே கட்டணம்",
    "gen.stylesLabel": "வடிவமைப்பு & அழகியல் பாணிகள்",
    "gen.emptyTitle": "உங்கள் நேரடி திரை முன்னோட்டம்",
    "gen.emptyBody": "பிறப்பு விவரங்களை உள்ளிட்டு கீழே அழுத்துங்கள் — உங்கள் யந்திரம் மற்றும் ஜாதக வால்பேப்பர் இங்கே நேரடியாக உருவாகும்.",
    "gen.emptyCta": "என் வால்பேப்பரை உருவாக்கு",
  },
  bn: {
    "nav.chart": "কুষ্ঠী",
    "nav.wheel": "চক্র",
    "nav.dasha": "দশা",
    "nav.rashifal": "রাশিফল",
    "nav.pricing": "মূল্য",
    "nav.explore": "আরও",
    "nav.createChart": "কুষ্ঠী তৈরি করুন",
    "nav.deityMantra": "দেবতা মন্ত্র আর্ট",
    "nav.regional": "আঞ্চলিক জ্যোতিষ",
    "nav.jyotishaChat": "জ্যোতিষ চ্যাট",
    "nav.childWallpaper": "শিশু ওয়ালপেপার",
    "nav.liveLockscreen": "লাইভ লকস্ক্রিন",
    "nav.match": "যোটক বিচার",
    "region.activePrefix": "সক্রিয় আঞ্চলিক পদ্ধতি:",
    "region.change": "পরিবর্তন করুন",
    "deity.title": "দেবতা ও বীজ মন্ত্র ওয়ালপেপার",
    "regional.title": "সর্বভারতীয় আঞ্চলিক জ্যোতিষ",
    "regional.applyAll": "সমগ্র অ্যাপে প্রয়োগ করুন",
    "chat.title": "কুষ্ঠী স্মৃতিসহ জ্যোতিষ চ্যাট",
    "pricing.title": "বিনামূল্যে শুরু করুন, কেবল HD আর্টওয়ার্কের মূল্য দিন",
    "gen.stylesLabel": "ডিজাইন ও নান্দনিক স্টাইল",
    "gen.emptyTitle": "আপনার লাইভ লক-স্ক্রিন প্রিভিউ",
    "gen.emptyBody": "জন্ম বিবরণ দিন এবং নিচে ক্লিক করুন — আপনার সঠিক যন্ত্র ও কুষ্ঠী ওয়ালপেপার এখানে লাইভ তৈরি হবে।",
    "gen.emptyCta": "আমার ওয়ালপেপার তৈরি করুন",
  },
};

export function translate(lang: AppLanguage, key: TranslationKey): string {
  return TRANSLATIONS[lang]?.[key] ?? EN[key];
}

export type { TranslationKey };
