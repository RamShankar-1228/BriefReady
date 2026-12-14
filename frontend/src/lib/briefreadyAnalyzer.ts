import type {
  AmbiguityFinding,
  AnalysisResult,
  ChecklistItem,
  ClassifiedRequirement,
  ClientQuestion,
  ContradictionFinding,
  EvidenceSpan,
  MissingInformation,
  PriorityLevel,
  RequirementCandidate,
  SourceReference,
} from "../types/briefready";

const ALLOWED_CATEGORIES = new Set([
  "deliverable",
  "platform",
  "feature",
  "user_role",
  "integration",
  "database",
  "security",
  "performance",
  "accessibility",
  "design_constraint",
  "timeline",
  "content_dependency",
  "budget",
]);

// Unicode-safe token boundaries that behave identically in Python and JS (unlike ASCII-only \b).
const DEV_WB_L = "(?<![\\u0900-\\u097FA-Za-z0-9_])";
const DEV_WB_R = "(?![\\u0900-\\u097FA-Za-z0-9_])";

const DEVANAGARI_CHAR_RE = /[\u0900-\u097F]/g;
const LATIN_WORD_RE = /\b[A-Za-z]{2,}\b/g;

const STRONG_HINGLISH_WORDS = new Set([
  "mujhe", "mujhko", "hamein", "hame", "hume", "humein", "humko",
  "chahiye", "chaiye", "chahie", "chahta", "chahti", "chahte",
  "jisme", "jismein", "jiske", "jiski", "jiska", "jinme",
  "hona", "honi", "honge", "hoga", "hogi", "hain", "hai",
  "banao", "banani", "banana", "banwana", "banwani", "banaye", "banayein", "banakar",
  "nahi", "nahin", "mat", "abhi", "aur", "bhi", "ek", "kuch",
  "jaldi", "sasta", "sasti", "achha", "accha", "badhiya", "badiya",
  "aasaan", "asan", "tez", "baad", "karna", "karni", "karne", "karo", "karke",
  "sake", "sakein", "sakte", "sakti", "dijiye", "denge", "dunga", "dein",
  "bhejenge", "bhejunga", "bhej", "bhejna",
  "hamare", "humare", "hamara", "humara", "hamari", "humari", "mere", "mera", "meri", "apne", "apna", "apni",
  "liye", "mein", "lekin", "magar", "halanki", "agar", "bina",
  "zaroorat", "zarurat", "jarurat", "jaroorat", "samay", "tarikh", "tithi",
  "hafte", "mahine", "mahino", "din", "dino", "wala", "wali", "wale",
  "paisa", "paise", "rupaye", "rupees", "dukan", "dokan", "grahak", "vyapar", "karobar",
  "shamil", "bhavishya", "pehle", "dusre", "doosre", "kaam", "kam", "jyada", "zyada",
]);

const SECONDARY_HINGLISH_WORDS = new Set([
  "me", "ho", "par", "se", "ko", "ki", "ka", "ke", "pe", "ya", "hi", "kar", "de", "do",
]);

const ENGLISH_STRUCTURAL_WORDS = new Set([
  "the", "and", "for", "with", "build", "create", "develop", "make",
  "want", "need", "needs", "should", "must", "will", "that", "where",
  "which", "this", "from", "within", "without", "does", "not", "have",
  "has", "are", "can", "please", "include", "support", "require",
  "requires", "allow", "enable", "actually", "however", "although",
]);

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  hi: "Hindi (Devanagari)",
  hinglish: "Hinglish",
  mixed: "Mixed (English + Hindi/Hinglish)",
};

export function detectLanguage(sourceText: string): string {
  if (typeof sourceText !== "string" || !sourceText.trim()) return "en";

  const devanagariMatches = sourceText.match(DEVANAGARI_CHAR_RE);
  const devanagariChars = devanagariMatches ? devanagariMatches.length : 0;
  const latinWords = (sourceText.match(LATIN_WORD_RE) ?? []).map((w) => w.toLowerCase());
  const latinCount = latinWords.length;

  let englishStructHits = 0;
  let strongHinglishHits = 0;
  let secondaryHinglishHits = 0;
  for (const w of latinWords) {
    if (ENGLISH_STRUCTURAL_WORDS.has(w)) englishStructHits += 1;
    if (STRONG_HINGLISH_WORDS.has(w)) strongHinglishHits += 1;
    if (SECONDARY_HINGLISH_WORDS.has(w)) secondaryHinglishHits += 1;
  }

  if (devanagariChars >= 3) {
    if (englishStructHits >= 2 || (latinCount >= 5 && latinCount * 6 >= devanagariChars)) {
      return "mixed";
    }
    return "hi";
  }

  if (strongHinglishHits >= 2 || (strongHinglishHits >= 1 && secondaryHinglishHits >= 2)) {
    if (englishStructHits >= 2) {
      return "mixed";
    }
    return "hinglish";
  }

  return "en";
}

export function getLanguageLabel(language: string): string {
  return LANGUAGE_LABELS[language] ?? "English";
}

const LOCALIZED_QUESTIONS: Record<string, { hi: string; hinglish: string }> = {
  missing_deadline: {
    hi: "प्रोजेक्ट की सटीक डिलीवरी तारीख या समय-सीमा क्या है?",
    hinglish: "Project ki exact expected delivery date ya timeline kya hai?",
  },
  missing_business: {
    hi: "आपके व्यवसाय या ब्रांड का नाम क्या है और यह क्या सेवाएं प्रदान करता है?",
    hinglish: "Aapke business ya brand ka naam kya hai, aur yeh kya karta hai?",
  },
  missing_content_date: {
    hi: "वेबसाइट/ऐप के लिए सामग्री, टेक्स्ट और इमेज किस तारीख तक उपलब्ध कराई जाएंगी?",
    hinglish: "Content, text aur images kis date tak provide kiye jayenge?",
  },
  missing_acceptance: {
    hi: "प्रोजेक्ट को पूर्ण और स्वीकृत मानने के लिए कौन सी शर्तें पूरी होनी चाहिए?",
    hinglish: "Project ko complete aur approved maanne ke liye kya conditions puri honi chahiye?",
  },
  missing_contact_func: {
    hi: "क्या कॉन्टैक्ट सेक्शन में केवल जानकारी दिखानी है या वर्किंग कॉन्टैक्ट फॉर्म भी चाहिए?",
    hinglish: "Kya contact section me sirf static details chahiye ya ek working contact form bhi hona chahiye?",
  },
  missing_budget: {
    hi: "इस प्रोजेक्ट के लिए आपका अनुमानित बजट क्या है?",
    hinglish: "Is project ke liye aapka approximate budget range kya hai?",
  },
  missing_mobile_platform: {
    hi: "मोबाइल ऐप किन प्लेटफॉर्म (iOS, Android, या दोनों) के लिए बनाया जाना है?",
    hinglish: "Mobile app kin platforms (iOS, Android, ya dono) par support hona chahiye?",
  },
  missing_required_features: {
    hi: "प्रारंभिक संस्करण में कौन से विशिष्ट पेज या मुख्य फीचर्स शामिल होने चाहिए?",
    hinglish: "Initial release me kaunse specific pages ya core features include hone chahiye?",
  },
  missing_target_audience: {
    hi: "प्रमुख उपयोगकर्ता (target users) कौन हैं और उनकी क्या भूमिकाएं होंगी?",
    hinglish: "Primary target users kaun hain aur unke kya roles honge?",
  },
  missing_design_refs: {
    hi: "क्या आपके पास कोई वायरफ्रेम, मॉकअप या ब्रांड गाइडलाइंस साझा करने के लिए उपलब्ध हैं?",
    hinglish: "Kya aapke paas share karne ke liye existing wireframes, mockups ya brand guidelines hain?",
  },
  missing_integrations: {
    hi: "कौन सी विशिष्ट थर्ड-पार्टी सेवाएं या पेमेंट/API प्रोवाइडर (जैसे Razorpay, Stripe, UPI) इंटीग्रेट करने हैं?",
    hinglish: "Kaunse specific third-party services ya payment/API providers (jaise Razorpay, Stripe, UPI) integrate karne hain?",
  },
  missing_security: {
    hi: "कौन से सुरक्षा मानक या अनुपालन नियम (जैसे HTTPS, 2FA, डेटा एन्क्रिप्शन) लागू होने चाहिए?",
    hinglish: "Kaunse security controls ya compliance standards (jaise HTTPS, 2FA, encryption) required hain?",
  },
  missing_maintenance: {
    hi: "लॉन्च के बाद होस्टिंग, डिप्लॉयमेंट और नियमित रखरखाव कौन संभालेगा?",
    hinglish: "Launch ke baad hosting, deployment aur ongoing maintenance kaun manage karega?",
  },
  amb_design: {
    hi: "आप किस प्रकार की डिज़ाइन शैली या विज़ुअल रेफरेंस पसंद करते हैं?",
    hinglish: "Aap kis design style ya visual reference ko prefer karte hain?",
  },
  amb_scope: {
    hi: "प्रारंभिक संस्करण में कौन से विशिष्ट फीचर्स शामिल किए जाने चाहिए?",
    hinglish: "Initial version me kaunse exact features include hone chahiye?",
  },
  amb_timeline: {
    hi: "प्रोजेक्ट की सटीक डिलीवरी तारीख या समय-सीमा क्या है?",
    hinglish: "Project ki exact expected delivery date ya timeline kya hai?",
  },
  amb_usability: {
    hi: "उपयोगकर्ताओं के लिए कौन से कार्य सबसे सरल और सहज होने चाहिए?",
    hinglish: "Users ke liye kaunse workflows sabse easy aur simple hone chahiye?",
  },
  amb_performance: {
    hi: "आप किस लोडिंग समय या परफॉर्मेंस लक्ष्य की अपेक्षा करते हैं?",
    hinglish: "Aapka expected loading time ya performance target kya hai?",
  },
  amb_budget: {
    hi: "इस प्रोजेक्ट के लिए आपका अनुमानित बजट क्या है?",
    hinglish: "Is project ke liye aapka approximate budget range kya hai?",
  },
  amb_quality: {
    hi: "कौन से विशिष्ट गुणवत्ता मानक या स्वीकृति मापदंड पूरे होने चाहिए?",
    hinglish: "Kaunse specific quality standards ya acceptance criteria meet hone chahiye?",
  },
  amb_security: {
    hi: "कौन सी सुरक्षा आवश्यकताएं या सुरक्षा उपाय अपेक्षित हैं?",
    hinglish: "Kaunsi specific security requirements ya protections expected hain?",
  },
  amb_scalability: {
    hi: "सिस्टम को कितने उपयोगकर्ताओं या ट्रैफिक लोड को सपोर्ट करना चाहिए?",
    hinglish: "System ko kitne user volume ya traffic load ko support karna chahiye?",
  },
  amb_design_ref: {
    hi: "क्या आप 1-2 वेबसाइट या डिज़ाइन रेफरेंस साझा कर सकते हैं जिन्हें हम फॉलो करें?",
    hinglish: "Kya aap 1-2 visual design references share kar sakte hain jinhe hum match karein?",
  },
  amb_full_scope: {
    hi: "कौन से विशिष्ट फीचर्स अनिवार्य रूप से शामिल किए जाने चाहिए?",
    hinglish: "Kaunse specific features zaroor include hone chahiye?",
  },
  con_authentication: {
    hi: "क्या प्रोजेक्ट में लॉगिन/ऑथेंटिकेशन फीचर शामिल होना चाहिए या नहीं?",
    hinglish: "Kya project me login/authentication functionality include honi chahiye ya nahi?",
  },
  con_contact_form: {
    hi: "क्या प्रोजेक्ट में वर्किंग कॉन्टैक्ट फॉर्म शामिल होना चाहिए या नहीं?",
    hinglish: "Kya project me working contact form include hona chahiye ya nahi?",
  },
  con_mobile_support: {
    hi: "क्या एप्लिकेशन को मोबाइल डिवाइस सपोर्ट करना चाहिए या केवल डेस्कटॉप के लिए होना चाहिए?",
    hinglish: "Kya application mobile devices par responsive hona chahiye ya sirf desktop-only?",
  },
  con_online_payments: {
    hi: "क्या प्रोजेक्ट में ऑनलाइन पेमेंट/भुगतान सुविधा शामिल होनी चाहिए या नहीं?",
    hinglish: "Kya project me online payment / payment gateway include hona chahiye ya nahi?",
  },
  con_admin_dashboard: {
    hi: "क्या प्रोजेक्ट में एडमिन डैशबोर्ड/पैनल शामिल होना चाहिए या नहीं?",
    hinglish: "Kya project me admin dashboard/panel include hona chahiye ya nahi?",
  },
  con_booking_system: {
    hi: "क्या प्रोजेक्ट में बुकिंग सिस्टम शामिल होना चाहिए या नहीं?",
    hinglish: "Kya project me booking system include hona chahiye ya nahi?",
  },
};

function localizeQuestion(key: string, language: string, fallbackEn: string): string {
  if (language === "en") return fallbackEn;
  const bucket = LOCALIZED_QUESTIONS[key];
  if (!bucket) return fallbackEn;
  if (language === "hi") return bucket.hi || fallbackEn;
  return bucket.hinglish || fallbackEn;
}

const MONTH_NAMES =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const HINDI_MONTH_NAMES =
  "जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर";

const PLATFORM_DEVICE =
  "(?:mobile|desktop|web|ios|android|tablet|windows|macos|linux)";

const EXTRACTION_PATTERNS: Array<[string, RegExp]> = [
  [
    "platform",
    new RegExp(
      `\\b(?:cross[- ]platform\\s+(?:mobile\\s+)?app(?:lication)?|` +
        `progressive\\s+web\\s+app(?:lication)?|pwa|` +
        `mobile\\s+application|mobile\\s+app|` +
        `ios\\s+app(?:lication)?|android\\s+app(?:lication)?|` +
        `desktop\\s+application|desktop\\s+app|` +
        `(?:(?:works?|runs?|operates?|available|accessible|supported?)\\s+(?:on|across)\\s+)?` +
        `${PLATFORM_DEVICE}(?:\\s*,\\s*${PLATFORM_DEVICE}){0,3}(?:,?\\s+(?:and|&|or)\\s+${PLATFORM_DEVICE})|` +
        `(?:works?|runs?|operates?|available|accessible|supported?)\\s+(?:on|across)\\s+${PLATFORM_DEVICE}(?:\\s+devices?)?)\\b|` +
        `${DEV_WB_L}(?:मोबाइल\\s+एप्लिकेशन|मोबाइल\\s+ऐप|एंड्रॉइड\\s+ऐप|आईओएस\\s+ऐप|` +
        `क्रॉस[- ]प्लेटफॉर्म\\s+ऐप|डेस्कटॉप\\s+ऐप|वेब\\s+एप्लिकेशन|वेब\\s+ऐप)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "deliverable",
    new RegExp(
      `\\b(?:e-?commerce\\s+(?:store|website|web\\s+app(?:lication)?|platform)|` +
        `online\\s+(?:store|shop|marketplace|portal)|customer\\s+portal|` +
        `booking\\s+(?:portal|website|app(?:lication)?)|portfolio\\s+(?:website|site|page)|` +
        `business\\s+website|company\\s+website|saas\\s+(?:platform|dashboard|web\\s+app(?:lication)?)|` +
        `online\\s+dukan|online\\s+dokan|` +
        `web\\s+application|web\\s+app|web\\s+portal|website|` +
        `landing\\s+page|homepage|home\\s+page|contact\\s+section|` +
        `contact\\s+page|services\\s+page|about\\s+page|pricing\\s+page|` +
        `admin\\s+dashboard|admin\\s+panel|analytics\\s+dashboard|dashboard|blog)\\b|` +
        `${DEV_WB_L}(?:ई-?कॉमर्स\\s+(?:वेबसाइट|स्टोर|ऐप|प्लेटफॉर्म)|ऑनलाइन\\s+(?:स्टोर|शॉप|दुकान|पोर्टल|मार्केटप्लेस)|` +
        `पोर्टफोलियो\\s+(?:वेबसाइट|साइट|पेज)|बुकिंग\\s+(?:पोर्टल|वेबसाइट|ऐप)|` +
        `फूड\\s+डिलीवरी\\s+(?:ऐप|प्लेटफॉर्म|वेबसाइट)|कोर्स\\s+(?:प्लेटफॉर्म|वेबसाइट|पोर्टल)|` +
        `हॉस्पिटल\\s+(?:पोर्टल|सिस्टम)|क्लिनिक\\s+(?:वेबसाइट|पोर्टल|ऐप)|` +
        `एडमिन\\s+(?:डैशबोर्ड|पैनल)|डैशबोर्ड|होमपेज|होम\\s+पेज|लैंडिंग\\s+पेज|` +
        `कॉन्टैक्ट\\s+(?:पेज|सेक्शन)|संपर्क\\s+(?:पेज|फॉर्म|सेक्शन)|` +
        `सर्विस(?:ेस|ेज|ेज़)?\\s+पेज|सेवाएं\\s+पेज|अबाउट\\s+पेज|प्राइसिंग\\s+पेज|ब्लॉग|वेबसाइट|पोर्टल|ऐप)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "feature",
    new RegExp(
      `\\b(?:contact\\s+form|user\\s+authentication|login\\s+(?:functionality|system)|` +
        `user\\s+login|login|sign\\s*up|user\\s+registration|registration|authentication|` +
        `search\\s+functionality|search|online\\s+payments?|` +
        `payment\\s+(?:processing|gateway|system)|payments?|` +
        `shopping\\s+cart|checkout|booking\\s+system|appointment\\s+booking|online\\s+booking|` +
        `order\\s+tracking|delivery\\s+tracking|inventory\\s+management|product\\s+catalog(?:ue)?|` +
        `menu\\s+management|order\\s+management|course\\s+upload|progress\\s+tracking|` +
        `email\\s+notifications?|push\\s+notifications?|notifications?|` +
        `file\\s+uploads?|document\\s+uploads?|analytics|reporting|` +
        `live\\s+chat|chat\\s+support|invoice\\s+generation|subscription\\s+billing)\\b|` +
        `${DEV_WB_L}(?:कॉन्टैक्ट\\s+फॉर्म|संपर्क\\s+फॉर्म|यूजर\\s+लॉगिन|लॉगिन(?:\\s+(?:सुविधा|सिस्टम))?|साइन\\s*अप|` +
        `रजिस्ट्रेशन|पंजीकरण|ऑथेंटिकेशन|प्रमाणीकरण|` +
        `ऑनलाइन\\s+(?:पेमेंट|भुगतान)(?:\\s+(?:गेटवे|सिस्टम))?|पेमेंट\\s+(?:गेटवे|सिस्टम)|भुगतान\\s+(?:गेटवे|सुविधा|प्रणाली|सिस्टम)|पेमेंट|भुगतान|` +
        `शॉपिंग\\s+कार्ट|चेकआउट|बुकिंग\\s+सिस्टम|अपॉइंटमेंट\\s+बुकिंग|ऑनलाइन\\s+बुकिंग|टिकट\\s+बुकिंग|होटल\\s+बुकिंग|` +
        `सर्च(?:\\s+सुविधा)?|खोज\\s+सुविधा|नोटिफिकेशन|ईमेल\\s+नोटिफिकेशन|` +
        `फाइल\\s+अपलोड|एनालिटिक्स|रिपोर्टिंग|लाइव\\s+चैट|चैट\\s+सपोर्ट|` +
        `ऑर्डर\\s+ट्रैकिंग|डिलीवरी\\s+ट्रैकिंग|इन्वेंट्री\\s+मैनेजमेंट|प्रोडक्ट\\s+कैटलॉग|इनवॉइस\\s+जनरेशन|बिलिंग)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "user_role",
    new RegExp(
      `\\b(?:role[- ]based\\s+access(?:\\s+control)?|rbac|user\\s+roles?|` +
        `admin\\s+role|customer\\s+role|staff\\s+role|multi[- ]tenant|` +
        `permissions?\\s+management)\\b|` +
        `${DEV_WB_L}(?:रोल[- ]बेस्ड\\s+एक्सेस|यूजर\\s+रोल्स?|एडमिन\\s+रोल|ग्राहक\\s+रोल|स्टाफ\\s+रोल|मल्टी[- ]टेनेंट)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "integration",
    new RegExp(
      `\\b(?:rest\\s+api|graphql\\s+api|api\\s+integrations?|` +
        `third[- ]party\\s+(?:apis?|integrations?)|crm\\s+integration|` +
        `erp\\s+integration|stripe(?:\\s+integration)?|paypal(?:\\s+integration)?|` +
        `razorpay(?:\\s+integration)?|upi(?:\\s+payments?|\\s+integration)?|` +
        `paytm(?:\\s+integration)?|phonepe(?:\\s+integration)?|whatsapp(?:\\s+integration)?|` +
        `google\\s+analytics|webhooks?|\\bapis?\\b)\\b|` +
        `${DEV_WB_L}(?:रेज़रपे|स्ट्राइप|पेपाल|यूपीआई(?:\\s+भुगतान)?|पेटीएम|फोनपे|व्हाट्सएप\\s+इंटीग्रेशन|एपीआई\\s+इंटीग्रेशन|थर्ड[- ]पार्टी\\s+इंटीग्रेशन)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "database",
    new RegExp(
      `\\b(?:postgresql|postgres|mysql|mongodb|firebase|supabase|sql\\s+database|nosql\\s+database|database)\\b|` +
        `${DEV_WB_L}(?:डेटाबेस|माईएसक्यूएल|पोस्टग्रेएसक्यूएल|मोंगोडीबी|फायरबेस)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "security",
    new RegExp(
      `\\b(?:two[- ]factor\\s+authentication|multi[- ]factor\\s+authentication|2fa|mfa|single\\s+sign[- ]on|sso|oauth(?:\\s*2(?:\\.0)?)?|data\\s+encryption|encryption|https|ssl|gdpr(?:\\s+compliance)?|hipaa(?:\\s+compliance)?|soc\\s*2)\\b|` +
        `${DEV_WB_L}(?:डेटा\\s+एन्क्रिप्शन|एन्क्रिप्शन|टू[- ]फैक्टर\\s+ऑथेंटिकेशन|एसएसएल)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "performance",
    new RegExp(
      `\\b(?:under\\s+\\d+(?:\\.\\d+)?\\s*(?:seconds?|secs?|ms)|sub[- ]second|99\\.9%\\s*uptime|high\\s+availability|caching|cdn|seo\\s+optimization|seo[- ]friendly)\\b|` +
        `${DEV_WB_L}(?:एसईओ\\s+फ्रेंडली|एसईओ\\s+ऑप्टिमाइजेशन|हाई\\s+अवेलेबिलिटी)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "accessibility",
    new RegExp(
      `\\b(?:wcag(?:\\s+2\\.[012](?:\\s+(?:aa|aaa))?)?|screen\\s+reader(?:\\s+support)?|keyboard\\s+navigation|ada\\s+compliant|accessibility)\\b|` +
        `${DEV_WB_L}(?:एक्सेसिबिलिटी|स्क्रीन\\s+रीडर\\s+सपोर्ट)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "design_constraint",
    new RegExp(
      `\\b(?:mobile[- ]friendly|mobile\\s+responsive|responsive|simple|modern|minimalist|minimal|desktop[- ]only|dark\\s+mode|brand\\s+guidelines|sirf\\s+desktop|aasaan|asan)\\b|` +
        `${DEV_WB_L}(?:मोबाइल\\s+रिस्पॉन्सिव|मोबाइल[- ]फ्रेंडली|रिस्पॉन्सिव|आधुनिक|मॉडर्न|` +
        `सरल|आसान|सिंपल|मिनिमल|डार्क\\s+मोड|केवल\\s+डेस्कटॉप|सिर्फ\\s+डेस्कटॉप)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "timeline",
    new RegExp(
      `\\b(?:quickly|asap|as\\s+soon\\s+as\\s+possible|jaldi(?:\\s+se\\s+jaldi)?|` +
        `deadline\\s+abhi\\s+(?:confirm|fix|final|decide)\\s+(?:nahi|nahin|nhi)\\s+(?:hai|hui)|` +
        `within\\s+\\d+\\s+(?:hours?|days?|weeks?|months?)|` +
        `in\\s+\\d+\\s+(?:days?|weeks?|months?)|` +
        `\\d+\\s+(?:din|dino|hafte|hafto|mahine|mahino|week|weeks|days?|months?)\\s+(?:me|mein|ke\\s+andar)|` +
        `(?:by|before)\\s+(?:${MONTH_NAMES})\\s+\\d{1,2}(?:,?\\s+\\d{4})?|` +
        `(?:by|before)\\s+\\d{1,2}\\s+(?:${MONTH_NAMES})(?:,?\\s+\\d{4})?|` +
        `\\d{1,2}\\s+(?:${MONTH_NAMES})\\s+tak|` +
        `(?:${MONTH_NAMES})\\s+\\d{1,2}\\s+tak|` +
        `(?:by|before)\\s+\\d{4}-\\d{2}-\\d{2}|` +
        `(?:by|before)\\s+\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|` +
        `(?:by|before)\\s+q[1-4]\\s+\\d{4})\\b|` +
        `${DEV_WB_L}(?:जल्दी(?:\\s+से\\s+जल्दी)?|तुरंत|` +
        `डेडलाइन\\s+अभी\\s+(?:तय|कन्फर्म|फिक्स)\\s+नहीं\\s+है|` +
        `तारीख\\s+अभी\\s+(?:तय|कन्फर्म)\\s+नहीं\\s+है|` +
        `\\d+\\s+(?:दिन|दिनों|हफ्ते|हफ्तों|सप्ताह|महीने|महीनों)\\s+(?:में|के\\s+अंदर)|` +
        `\\d{1,2}\\s+(?:${HINDI_MONTH_NAMES})\\s+तक)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "content_dependency",
    new RegExp(
      `\\b(?:provide|send|share|supply)\\s+(?:some\\s+|the\\s+|all\\s+)?(?:content|text|images|copy|details|assets)\\s+(?:later|afterwards|soon)\\b|` +
        `\\b(?:content|text|images|photos|details)\\s+(?:baad\\s+me|baad\\s+mein)\\s+(?:bhejenge|bhejunga|denge|dunga|share\\s+karenge|provide\\s+karenge)\\b|` +
        `${DEV_WB_L}(?:सामग्री|कंटेंट|टेक्स्ट|इमेज|फोटो)\\s+बाद\\s+में\\s+(?:भेजेंगे|देंगे|शेयर\\s+करेंगे)${DEV_WB_R}`,
      "gi"
    ),
  ],
  [
    "budget",
    new RegExp(
      `(?:\\bbudget\\s+(?:of\\s+|is\\s+|around\\s+|under\\s+|up\\s+to\\s+|lagbhag\\s+|karib\\s+)?(?:[$€£₹]\\s?\\d[\\d,]*(?:\\.\\d+)?[kKmM]?|\\d[\\d,]*(?:\\.\\d+)?\\s*(?:USD|EUR|GBP|INR|rs\\.?|rupees?|lakh|lakhs|hazar|hazaar))\\b|` +
        `\\b(?:under|below|max(?:imum)?|up\\s+to)\\s+[$€£₹]\\s?\\d[\\d,]*(?:\\.\\d+)?[kKmM]?\\b|` +
        `[$€£₹]\\s?\\d[\\d,]*(?:\\.\\d+)?[kKmM]?\\s*(?:-|to)\\s*[$€£₹]?\\s?\\d[\\d,]*(?:\\.\\d+)?[kKmM]?\\b|` +
        `${DEV_WB_L}बजट\\s+(?:लगभग\\s+|करीब\\s+)?(?:₹\\s?\\d[\\d,]*(?:\\.\\d+)?|\\d[\\d,]*(?:\\.\\d+)?\\s*(?:रुपये|लाख|हजार|हज़ार))${DEV_WB_R})`,
      "gi"
    ),
  ],
];

const UNCLEAR_TERMS: Record<string, string> = {
  modern: "The term 'modern' is subjective and needs design clarification.",
  simple: "The term 'simple' is subjective and needs a clearer definition.",
  quickly: "The timeline is vague. A specific deadline is required.",
  asap: "The timeline is vague. A specific deadline is required.",
  "as soon as possible": "The timeline is vague. A specific deadline is required.",
  minimal: "The term 'minimal' is subjective and needs visual references.",
  minimalist: "The term 'minimalist' is subjective and needs visual references.",
  jaldi: "The timeline ('jaldi') is vague. A specific deadline is required.",
  "jaldi se jaldi": "The timeline ('jaldi se jaldi') is vague. A specific deadline is required.",
  aasaan: "The term 'aasaan' is subjective and needs clearer usability details.",
  asan: "The term 'asan' is subjective and needs clearer usability details.",
  "जल्दी": "समय-सीमा ('जल्दी') अस्पष्ट है। एक सटीक तारीख आवश्यक है।",
  "जल्दी से जल्दी": "समय-सीमा ('जल्दी से जल्दी') अस्पष्ट है। एक सटीक तारीख आवश्यक है।",
  "तुरंत": "समय-सीमा ('तुरंत') अस्पष्ट है। एक सटीक तारीख आवश्यक है।",
  "आधुनिक": "'आधुनिक' डिज़ाइन अपेक्षा व्यक्तिपरक है और स्पष्ट रेफरेंस की आवश्यकता है।",
  "मॉडर्न": "'मॉडर्न' डिज़ाइन अपेक्षा व्यक्तिपरक है और स्पष्ट रेफरेंस की आवश्यकता है।",
  "सरल": "'सरल' दायरा अस्पष्ट है और स्पष्ट फीचर सूची आवश्यक है।",
  "सिंपल": "'सिंपल' दायरा अस्पष्ट है और स्पष्ट फीचर सूची आवश्यक है।",
  "आसान": "'आसान' उपयोगिता अपेक्षा अस्पष्ट है।",
  "मिनिमल": "'मिनिमल' डिज़ाइन के लिए विज़ुअल रेफरेंस आवश्यक हैं।",
};

const UNCERTAIN_TIMELINE_RE =
  /(?:abhi\s+(?:confirm|fix|final|decide)\s+(?:nahi|nahin|nhi)|अभी\s+(?:तय|कन्फर्म|फिक्स)\s+नहीं)/i;

const LEADING_NEGATION_PATTERN = new RegExp(
  `(?:\\b(?:do\\s+not|don't|does\\s+not|doesn't|should\\s+not|shouldn't|` +
    `must\\s+not|mustn't|will\\s+not|won't|cannot|can't|need\\s+not|` +
    `not\\s+(?:required|needed|necessary|want|include|support|build|add|have))\\b` +
    `(?:\\s+(?:include|support|build|add|have|need|require|implement|create|want|use|offer|provide))?|` +
    `\\b(?:exclude|excluding|without|skip|omit|avoid|no\\s+need\\s+for|no|bina|mat\\s+(?:banao|add\\s+karo|lagao|rakho|rakhna))\\b|` +
    `${DEV_WB_L}(?:बिना|मत\\s+(?:बनाओ|जोड़ो|रखो|लगाओ|शामिल\\s+करो))${DEV_WB_R})` +
    `(?:\\s+(?:a|an|the|any|support\\s+for|online|ek|koi|किसी|कोई)){0,4}$`,
  "i"
);

const COORDINATED_NEGATION_PATTERN =
  /\b(?:do\s+not|don't|does\s+not|doesn't|should\s+not|shouldn't|must\s+not|mustn't|will\s+not|won't|cannot|can't|without|exclude|excluding|no|bina)\b[^.!?;,।॥\n]{0,45}\b(?:and|or|nor|aur|ya)(?:\s+(?:a|an|the|any))?$/i;

const TRAILING_NEGATION_PATTERN = new RegExp(
  `^(?:(?:functionality|feature|features|support|system|module|page|section|ki|ka|ke|bhi|abhi|सिस्टम|सुविधा|प्रणाली|पैनल|पेज|भी|अभी|की|का|के)\\s+){0,3}` +
    `(?:(?:is|are|will\\s+be|should\\s+be)\\s+` +
    `(?:not\\s+(?:required|needed|necessary|included|supported|wanted|in\\s+scope)|excluded|omitted|out\\s+of\\s+scope|unnecessary)\\b|` +
    `(?:not\\s+required|not\\s+needed|out\\s+of\\s+scope)\\b|` +
    `(?:nahi|nahin|nhi|ni)\\s+(?:chahiye|chaiye|chahie|hona\\s+chahiye|honi\\s+chahiye|karna|karni|hoga|hogi|rakhna|chahiye\\s+abhi)\\b|` +
    `(?:ki\\s+)?(?:zaroorat|zarurat|jarurat|jaroorat)\\s+(?:nahi|nahin|nhi)\\b|` +
    `mat\\s+(?:banao|add\\s+karo|dalo|rakho|rakhna|lagao|banwana)\\b|` +
    `shamil\\s+(?:nahi|nahin|nhi)\\b|` +
    `hata\\s+do\\b|` +
    `नहीं\\s+(?:चाहिए|होना\\s+चाहिए|होनी\\s+चाहिए|रखना|जोड़ना|बनाना|होगा|होगी)${DEV_WB_R}|` +
    `(?:की\\s+)?(?:ज़रूरत|जरूरत|आवश्यकता)\\s+नहीं${DEV_WB_R}|` +
    `आवश्यक\\s+नहीं${DEV_WB_R}|` +
    `मत\\s+(?:बनाओ|जोड़ो|रखो|लगाओ|शामिल\\s+करो)${DEV_WB_R}|` +
    `शामिल\\s+नहीं${DEV_WB_R})`,
  "i"
);

const CONDITIONAL_CLAUSE_PATTERN = new RegExp(
  `\\b(?:if\\s+(?:budget|needed|necessary|possible|required|time)|optional(?:ly)?|maybe|might\\s+(?:add|include|need)|` +
    `nice\\s+to\\s+have|agar\\s+(?:budget|zaroorat|zarurat|time|samay)|shayad|optional\\s+hai)\\b|` +
    `${DEV_WB_L}(?:अगर|यदि|शायद|वैकल्पिक)${DEV_WB_R}`,
  "i"
);

const CLAUSE_SPLIT_PATTERN = new RegExp(
  `[.!?;:।॥\\n]+|\\b(?:but|however|although|though|whereas|while|lekin|par|magar|halanki)\\b|` +
    `${DEV_WB_L}(?:लेकिन|परंतु|मगर|हालांकि|पर)${DEV_WB_R}`,
  "gi"
);

const MAX_CLAUSE_LOOKAROUND = 240;
const MAX_CONTRADICTIONS_PER_CATEGORY = 25;
export const MAX_SOURCE_TEXT_LENGTH = 50_000;

const AMBIGUOUS_PATTERNS: Array<[string, string, RegExp, string, string]> = [
  [
    "design",
    "amb_design",
    /\bmodern\b/gi,
    "The design style is subjective and needs a clearer reference.",
    "What design style or visual reference do you prefer?",
  ],
  [
    "scope",
    "amb_scope",
    /\bsimple\b/gi,
    "The expected scope and level of functionality are not defined.",
    "Which features should be included in the initial version?",
  ],
  [
    "timeline",
    "amb_timeline",
    /\bquickly\b/gi,
    "The word does not specify an actual deadline.",
    "What is the exact expected project delivery date?",
  ],
  [
    "timeline",
    "amb_timeline",
    /\basap\b/gi,
    "ASAP does not define a measurable delivery deadline.",
    "What is the exact expected project delivery date?",
  ],
  [
    "timeline",
    "amb_timeline",
    /\bas\s+soon\s+as\s+possible\b/gi,
    "This phrase does not define a measurable delivery deadline.",
    "What is the exact expected project delivery date?",
  ],
  [
    "usability",
    "amb_usability",
    /\buser[- ]friendly\b/gi,
    "The expected user experience is not described.",
    "Which user actions should be especially easy to complete?",
  ],
  [
    "usability",
    "amb_usability",
    /\beasy\s+to\s+use\b/gi,
    "The expected usability requirements are not specified.",
    "What tasks should users be able to complete easily?",
  ],
  [
    "usability",
    "amb_usability",
    /\bintuitive\b/gi,
    "Intuitive usability expectations are subjective.",
    "Which user workflows should be prioritized for simplicity?",
  ],
  [
    "performance",
    "amb_performance",
    /\bfast\b/gi,
    "No measurable performance expectation is provided.",
    "What loading time or performance target do you expect?",
  ],
  [
    "budget",
    "amb_budget",
    /\baffordable\b/gi,
    "The expected budget range is not defined.",
    "What is your approximate project budget?",
  ],
  [
    "budget",
    "amb_budget",
    /\bcheap\b/gi,
    "The acceptable cost range is subjective.",
    "What is your approximate project budget?",
  ],
  [
    "quality",
    "amb_quality",
    /\bhigh[- ]quality\b/gi,
    "The expected quality standard is not measurable.",
    "What specific quality standards or acceptance criteria should be met?",
  ],
  [
    "quality",
    "amb_quality",
    /\brobust\b/gi,
    "The expected reliability or fault-tolerance level is unspecified.",
    "What reliability, uptime, or error-handling standards are required?",
  ],
  [
    "security",
    "amb_security",
    /\bsecure\b/gi,
    "The required security controls are not specified.",
    "Which security requirements or protections are expected?",
  ],
  [
    "scalability",
    "amb_scalability",
    /\bscalable\b/gi,
    "The expected scale and growth requirements are undefined.",
    "What user volume or workload should the system support?",
  ],
  [
    "design",
    "amb_design",
    /\bprofessional\b/gi,
    "The expected professional appearance is subjective.",
    "Do you have brand guidelines or design references?",
  ],
  [
    "design",
    "amb_design_ref",
    /\bminimal(?:ist)?\b/gi,
    "Minimal design expectations are subjective without layout references.",
    "Can you share 1-2 visual layout references you want us to match?",
  ],
  [
    "scope",
    "amb_full_scope",
    /\bfull[- ]featured\b/gi,
    "The complete set of expected features is not listed.",
    "Which specific features must be included?",
  ],
  [
    "usability",
    "amb_usability",
    /\bseamless\b/gi,
    "The expected integration or handoff experience is not defined.",
    "Which workflows or integrations need to work without manual steps?",
  ],
  // Hindi (Devanagari) & Hinglish vague expressions
  [
    "timeline",
    "amb_timeline",
    new RegExp(`\\bjaldi(?:\\s+se\\s+jaldi)?\\b|${DEV_WB_L}(?:जल्दी(?:\\s+से\\s+जल्दी)?|तुरंत)${DEV_WB_R}`, "gi"),
    "No concrete delivery date or duration is specified.",
    "What is the exact expected project delivery date?",
  ],
  [
    "budget",
    "amb_budget",
    new RegExp(`\\b(?:sasta|sasti|kam\\s+budget)\\b|${DEV_WB_L}(?:सस्ता|सस्ती|कम\\s+बजट)${DEV_WB_R}`, "gi"),
    "The expected cost or budget range is not defined.",
    "What is your approximate project budget?",
  ],
  [
    "design",
    "amb_design",
    new RegExp(`\\b(?:achha|accha|badhiya|badiya)\\b|${DEV_WB_L}(?:आधुनिक|मॉडर्न|अच्छा|बढ़िया)${DEV_WB_R}`, "gi"),
    "The expected design quality or visual style is subjective.",
    "What design style or visual reference do you prefer?",
  ],
  [
    "scope",
    "amb_scope",
    new RegExp(`${DEV_WB_L}(?:सरल|सिंपल)${DEV_WB_R}`, "gi"),
    "The expected scope and level of functionality are not defined.",
    "Which features should be included in the initial version?",
  ],
  [
    "usability",
    "amb_usability",
    new RegExp(`\\b(?:aasaan|asan)\\b|${DEV_WB_L}आसान${DEV_WB_R}`, "gi"),
    "The expected usability requirements are not specified.",
    "What tasks should users be able to complete easily?",
  ],
  [
    "performance",
    "amb_performance",
    new RegExp(`\\btez\\b|${DEV_WB_L}(?:तेज़|तेज)${DEV_WB_R}`, "gi"),
    "No measurable performance expectation is provided.",
    "What loading time or performance target do you expect?",
  ],
  [
    "security",
    "amb_security",
    new RegExp(`${DEV_WB_L}सुरक्षित${DEV_WB_R}`, "gi"),
    "The required security controls are not specified.",
    "Which security requirements or protections are expected?",
  ],
];

const NEGATIVE_PREFIX_GUARD = new RegExp(
  `(?:\\b(?:do\\s+not|don't|does\\s+not|doesn't|should\\s+not|shouldn't|` +
    `must\\s+not|mustn't|will\\s+not|won't|cannot|can't|not|no|without|exclude|excluding|bina|mat)\\b|` +
    `${DEV_WB_L}(?:बिना|मत|नहीं)${DEV_WB_R})$`,
  "i"
);

const NEGATIVE_SUFFIX_GUARD = new RegExp(
  `^(?:(?:bhi|abhi|ki|ka|ke|भी|अभी|की|का|के)\\s+){0,2}` +
    `(?:\\b(?:nahi|nahin|nhi|ni)\\s+(?:chahiye|chaiye|chahie|hona|honi|karna|rakhna|hoga|hogi)\\b|` +
    `\\b(?:zaroorat|zarurat|jarurat|jaroorat)\\s+(?:nahi|nahin|nhi)\\b|` +
    `\\bmat\\s+(?:banao|add\\s+karo|lagao|rakho|rakhna|dalo)\\b|` +
    `\\bshamil\\s+(?:nahi|nahin|nhi)\\b|` +
    `नहीं\\s+(?:चाहिए|होना|होनी|रखना|जोड़ना|बनाना|होगा|होगी)${DEV_WB_R}|` +
    `(?:ज़रूरत|जरूरत|आवश्यकता)\\s+नहीं${DEV_WB_R}|` +
    `मत\\s+(?:बनाओ|जोड़ो|रखो|लगाओ)${DEV_WB_R}|` +
    `शामिल\\s+नहीं${DEV_WB_R})`,
  "i"
);

const SENTENCE_BOUNDARY = /[.!?;:।॥\n]+/g;

const PHASE_PATTERNS: Array<[RegExp, string]> = [
  [
    new RegExp(
      `\\b(?:phase\\s*(?:1|one|i)\\b|first\\s+phase\\b|initial\\s+(?:phase|release|version)\\b|` +
        `mvp\\b|v1(?:\\.0)?\\b|version\\s*1\\b|pehle\\s+phase\\b|pahle\\s+phase\\b|for\\s+now\\b|abhi\\s+ke\\s+liye\\b|abhi\\b)|` +
        `${DEV_WB_L}(?:पहले\\s+(?:फेज|चरण)|प्रारंभिक\\s+चरण|अभी\\s+के\\s+लिए|अभी)${DEV_WB_R}`,
      "i"
    ),
    "phase_1",
  ],
  [
    new RegExp(
      `\\b(?:phase\\s*(?:2|two|ii)\\b|second\\s+phase\\b|next\\s+phase\\b|later\\s+phase\\b|` +
        `future\\s+(?:phase|release|version)\\b|in\\s+the\\s+future\\b|post[- ]launch\\b|` +
        `v2(?:\\.0)?\\b|version\\s*2\\b|baad\\s+mein\\b|baad\\s+me\\b|future\\s+(?:mein|me)\\b|` +
        `bhavishya\\s+(?:mein|me)\\b|agla\\s+phase\\b|agle\\s+phase\\b)|` +
        `${DEV_WB_L}(?:दूसरे\\s+(?:फेज|चरण)|अगले\\s+(?:फेज|चरण)|बाद\\s+में|भविष्य\\s+में)${DEV_WB_R}`,
      "i"
    ),
    "phase_2",
  ],
  [
    new RegExp(
      `\\b(?:phase\\s*(?:3|three|iii)\\b|third\\s+phase\\b|v3(?:\\.0)?\\b|version\\s*3\\b)|` +
        `${DEV_WB_L}तीसरे\\s+(?:फेज|चरण)${DEV_WB_R}`,
      "i"
    ),
    "phase_3",
  ],
  [
    /\b(?:phase\s*(?:4|four|iv)\b|fourth\s+phase\b|v4(?:\.0)?\b|version\s*4\b)/i,
    "phase_4",
  ],
];

const CONTRADICTION_RULES: Array<[string, string, RegExp, RegExp, string, string]> = [
  [
    "authentication",
    "con_authentication",
    new RegExp(
      `\\b(?:must\\s+include|should\\s+include|will\\s+include|include|needs?|requires?|with|support|add|build)\\s+` +
        `(?:a\\s+|user\\s+)?(?:login(?:\\s+(?:functionality|system))?|authentication)\\b|` +
        `\\b(?:user\\s+)?(?:login(?:\\s+(?:functionality|system))?|authentication)\\s+` +
        `(?:(?:aur|and)\\s+[a-z0-9\\s]{2,28}\\s+)?(?:hona\\s+chahiye|honi\\s+chahiye|chahiye|chaiye|add\\s+karna\\s+hai|zaroori\\s+hai)\\b|` +
        `${DEV_WB_L}(?:यूजर\\s+)?(?:लॉगिन(?:\\s+(?:सुविधा|सिस्टम))?|ऑथेंटिकेशन)(?:\\s+(?:और\\s+[\\u0900-\\u097FA-Za-z0-9\\s]{2,28}))?\\s+(?:होना\\s+चाहिए|होनी\\s+चाहिए|चाहिए|शामिल\\s+करें|जोड़ें)${DEV_WB_R}`,
      "gi"
    ),
    new RegExp(
      `\\b(?:must\\s+not\\s+(?:include|support|have|require)|should\\s+not\\s+(?:include|support|have|require)|` +
        `do\\s+not\\s+(?:include|support|need|require|build|add)|does\\s+not\\s+(?:include|support|need|require)|` +
        `don't\\s+(?:include|support|need|require|build)|doesn't\\s+(?:include|support|need|require)|` +
        `will\\s+not\\s+(?:include|support)|no|without|exclude|not\\s+required|not\\s+require|bina)\\s+` +
        `(?:a\\s+|user\\s+)?(?:login(?:\\s+(?:functionality|system))?|authentication)\\b|` +
        `\\b(?:user\\s+)?(?:login(?:\\s+(?:functionality|system))?|authentication)\\s+(?:is|are)\\s+` +
        `(?:not\\s+(?:required|needed|included|supported)|excluded|out\\s+of\\s+scope)\\b|` +
        `\\b(?:user\\s+)?(?:login(?:\\s+(?:functionality|system))?|authentication)\\s+(?:(?:bhi|abhi|ki)\\s+){0,2}` +
        `(?:(?:nahi|nahin|nhi)\\s+(?:chahiye|chaiye|hona\\s+chahiye|honi\\s+chahiye)|` +
        `(?:zaroorat|zarurat|jarurat)\\s+(?:nahi|nahin|nhi)|mat\\s+(?:banao|add\\s+karo|rakho|lagao)|shamil\\s+(?:nahi|nahin))\\b|` +
        `${DEV_WB_L}(?:यूजर\\s+)?(?:लॉगिन(?:\\s+(?:सुविधा|सिस्टम))?|ऑथेंटिकेशन)\\s+(?:(?:भी|अभी|की)\\s+){0,2}` +
        `(?:नहीं\\s+(?:चाहिए|होना\\s+चाहिए|होनी\\s+चाहिए)|(?:ज़रूरत|जरूरत|आवश्यकता)\\s+नहीं|मत\\s+(?:बनाओ|जोड़ो|रखो)|शामिल\\s+नहीं)${DEV_WB_R}|` +
        `${DEV_WB_L}बिना\\s+(?:यूजर\\s+)?(?:लॉगिन|ऑथेंटिकेशन)${DEV_WB_R}`,
      "gi"
    ),
    "The request both requires and excludes login functionality.",
    "Should the project include login functionality or not?",
  ],
  [
    "contact_form",
    "con_contact_form",
    new RegExp(
      `\\b(?:must\\s+include|should\\s+include|will\\s+include|include|needs?|requires?|with|add|build)\\s+` +
        `(?:a\\s+|working\\s+)?contact\\s+form\\b|` +
        `\\b(?:working\\s+)?contact\\s+form\\s+(?:(?:aur|and)\\s+[a-z0-9\\s]{2,28}\\s+)?(?:hona\\s+chahiye|chahiye|chaiye|add\\s+karna\\s+hai)\\b|` +
        `${DEV_WB_L}(?:कॉन्टैक्ट|संपर्क)\\s+फॉर्म\\s+(?:होना\\s+चाहिए|चाहिए|शामिल\\s+करें|जोड़ें)${DEV_WB_R}`,
      "gi"
    ),
    new RegExp(
      `\\b(?:must\\s+not\\s+(?:include|support|have)|should\\s+not\\s+(?:include|support|have)|` +
        `do\\s+not\\s+(?:include|support|need|require|build|add)|does\\s+not\\s+(?:include|support|need|require)|` +
        `will\\s+not\\s+(?:include|support)|no|without|exclude|not\\s+required|not\\s+require|bina)\\s+` +
        `(?:a\\s+|working\\s+)?contact\\s+form\\b|` +
        `\\bcontact\\s+form\\s+(?:is|are)\\s+(?:not\\s+(?:required|needed|included|supported)|excluded|out\\s+of\\s+scope)\\b|` +
        `\\bcontact\\s+form\\s+(?:(?:bhi|abhi|ki)\\s+){0,2}` +
        `(?:(?:nahi|nahin|nhi)\\s+(?:chahiye|chaiye|hona\\s+chahiye)|` +
        `(?:zaroorat|zarurat|jarurat)\\s+(?:nahi|nahin|nhi)|mat\\s+(?:banao|add\\s+karo|rakho|lagao))\\b|` +
        `${DEV_WB_L}(?:कॉन्टैक्ट|संपर्क)\\s+फॉर्म\\s+(?:(?:भी|अभी|की)\\s+){0,2}` +
        `(?:नहीं\\s+चाहिए|(?:ज़रूरत|जरूरत)\\s+नहीं|मत\\s+(?:बनाओ|जोड़ो|रखो))${DEV_WB_R}`,
      "gi"
    ),
    "The request both requires and excludes a contact form.",
    "Should the project include a working contact form?",
  ],
  [
    "mobile_support",
    "con_mobile_support",
    new RegExp(
      `\\b(?:mobile[- ]friendly|mobile\\s+responsive|responsive|support\\s+mobile\\s+devices)\\b|` +
        `${DEV_WB_L}(?:मोबाइल\\s+रिस्पॉन्सिव|मोबाइल[- ]फ्रेंडली|रिस्पॉन्सिव)${DEV_WB_R}`,
      "gi"
    ),
    new RegExp(
      `\\b(?:desktop[- ]only|sirf\\s+desktop(?:\\s+ke\\s+liye)?|mobile\\s+support\\s+is\\s+not\\s+required|` +
        `does\\s+not\\s+need\\s+to\\s+support\\s+mobile|no\\s+mobile\\s+support|` +
        `without\\s+mobile\\s+support|mobile\\s+(?:support\\s+)?(?:nahi|nahin|nhi)\\s+chahiye)\\b|` +
        `${DEV_WB_L}(?:केवल\\s+डेस्कटॉप|सिर्फ\\s+डेस्कटॉप|मोबाइल\\s+सपोर्ट\\s+नहीं\\s+चाहिए)${DEV_WB_R}`,
      "gi"
    ),
    "The request asks for mobile support but also excludes it.",
    "Should the application support mobile devices?",
  ],
  [
    "online_payments",
    "con_online_payments",
    new RegExp(
      `\\b(?:must\\s+include|should\\s+include|will\\s+(?:include|support|enable|add)|include|support|enable|with|add|needs?|requires?)\\s+` +
        `(?:online\\s+)?(?:payments?|payment\\s+(?:gateway|system))\\b|` +
        `\\b(?:online\\s+)?(?:payments?|payment\\s+(?:gateway|system))\\s+` +
        `(?:(?:aur|and)\\s+[a-z0-9\\s]{2,28}\\s+)?(?:hona\\s+chahiye|honi\\s+chahiye|chahiye|chaiye|add\\s+karna\\s+hai|zaroori\\s+hai)\\b|` +
        `${DEV_WB_L}(?:ऑनलाइन\\s+)?(?:पेमेंट(?:\\s+(?:गेटवे|सिस्टम))?|भुगतान(?:\\s+(?:गेटवे|सुविधा|सिस्टम))?)` +
        `(?:\\s+(?:और\\s+[\\u0900-\\u097FA-Za-z0-9\\s]{2,28}))?\\s+(?:होना\\s+चाहिए|होनी\\s+चाहिए|चाहिए|शामिल\\s+करें|जोड़ें)${DEV_WB_R}`,
      "gi"
    ),
    new RegExp(
      `\\b(?:must\\s+not\\s+(?:include|support|enable|have)|should\\s+not\\s+(?:include|support|enable|have)|` +
        `do\\s+not\\s+(?:include|support|enable|need|require|build|add)|does\\s+not\\s+(?:include|support|enable|need|require)|` +
        `don't\\s+(?:include|support|need|require|build|add)|doesn't\\s+(?:include|support|need|require)|` +
        `will\\s+not\\s+(?:include|support|enable)|no|without|exclude|not\\s+required|not\\s+require|bina)\\s+` +
        `(?:online\\s+)?(?:payments?|payment\\s+(?:gateway|system))\\b|` +
        `\\b(?:online\\s+)?(?:payments?|payment\\s+(?:gateway|system))\\s+(?:is|are)\\s+` +
        `(?:not\\s+(?:required|needed|included|supported)|excluded|out\\s+of\\s+scope)\\b|` +
        `\\b(?:online\\s+)?(?:payments?|payment\\s+(?:gateway|system))\\s+(?:(?:bhi|abhi|ki)\\s+){0,2}` +
        `(?:(?:nahi|nahin|nhi)\\s+(?:chahiye|chaiye|hona\\s+chahiye|honi\\s+chahiye)|` +
        `(?:zaroorat|zarurat|jarurat)\\s+(?:nahi|nahin|nhi)|mat\\s+(?:banao|add\\s+karo|rakho|lagao)|shamil\\s+(?:nahi|nahin))\\b|` +
        `${DEV_WB_L}(?:ऑनलाइन\\s+)?(?:पेमेंट(?:\\s+(?:गेटवे|सिस्टम))?|भुगतान(?:\\s+(?:गेटवे|सुविधा|सिस्टम))?)\\s+(?:(?:भी|अभी|की)\\s+){0,2}` +
        `(?:नहीं\\s+(?:चाहिए|होना\\s+चाहिए|होनी\\s+चाहिए)|(?:ज़रूरत|जरूरत|आवश्यकता)\\s+नहीं|मत\\s+(?:बनाओ|जोड़ो|रखो|लगाओ)|शामिल\\s+नहीं)${DEV_WB_R}|` +
        `${DEV_WB_L}बिना\\s+(?:ऑनलाइन\\s+)?(?:पेमेंट|भुगतान)${DEV_WB_R}`,
      "gi"
    ),
    "The request both requires and excludes online payments.",
    "Should online payment functionality be included?",
  ],
  [
    "admin_dashboard",
    "con_admin_dashboard",
    new RegExp(
      `\\b(?:must\\s+include|should\\s+include|will\\s+include|include|needs?|requires?|with|build|add)\\s+` +
        `(?:an?\\s+)?admin\\s+(?:dashboard|panel)\\b|` +
        `\\badmin\\s+(?:dashboard|panel)\\s+(?:(?:aur|and)\\s+[a-z0-9\\s]{2,28}\\s+)?(?:hona\\s+chahiye|chahiye|chaiye|banana\\s+hai|add\\s+karna\\s+hai)\\b|` +
        `${DEV_WB_L}एडमिन\\s+(?:डैशबोर्ड|पैनल)(?:\\s+(?:और\\s+[\\u0900-\\u097FA-Za-z0-9\\s]{2,28}))?\\s+(?:होना\\s+चाहिए|चाहिए|शामिल\\s+करें|बनाएं)${DEV_WB_R}`,
      "gi"
    ),
    new RegExp(
      `\\b(?:must\\s+not\\s+(?:include|support|build|have)|should\\s+not\\s+(?:include|support|build|have)|` +
        `do\\s+not\\s+(?:include|support|need|require|build|add)|does\\s+not\\s+(?:include|support|need|require)|` +
        `will\\s+not\\s+(?:include|support|build)|no|without|exclude|bina)\\s+` +
        `(?:an?\\s+)?admin\\s+(?:dashboard|panel)\\b|` +
        `\\badmin\\s+(?:dashboard|panel)\\s+(?:is|are)\\s+` +
        `(?:not\\s+(?:required|needed|included|supported)|excluded|out\\s+of\\s+scope)\\b|` +
        `\\badmin\\s+(?:dashboard|panel)\\s+(?:(?:bhi|abhi|ki)\\s+){0,2}` +
        `(?:(?:nahi|nahin|nhi)\\s+(?:chahiye|chaiye|hona\\s+chahiye)|` +
        `(?:zaroorat|zarurat|jarurat)\\s+(?:nahi|nahin|nhi)|mat\\s+(?:banao|add\\s+karo|rakho|lagao|banwana)|shamil\\s+(?:nahi|nahin))\\b|` +
        `${DEV_WB_L}एडमिन\\s+(?:डैशबोर्ड|पैनल)\\s+(?:(?:भी|अभी|की)\\s+){0,2}` +
        `(?:नहीं\\s+(?:चाहिए|होना\\s+चाहिए)|(?:ज़रूरत|जरूरत|आवश्यकता)\\s+नहीं|मत\\s+(?:बनाओ|जोड़ो|रखो)|शामिल\\s+नहीं)${DEV_WB_R}`,
      "gi"
    ),
    "The request both requires and excludes an admin dashboard.",
    "Should the project include an admin dashboard?",
  ],
  [
    "booking_system",
    "con_booking_system",
    new RegExp(
      `\\b(?:must\\s+include|should\\s+include|will\\s+include|include|needs?|requires?|with|build|add)\\s+` +
        `(?:a\\s+)?(?:booking\\s+system|appointment\\s+booking|online\\s+booking)\\b|` +
        `\\b(?:booking\\s+system|appointment\\s+booking|online\\s+booking)\\s+` +
        `(?:(?:aur|and)\\s+[a-z0-9\\s]{2,28}\\s+)?(?:hona\\s+chahiye|chahiye|chaiye|add\\s+karna\\s+hai)\\b|` +
        `${DEV_WB_L}(?:बुकिंग\\s+सिस्टम|अपॉइंटमेंट\\s+बुकिंग|ऑनलाइन\\s+बुकिंग)\\s+(?:होना\\s+चाहिए|चाहिए|शामिल\\s+करें)${DEV_WB_R}`,
      "gi"
    ),
    new RegExp(
      `\\b(?:must\\s+not\\s+(?:include|support|build|have)|should\\s+not\\s+(?:include|support|build|have)|` +
        `do\\s+not\\s+(?:include|support|need|require|build|add)|does\\s+not\\s+(?:include|support|need|require)|` +
        `will\\s+not\\s+(?:include|support|build)|no|without|exclude|bina)\\s+` +
        `(?:a\\s+)?(?:booking\\s+system|appointment\\s+booking|online\\s+booking)\\b|` +
        `\\b(?:booking\\s+system|appointment\\s+booking|online\\s+booking)\\s+(?:is|are)\\s+` +
        `(?:not\\s+(?:required|needed|included|supported)|excluded|out\\s+of\\s+scope)\\b|` +
        `\\b(?:booking\\s+system|appointment\\s+booking|online\\s+booking)\\s+(?:(?:bhi|abhi|ki)\\s+){0,2}` +
        `(?:(?:nahi|nahin|nhi)\\s+(?:chahiye|chaiye|hona\\s+chahiye)|` +
        `(?:zaroorat|zarurat|jarurat)\\s+(?:nahi|nahin|nhi)|mat\\s+(?:banao|add\\s+karo|rakho))\\b|` +
        `${DEV_WB_L}(?:बुकिंग\\s+सिस्टम|अपॉइंटमेंट\\s+बुकिंग|ऑनलाइन\\s+बुकिंग)\\s+(?:(?:भी|अभी|की)\\s+){0,2}` +
        `(?:नहीं\\s+(?:चाहिए|होना\\s+चाहिए)|(?:ज़रूरत|जरूरत)\\s+नहीं|मत\\s+(?:बनाओ|जोड़ो|रखो))${DEV_WB_R}`,
      "gi"
    ),
    "The request both requires and excludes booking functionality.",
    "Should the project include a booking system?",
  ],
];

const CONFLICT_CATEGORY_TERMS: Record<string, string[]> = {
  authentication: [
    "login", "sign up", "signup", "authentication", "registration",
    "लॉगिन", "साइन अप", "ऑथेंटिकेशन", "रजिस्ट्रेशन", "पंजीकरण",
  ],
  contact_form: ["contact form", "कॉन्टैक्ट फॉर्म", "संपर्क फॉर्म"],
  online_payments: [
    "payment", "payments", "payment gateway", "checkout",
    "पेमेंट", "भुगतान", "चेकआउट",
  ],
  mobile_support: [
    "mobile", "responsive", "desktop-only", "desktop only", "sirf desktop",
    "मोबाइल", "रिस्पॉन्सिव", "केवल डेस्कटॉप", "सिर्फ डेस्कटॉप",
  ],
  admin_dashboard: [
    "admin dashboard", "admin panel", "एडमिन डैशबोर्ड", "एडमिन पैनल",
  ],
  booking_system: ["booking", "बुकिंग"],
};

const TECHNICAL_CATEGORIES = new Set([
  "platform",
  "integration",
  "database",
  "security",
  "performance",
  "accessibility",
]);

const DEADLINE_PATTERN = new RegExp(
  `\\b(?:within\\s+\\d+\\s+(?:hours?|days?|weeks?|months?)|` +
    `in\\s+\\d+\\s+(?:days?|weeks?|months?)|` +
    `\\d+\\s+(?:din|dino|hafte|hafto|mahine|mahino|days?|weeks?|months?)\\s+(?:me|mein|ke\\s+andar)|` +
    `(?:by|before|on)\\s+\\d{4}-\\d{2}-\\d{2}|` +
    `(?:by|before|on)\\s+\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|` +
    `(?:by|before|on)\\s+(?:${MONTH_NAMES})\\s+\\d{1,2}(?:,?\\s+\\d{4})?|` +
    `(?:by|before|on)\\s+\\d{1,2}\\s+(?:${MONTH_NAMES})(?:,?\\s+\\d{4})?|` +
    `\\d{1,2}\\s+(?:${MONTH_NAMES})\\s+tak|` +
    `(?:${MONTH_NAMES})\\s+\\d{1,2}\\s+tak|` +
    `(?:by|before|in)\\s+q[1-4]\\s+\\d{4})\\b|` +
    `${DEV_WB_L}(?:\\d+\\s+(?:दिन|दिनों|हफ्ते|हफ्तों|सप्ताह|महीने|महीनों)\\s+(?:में|के\\s+अंदर)|` +
    `\\d{1,2}\\s+(?:${HINDI_MONTH_NAMES})\\s+तक)${DEV_WB_R}`,
  "i"
);

const BUSINESS_MENTION_PATTERN = new RegExp(
  `\\b(?:business|company|brand|dukan|dokan|vyapar|karobar)\\b|` +
    `${DEV_WB_L}(?:व्यवसाय|बिजनेस|कंपनी|ब्रांड|दुकान|व्यापार|कारोबार)${DEV_WB_R}`,
  "i"
);

const BUSINESS_NAME_PATTERN = new RegExp(
  `\\b(?:business|company|brand|dukan|dokan)\\s+(?:name\\s+is|is|called|ka\\s+naam)\\s*[:=-]?\\s*[\\w&.-]+|` +
    `${DEV_WB_L}(?:व्यवसाय|कंपनी|ब्रांड|दुकान)\\s+का\\s+नाम\\s*[:=-]?\\s*[\\u0900-\\u097F\\w&.-]+`,
  "i"
);

const CONTENT_PROMISE_PATTERN = new RegExp(
  `\\b(?:provide|send|share|supply)\\b.{0,50}\\b(?:content|text|images|copy|details)\\b|` +
    `\\b(?:content|text|images|photos|details)\\b.{0,40}\\b(?:bhejenge|bhejunga|denge|dunga|share\\s+karenge|provide\\s+karenge)\\b|` +
    `${DEV_WB_L}(?:सामग्री|कंटेंट|टेक्स्ट|इमेज|फोटो)${DEV_WB_R}.{0,40}${DEV_WB_L}(?:भेजेंगे|देंगे|शेयर\\s+करेंगे|उपलब्ध\\s+कराएंगे)${DEV_WB_R}`,
  "i"
);

const CONTENT_DATE_PATTERN = new RegExp(
  `\\b(?:content|text|images|copy|photos)\\b.{0,50}(?:\\b(?:by|before|on|within)\\b|\\b\\d+\\s+(?:din|hafte|days?|weeks?)\\s+(?:me|mein)\\b)|` +
    `${DEV_WB_L}(?:सामग्री|कंटेंट|टेक्स्ट|इमेज|फोटो)${DEV_WB_R}.{0,50}${DEV_WB_L}(?:\\d+\\s+(?:दिन|हफ्ते|सप्ताह)\\s+में|तक)${DEV_WB_R}`,
  "i"
);

const ACCEPTANCE_PATTERN = new RegExp(
  `\\b(?:acceptance criteria|success criteria|definition of done|done when|considered complete|complete\\s+mana\\s+jayega)\\b|` +
    `${DEV_WB_L}(?:स्वीकृति\\s+मापदंड|पूर्ण\\s+माना\\s+जाएगा)${DEV_WB_R}`,
  "i"
);

const CONTACT_PATTERN = new RegExp(
  `\\b(?:contact section|contact page|contact area|contact form)\\b|` +
    `${DEV_WB_L}(?:कॉन्टैक्ट\\s+(?:सेक्शन|पेज|फॉर्म)|संपर्क\\s+(?:सेक्शन|पेज|फॉर्म))${DEV_WB_R}`,
  "i"
);

const CONTACT_FUNCTIONALITY_PATTERN = new RegExp(
  `\\b(?:contact form|submitting a message|submit a message|send a message|email submission|working contact form)\\b|` +
    `${DEV_WB_L}(?:कॉन्टैक्ट\\s+फॉर्म|संपर्क\\s+फॉर्म|ईमेल\\s+सबमिशन)${DEV_WB_R}`,
  "i"
);

const BUDGET_SIGNAL_PATTERN = new RegExp(
  `\\b(?:budget|affordable|cheap|cost[- ]effective|low[- ]cost|quote|pricing\\s+estimate|sasta|sasti|kam\\s+budget|kharcha|paise)\\b|` +
    `${DEV_WB_L}(?:बजट|सस्ता|सस्ती|कम\\s+बजट|खर्च)${DEV_WB_R}`,
  "i"
);
const BUDGET_VALUE_PATTERN = new RegExp(
  `(?:[$€£₹]\\s?\\d[\\d,]*(?:\\.\\d+)?[kKmM]?|\\b\\d[\\d,]*(?:\\.\\d+)?\\s*(?:USD|EUR|GBP|INR|dollars?|euros?|rs\\.?|rupees?|lakh|lakhs|hazar|hazaar)\\b|` +
    `${DEV_WB_L}\\d[\\d,]*(?:\\.\\d+)?\\s*(?:रुपये|लाख|हजार|हज़ार)${DEV_WB_R})`,
  "i"
);

const MOBILE_APP_SIGNAL_PATTERN = new RegExp(
  `\\b(?:mobile\\s+app(?:lication)?)\\b|${DEV_WB_L}(?:मोबाइल\\s+ऐप|मोबाइल\\s+एप्लिकेशन)${DEV_WB_R}`,
  "i"
);
const MOBILE_PLATFORM_SPEC_PATTERN = new RegExp(
  `\\b(?:ios|android|cross[- ]platform|react\\s+native|flutter|pwa|progressive\\s+web\\s+app)\\b|` +
    `${DEV_WB_L}(?:एंड्रॉइड|आईओएस|क्रॉस[- ]प्लेटफॉर्म)${DEV_WB_R}`,
  "i"
);

const GENERIC_CONTAINER_PATTERN = new RegExp(
  `\\b(?:website|web\\s+app(?:lication)?|mobile\\s+app(?:lication)?|platform|portal|system|software|online\\s+(?:store|dukan|dokan))\\b|` +
    `${DEV_WB_L}(?:वेबसाइट|वेब\\s+ऐप|मोबाइल\\s+ऐप|ऐप|प्लेटफॉर्म|पोर्टल|ऑनलाइन\\s+(?:स्टोर|दुकान))${DEV_WB_R}`,
  "i"
);
const CONCRETE_FEATURE_OR_PAGE_PATTERN = new RegExp(
  `\\b(?:homepage|home\\s+page|landing\\s+page|contact\\s+(?:section|page|form)|services\\s+page|` +
    `about\\s+page|pricing\\s+page|portfolio\\s+page|dashboard|admin\\s+panel|blog|login|` +
    `sign\\s*up|authentication|search|payments?|payment\\s+gateway|shopping\\s+cart|checkout|booking|` +
    `notifications?|uploads?|analytics|reporting|chat|api|database)\\b|` +
    `${DEV_WB_L}(?:होमपेज|होम\\s+पेज|लैंडिंग\\s+पेज|कॉन्टैक्ट\\s+(?:सेक्शन|पेज|फॉर्म)|संपर्क\\s+(?:सेक्शन|पेज|फॉर्म)|` +
    `सर्विस(?:ेस)?\\s+पेज|सेवाएं\\s+पेज|डैशबोर्ड|एडमिन\\s+(?:डैशबोर्ड|पैनल)|ब्लॉग|लॉगिन|साइन\\s*अप|` +
    `पेमेंट|भुगतान|शॉपिंग\\s+कार्ट|चेकआउट|बुकिंग|सर्च|नोटिफिकेशन|एनालिटिक्स|चैट|डेटाबेस)${DEV_WB_R}`,
  "i"
);

const DESIGN_REF_SIGNAL_PATTERN = new RegExp(
  `\\b(?:redesign|mockup|wireframe|brand\\s+guidelines|visual\\s+identity|look\\s+and\\s+feel)\\b|` +
    `${DEV_WB_L}(?:रीडिज़ाइन|मॉकअप|वायरफ्रेम|ब्रांड\\s+गाइडलाइंस)${DEV_WB_R}`,
  "i"
);
const DESIGN_REF_PROVIDED_PATTERN =
  /\b(?:figma|sketch|attached|provided|share\s+(?:the\s+)?(?:mockup|wireframe|brand|figma)|existing\s+brand\s+guidelines)\b/i;

const INTEGRATION_SIGNAL_PATTERN = new RegExp(
  `\\b(?:third[- ]party\\s+(?:api|integration)s?|crm\\s+integration|erp\\s+integration|payment\\s+gateway|integrate\\s+with\\s+(?:our|a|an|external))\\b|` +
    `${DEV_WB_L}(?:थर्ड[- ]पार्टी\\s+इंटीग्रेशन|पेमेंट\\s+गेटवे|भुगतान\\s+गेटवे|एपीआई\\s+इंटीग्रेशन)${DEV_WB_R}`,
  "i"
);
const INTEGRATION_PROVIDER_PATTERN = new RegExp(
  `\\b(?:stripe|paypal|razorpay|upi|paytm|phonepe|whatsapp|salesforce|hubspot|shopify|twilio|sendgrid|slack|zapier|google\\s+(?:analytics|calendar|maps)|rest\\s+api|graphql)\\b|` +
    `${DEV_WB_L}(?:रेज़रपे|स्ट्राइप|पेपाल|यूपीआई|पेटीएम|फोनपे|व्हाट्सएप)${DEV_WB_R}`,
  "i"
);

const SECURITY_SIGNAL_PATTERN = new RegExp(
  `\\b(?:secure|sensitive\\s+data|compliance|healthcare|financial\\s+data|personal\\s+data)\\b|` +
    `${DEV_WB_L}(?:सुरक्षित|संवेदनशील\\s+डेटा|अनुपालन)${DEV_WB_R}`,
  "i"
);
const SECURITY_CONTROL_PATTERN = new RegExp(
  `\\b(?:https|ssl|oauth|2fa|two[- ]factor|mfa|encryption|gdpr|hipaa|soc\\s*2|rbac|role[- ]based)\\b|` +
    `${DEV_WB_L}(?:डेटा\\s+एन्क्रिप्शन|एन्क्रिप्शन|टू[- ]फैक्टर|एसएसएल)${DEV_WB_R}`,
  "i"
);

const MAINTENANCE_SIGNAL_PATTERN = new RegExp(
  `\\b(?:hosting|maintenance|ongoing\\s+support|post[- ]launch\\s+support|sla)\\b|` +
    `${DEV_WB_L}(?:होस्टिंग|रखरखाव|मेंटेनेंस)${DEV_WB_R}`,
  "i"
);
const MAINTENANCE_SPEC_PATTERN =
  /\b(?:aws|gcp|azure|vercel|netlify|render|self[- ]hosted|in[- ]house|monthly\s+retainer|99\.\d+%\s*uptime)\b/i;

const TARGET_AUDIENCE_SIGNAL_PATTERN = new RegExp(
  `\\b(?:target\\s+audience|target\\s+users)\\b|${DEV_WB_L}(?:लक्षित\\s+उपयोगकर्ता|टारगेट\\s+यूजर्स)${DEV_WB_R}`,
  "i"
);
const TARGET_AUDIENCE_SPEC_PATTERN =
  /\b(?:target\s+(?:audience|users)\s+(?:is|are)\s+(?!tbd|unknown|unclear|to\s+be)\w+)\b/i;

const SENTENCE_SPLIT_PATTERN = /[.!?।॥\n]+/;

const ACCEPTANCE_KEYWORD_PATTERN =
  /\b(?:acceptance criteria|success criteria|definition of done|done when|considered complete|complete\s+mana\s+jayega)\b|(?:स्वीकृति\s+मापदंड|पूर्ण\s+माना\s+जाएगा)/i;

const GOAL_KEYWORD_PATTERN =
  /\b(?:goal is|objective is|aim is|purpose is|in order to|to help|maksad\s+hai|goal\s+hai)\b|(?:मुख्य\s+उद्देश्य|उद्देश्य\s+है|लक्ष्य\s+है)/i;

function extractMatchingSentences(sourceText: string, keywordPattern: RegExp): string[] {
  const matched: string[] = [];
  for (const rawSentence of sourceText.split(SENTENCE_SPLIT_PATTERN)) {
    const cleaned = rawSentence.trim();
    if (cleaned && keywordPattern.test(cleaned)) {
      matched.push(cleaned);
    }
  }
  return matched;
}

const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function padId(prefix: string, index: number): string {
  return `${prefix}-${String(index).padStart(3, "0")}`;
}

function getClauseContext(sourceText: string, start: number, end: number): [string, string] {
  const leftStart = Math.max(0, start - MAX_CLAUSE_LOOKAROUND);
  const rightEnd = Math.min(sourceText.length, end + MAX_CLAUSE_LOOKAROUND);
  const leftWindow = sourceText.slice(leftStart, start);
  const rightWindow = sourceText.slice(end, rightEnd);

  CLAUSE_SPLIT_PATTERN.lastIndex = 0;
  let lastBreakEnd = 0;
  let match: RegExpExecArray | null;
  while ((match = CLAUSE_SPLIT_PATTERN.exec(leftWindow)) !== null) {
    lastBreakEnd = match.index + match[0].length;
  }
  const before = leftWindow.slice(lastBreakEnd);

  CLAUSE_SPLIT_PATTERN.lastIndex = 0;
  const rightMatch = CLAUSE_SPLIT_PATTERN.exec(rightWindow);
  const after = rightMatch ? rightWindow.slice(0, rightMatch.index) : rightWindow;

  return [before, after];
}

function isNegatedRequirement(sourceText: string, start: number, end: number): boolean {
  const [before, after] = getClauseContext(sourceText, start, end);
  const trimmedBefore = before.trimEnd();
  const trimmedAfter = after.trimStart();
  if (LEADING_NEGATION_PATTERN.test(trimmedBefore)) return true;
  if (COORDINATED_NEGATION_PATTERN.test(trimmedBefore)) return true;
  if (TRAILING_NEGATION_PATTERN.test(trimmedAfter)) return true;
  return false;
}

function isConditionalRequirement(sourceText: string, start: number, end: number): boolean {
  const [before, after] = getClauseContext(sourceText, start, end);
  const clause = `${before}${sourceText.slice(start, end)}${after}`;
  return CONDITIONAL_CLAUSE_PATTERN.test(clause);
}

function getSentenceBounds(sourceText: string, start: number, end: number): [number, number] {
  const leftLimit = Math.max(0, start - MAX_CLAUSE_LOOKAROUND);
  const rightLimit = Math.min(sourceText.length, end + MAX_CLAUSE_LOOKAROUND);
  const left = sourceText.slice(leftLimit, start);
  const right = sourceText.slice(end, rightLimit);

  SENTENCE_BOUNDARY.lastIndex = 0;
  let sentStart = leftLimit;
  let match: RegExpExecArray | null;
  while ((match = SENTENCE_BOUNDARY.exec(left)) !== null) {
    sentStart = leftLimit + match.index + match[0].length;
  }

  SENTENCE_BOUNDARY.lastIndex = 0;
  const rightMatch = SENTENCE_BOUNDARY.exec(right);
  const sentEnd = rightMatch ? end + rightMatch.index : rightLimit;

  return [sentStart, sentEnd];
}

function detectPhaseLabel(sourceText: string, start: number, end: number): string | null {
  const [sentStart, sentEnd] = getSentenceBounds(sourceText, start, end);
  const sentence = sourceText.slice(sentStart, sentEnd);
  for (const [pattern, label] of PHASE_PATTERNS) {
    if (pattern.test(sentence)) return label;
  }
  return null;
}

function isConditionalStatement(sourceText: string, start: number, end: number): boolean {
  const [sentStart, sentEnd] = getSentenceBounds(sourceText, start, end);
  const sentence = sourceText.slice(sentStart, sentEnd);
  return CONDITIONAL_CLAUSE_PATTERN.test(sentence);
}

function isActuallyNegatedPositive(sourceText: string, posStart: number, posEnd: number): boolean {
  const [sentStart, sentEnd] = getSentenceBounds(sourceText, posStart, posEnd);
  const prefix = sourceText.slice(sentStart, posStart).trimEnd();
  if (NEGATIVE_PREFIX_GUARD.test(prefix)) return true;
  const suffix = sourceText.slice(posEnd, sentEnd).trimStart();
  if (NEGATIVE_SUFFIX_GUARD.test(suffix)) return true;
  return false;
}

const DELIVERABLE_HEAD_PATTERN =
  /\b(?:platform|marketplace|portal|management\s+system|delivery\s+app(?:lication)?|booking\s+app(?:lication)?|ordering\s+system|saas\s+app(?:lication)?)\b/gi;

const DELIVERABLE_QUALIFIER_STOPWORDS = new Set([
  "a", "an", "the", "this", "that", "these", "those", "our", "my", "your",
  "their", "its", "some", "any", "each", "every", "with", "for", "in", "on",
  "of", "to", "by", "from", "into", "over", "under", "and", "or", "but",
  "where", "which", "who", "when", "while", "is", "are", "was", "were", "be",
  "build", "create", "develop", "make", "design", "launch", "need", "needs",
  "want", "wants", "require", "requires", "have", "has", "include", "includes",
  "support", "supports", "use", "using", "new", "modern", "simple", "fast",
  "scalable", "affordable", "working", "clean", "good", "great", "best",
  "full", "complete", "entire", "basic", "advanced", "small", "large",
  "ek", "mujhe", "chahiye", "banana", "banani", "banao", "jisme", "jismein",
  "aur", "ya", "ke", "ki", "ka", "liye", "mein", "me",
]);

const TOKEN_PATTERN = /[A-Za-z0-9][A-Za-z0-9'-]*/g;
const PUNCT_BOUNDARY_PATTERN = /[,.;:!?।॥\n()[\]{}]/g;
const CAPABILITY_SENTENCE_BOUNDARY = /[.!?;:।॥\n]+/g;

const ACTOR_NOUN_ALTERNATIVES =
  "team\\s+members?|customers?|users?|buyers?|sellers?|vendors?|merchants?|" +
  "restaurants?|drivers?|couriers?|patients?|doctors?|clinicians?|nurses?|" +
  "students?|learners?|teachers?|instructors?|tutors?|employees?|staff|" +
  "managers?|admins?|administrators?|guests?|visitors?|clients?|members?|" +
  "agents?|operators?|owners?|hosts?|applicants?|recruiters?|teams?|" +
  "subscribers?|tenants?|authors?|editors?|moderators?|organizers?|" +
  "attendees?|passengers?|riders?|shoppers?|dispatchers?|suppliers?|" +
  "partners?|freelancers?|contractors?|mentors?|coaches?|creators?|" +
  "viewers?|players?";

const FUNCTIONAL_VERBS = new Set([
  "browse", "search", "filter", "sort", "view", "watch", "read", "preview",
  "explore", "discover", "compare", "select", "order", "purchase", "buy",
  "book", "reserve", "schedule", "enroll", "register", "subscribe", "apply",
  "request", "submit", "upload", "download", "export", "import", "share",
  "send", "receive", "message", "chat", "notify", "alert", "track",
  "monitor", "follow", "trace", "locate", "manage", "create", "add", "edit",
  "update", "modify", "delete", "remove", "archive", "approve", "reject",
  "review", "rate", "comment", "publish", "unpublish", "assign", "invite",
  "verify", "configure", "customize", "sync", "integrate", "connect",
  "generate", "calculate", "report", "analyze", "log", "record", "save",
  "bookmark", "favorite", "cancel", "refund", "checkout", "pay", "process",
  "issue", "accept", "decline", "complete", "deliver", "dispatch", "fulfill",
  "ship", "return", "redeem", "claim", "transfer", "withdraw", "deposit",
  "grade", "evaluate", "prescribe", "consult", "stream", "host", "join",
  "vote", "tag", "categorize", "organize", "list", "post", "reply", "flag",
  "moderate", "suspend", "reset", "print", "scan",
]);

const LIGHT_WRAPPER_VERBS = new Set(["make", "do", "perform"]);

function isActionStartVerb(word: string): boolean {
  return FUNCTIONAL_VERBS.has(word) || LIGHT_WRAPPER_VERBS.has(word);
}

const ACTOR_MODAL_PATTERN = new RegExp(
  `\\b(${ACTOR_NOUN_ALTERNATIVES})\\s+` +
    `(?:(?:can|could|should|must|shall|will|may|need\\s+to|needs\\s+to|` +
    `have\\s+to|has\\s+to|cannot|can't|should\\s+not|shouldn't|must\\s+not|` +
    `mustn't|will\\s+not|won't|do\\s+not|don't|does\\s+not|doesn't)` +
    `(?:\\s+(?:also|easily|securely|quickly|directly))?(?:\\s+be\\s+able\\s+to)?|` +
    `(?:are|is)\\s+able\\s+to)\\s+`,
  "gi"
);

const ALLOW_ACTOR_PATTERN = new RegExp(
  `\\b(?:allow|enable|let|permit)\\s+(?:the\\s+)?(${ACTOR_NOUN_ALTERNATIVES})\\s+(?:to\\s+)?`,
  "gi"
);

const ABILITY_INTRO_PATTERN = /\b(?:ability\s+to|be\s+able\s+to)\s+/gi;
const ACTION_SEPARATOR_PATTERN = /,\s*(?:and|or)\s+|,\s+|\s+(?:and|or)\s+/gi;
const CLAUSE_TAIL_STOP_PATTERN =
  /\b(?:where|which|that|when|while|because|if|unless|although|though|however|but|whereas|so\s+that|in\s+order\s+to|within\s+\d|by\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d))\b/i;

const TRAILING_OBJECT_STOPWORDS = new Set([
  "and", "or", "the", "a", "an", "to", "for", "with", "in", "on", "of",
  "by", "from", "at", "as", "into", "their", "our", "my", "your", "his", "her",
]);

const LEADING_ACTION_WORD_PATTERN = /^([A-Za-z]+)\b/;

interface RawExtractionMatch {
  start: number;
  end: number;
  category: string;
  evidence: string;
}

function overlapsAny(start: number, end: number, spans: Array<[number, number]>): boolean {
  for (const [s, e] of spans) {
    if (start < e && s < end) return true;
  }
  return false;
}

function containsStaticSpan(start: number, end: number, spans: Array<[number, number]>): boolean {
  for (const [s, e] of spans) {
    if (start <= s && e <= end) return true;
  }
  return false;
}

function findTokenSpans(text: string): Array<{ word: string; start: number; end: number }> {
  const tokens: Array<{ word: string; start: number; end: number }> = [];
  TOKEN_PATTERN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN_PATTERN.exec(text)) !== null) {
    tokens.push({ word: m[0], start: m.index, end: m.index + m[0].length });
  }
  return tokens;
}

function extractDeliverablePhrases(
  sourceText: string,
  staticSpans: Array<[number, number]>
): RawExtractionMatch[] {
  const results: RawExtractionMatch[] = [];
  DELIVERABLE_HEAD_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = DELIVERABLE_HEAD_PATTERN.exec(sourceText)) !== null) {
    const headStart = match.index;
    const headEnd = headStart + match[0].length;

    if (headStart > 0 && sourceText[headStart - 1] === "-") continue;
    if (overlapsAny(headStart, headEnd, staticSpans)) continue;

    const lookbackStart = Math.max(0, headStart - 64);
    let prefix = sourceText.slice(lookbackStart, headStart);
    let prefixOffset = lookbackStart;

    PUNCT_BOUNDARY_PATTERN.lastIndex = 0;
    let lastPunctEnd = -1;
    let pm: RegExpExecArray | null;
    while ((pm = PUNCT_BOUNDARY_PATTERN.exec(prefix)) !== null) {
      lastPunctEnd = pm.index + pm[0].length;
    }
    if (lastPunctEnd >= 0) {
      prefix = prefix.slice(lastPunctEnd);
      prefixOffset = lookbackStart + lastPunctEnd;
    }

    const tokens = findTokenSpans(prefix);
    let phraseStart = headStart;
    let qualifiersTaken = 0;

    for (let i = tokens.length - 1; i >= 0; i -= 1) {
      if (qualifiersTaken >= 3) break;
      const tok = tokens[i];
      if (DELIVERABLE_QUALIFIER_STOPWORDS.has(tok.word.toLowerCase())) break;
      const tokAbsEnd = prefixOffset + tok.end;
      const between = sourceText.slice(tokAbsEnd, phraseStart);
      if (!between || !/^\s+$/.test(between)) break;
      phraseStart = prefixOffset + tok.start;
      qualifiersTaken += 1;
    }

    const headLower = sourceText.slice(headStart, headEnd).toLowerCase();
    if (qualifiersTaken === 0 && headLower === "platform") continue;
    if (overlapsAny(phraseStart, headEnd, staticSpans)) continue;

    results.push({
      start: phraseStart,
      end: headEnd,
      category: "deliverable",
      evidence: sourceText.slice(phraseStart, headEnd),
    });
  }

  return results;
}

function trimActionSpan(
  sourceText: string,
  rawStart: number,
  rawEnd: number
): [number, number] {
  let start = rawStart;
  let end = rawEnd;
  while (start < end && /\s/.test(sourceText[start])) start += 1;
  while (end > start && /[\s,.;:!?।॥]/.test(sourceText[end - 1])) end -= 1;

  const segment = sourceText.slice(start, end);
  let words = findTokenSpans(segment);
  if (words.length > 6) {
    end = start + words[5].end;
    words = words.slice(0, 6);
  }

  while (
    words.length > 1 &&
    TRAILING_OBJECT_STOPWORDS.has(words[words.length - 1].word.toLowerCase())
  ) {
    words.pop();
    end = start + words[words.length - 1].end;
  }

  return [start, end];
}

function extractActionList(
  sourceText: string,
  tailStart: number,
  rawTailEnd: number,
  staticSpans: Array<[number, number]>
): RawExtractionMatch[] {
  let tailEnd = rawTailEnd;
  let tail = sourceText.slice(tailStart, tailEnd);
  const stopMatch = CLAUSE_TAIL_STOP_PATTERN.exec(tail);
  if (stopMatch) {
    tailEnd = tailStart + stopMatch.index;
    tail = sourceText.slice(tailStart, tailEnd);
  }

  const firstWordMatch = LEADING_ACTION_WORD_PATTERN.exec(tail);
  if (!firstWordMatch) return [];
  const firstVerb = firstWordMatch[1].toLowerCase();
  if (!isActionStartVerb(firstVerb)) return [];

  const splitPoints: Array<[number, number]> = [];
  ACTION_SEPARATOR_PATTERN.lastIndex = 0;
  let sep: RegExpExecArray | null;
  while ((sep = ACTION_SEPARATOR_PATTERN.exec(tail)) !== null) {
    const afterSep = tail.slice(sep.index + sep[0].length);
    const nextWordMatch = LEADING_ACTION_WORD_PATTERN.exec(afterSep);
    if (nextWordMatch && isActionStartVerb(nextWordMatch[1].toLowerCase())) {
      splitPoints.push([sep.index, sep.index + sep[0].length]);
    }
  }

  const rawChunks: Array<[number, number]> = [];
  let cursor = 0;
  for (const [sepStart, sepEnd] of splitPoints) {
    rawChunks.push([tailStart + cursor, tailStart + sepStart]);
    cursor = sepEnd;
  }
  rawChunks.push([tailStart + cursor, tailEnd]);

  const extracted: RawExtractionMatch[] = [];
  for (const [rawS, rawE] of rawChunks) {
    const [s, e] = trimActionSpan(sourceText, rawS, rawE);
    if (e <= s) continue;
    const phrase = sourceText.slice(s, e);
    const words = findTokenSpans(phrase);
    if (words.length < 2) continue;
    const leadVerb = words[0].word.toLowerCase();
    if (!isActionStartVerb(leadVerb)) continue;

    if (LIGHT_WRAPPER_VERBS.has(leadVerb) && containsStaticSpan(s, e, staticSpans)) {
      continue;
    }
    if (overlapsAny(s, e, staticSpans)) continue;

    extracted.push({
      start: s,
      end: e,
      category: "feature",
      evidence: phrase,
    });
  }

  return extracted;
}

function extractFunctionalCapabilities(
  sourceText: string,
  staticSpans: Array<[number, number]>
): RawExtractionMatch[] {
  const results: RawExtractionMatch[] = [];
  const seenRoleSpans: Array<[number, number]> = [];

  const segments: Array<[number, number]> = [];
  let segStart = 0;
  CAPABILITY_SENTENCE_BOUNDARY.lastIndex = 0;
  let b: RegExpExecArray | null;
  while ((b = CAPABILITY_SENTENCE_BOUNDARY.exec(sourceText)) !== null) {
    if (b.index > segStart) {
      segments.push([segStart, b.index]);
    }
    segStart = b.index + b[0].length;
  }
  if (segStart < sourceText.length) {
    segments.push([segStart, sourceText.length]);
  }

  for (const [sStart, rawSEnd] of segments) {
    const sEnd = Math.min(rawSEnd, sStart + 600);
    const segment = sourceText.slice(sStart, sEnd);

    for (const pattern of [ACTOR_MODAL_PATTERN, ALLOW_ACTOR_PATTERN]) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(segment)) !== null) {
        const tailStart = sStart + match.index + match[0].length;
        const actions = extractActionList(sourceText, tailStart, sEnd, staticSpans);
        if (actions.length === 0) continue;

        const actorText = match[1];
        const actorRelOffset = match[0].indexOf(actorText);
        if (actorRelOffset >= 0) {
          const actorS = sStart + match.index + actorRelOffset;
          const actorE = actorS + actorText.length;
          if (
            !overlapsAny(actorS, actorE, staticSpans) &&
            !overlapsAny(actorS, actorE, seenRoleSpans)
          ) {
            seenRoleSpans.push([actorS, actorE]);
            results.push({
              start: actorS,
              end: actorE,
              category: "user_role",
              evidence: sourceText.slice(actorS, actorE),
            });
          }
        }

        results.push(...actions);
      }
    }

    ABILITY_INTRO_PATTERN.lastIndex = 0;
    let abMatch: RegExpExecArray | null;
    while ((abMatch = ABILITY_INTRO_PATTERN.exec(segment)) !== null) {
      const tailStart = sStart + abMatch.index + abMatch[0].length;
      const actions = extractActionList(sourceText, tailStart, sEnd, staticSpans);
      results.push(...actions);
    }
  }

  return results;
}

export function extractRequirements(sourceText: string): RequirementCandidate[] {
  if (!sourceText.trim()) return [];

  const staticMatches: RawExtractionMatch[] = [];

  for (const [category, pattern] of EXTRACTION_PATTERNS) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(sourceText)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      staticMatches.push({
        start,
        end,
        category,
        evidence: sourceText.slice(start, end),
      });
    }
  }

  const staticSpans: Array<[number, number]> = staticMatches.map((m) => [m.start, m.end]);
  const deliverableMatches = extractDeliverablePhrases(sourceText, staticSpans);
  const knownSpans: Array<[number, number]> = [
    ...staticSpans,
    ...deliverableMatches.map((m): [number, number] => [m.start, m.end]),
  ];
  const capabilityMatches = extractFunctionalCapabilities(sourceText, knownSpans);

  const matches = [...staticMatches, ...deliverableMatches, ...capabilityMatches];

  matches.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));

  const uniqueMatches: RawExtractionMatch[] = [];
  let maxEnd = -1;

  for (const match of matches) {
    if (match.start < maxEnd) continue;
    uniqueMatches.push(match);
    maxEnd = match.end;
  }

  return uniqueMatches.map((match, idx) => ({
    requirement_id: padId("REQ", idx + 1),
    item: match.evidence,
    category: match.category,
    evidence: match.evidence,
    source_start: match.start,
    source_end: match.end,
  }));
}

export function verifyEvidence(
  sourceText: string,
  candidates: RequirementCandidate[]
): RequirementCandidate[] {
  const seenIds = new Set<string>();

  for (const candidate of candidates) {
    if (!candidate.requirement_id || seenIds.has(candidate.requirement_id)) {
      throw new Error("Missing or duplicate requirement ID");
    }
    seenIds.add(candidate.requirement_id);

    if (!ALLOWED_CATEGORIES.has(candidate.category)) {
      throw new Error(`Unsupported category: ${candidate.category}`);
    }

    const start = candidate.source_start;
    const end = candidate.source_end;

    if (!Number.isInteger(start) || !Number.isInteger(end)) {
      throw new Error("Evidence offsets must be integers");
    }
    if (start < 0 || end <= start || end > sourceText.length) {
      throw new Error("Evidence offsets are outside the source text");
    }

    const actual = sourceText.slice(start, end);
    if (!candidate.evidence || actual !== candidate.evidence) {
      throw new Error(`Evidence mismatch for ${candidate.requirement_id}`);
    }
    if (candidate.item !== candidate.evidence) {
      throw new Error(`Requirement item does not match evidence for ${candidate.requirement_id}`);
    }
  }

  return candidates;
}

export function classifyRequirements(
  sourceText: string,
  candidates: RequirementCandidate[]
): ClassifiedRequirement[] {
  const verified = verifyEvidence(sourceText, candidates);

  return verified.map((candidate) => {
    const actualEvidence = sourceText.slice(candidate.source_start, candidate.source_end);
    const normalized = candidate.evidence.trim().toLowerCase();

    let status: "Confirmed" | "Excluded" | "Unclear" = "Confirmed";
    let explanation =
      "The request explicitly states this requirement. Detailed acceptance criteria may still need clarification.";

    if (
      candidate.category !== "timeline" &&
      candidate.category !== "content_dependency" &&
      candidate.category !== "budget" &&
      isNegatedRequirement(sourceText, candidate.source_start, candidate.source_end)
    ) {
      status = "Excluded";
      explanation = "The request explicitly excludes this requirement from scope.";
    } else if (normalized in UNCLEAR_TERMS) {
      status = "Unclear";
      explanation = UNCLEAR_TERMS[normalized];
    } else if (
      candidate.category === "timeline" &&
      UNCERTAIN_TIMELINE_RE.test(candidate.evidence)
    ) {
      status = "Unclear";
      explanation =
        "The client explicitly stated that the project deadline is not yet confirmed.";
    } else if (candidate.category === "content_dependency") {
      status = "Unclear";
      explanation =
        "The content dependency is stated, but the content and its delivery date need clarification.";
    } else if (
      candidate.category !== "timeline" &&
      candidate.category !== "content_dependency" &&
      candidate.category !== "budget" &&
      isConditionalRequirement(sourceText, candidate.source_start, candidate.source_end)
    ) {
      status = "Unclear";
      explanation =
        "The request frames this requirement as optional or conditional. Confirm with the client before treating it as committed scope.";
    }

    return {
      requirement_id: candidate.requirement_id,
      item: candidate.item,
      category: candidate.category,
      status,
      evidence: actualEvidence,
      explanation,
      source_start: candidate.source_start,
      source_end: candidate.source_end,
    };
  });
}

export function detectAmbiguities(sourceText: string): AmbiguityFinding[] {
  if (!sourceText.trim()) return [];

  const language = detectLanguage(sourceText);
  const findings: Array<Omit<AmbiguityFinding, "ambiguity_id">> = [];

  for (const [category, qKey, expression, explanation, question] of AMBIGUOUS_PATTERNS) {
    expression.lastIndex = 0;
    const localizedQ = localizeQuestion(qKey, language, question);
    let match: RegExpExecArray | null;
    while ((match = expression.exec(sourceText)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const evidence = sourceText.slice(start, end);

      findings.push({
        term: evidence,
        category,
        evidence,
        source_start: start,
        source_end: end,
        explanation,
        clarification_question: localizedQ,
      });
    }
  }

  findings.sort(
    (a, b) => a.source_start - b.source_start || b.source_end - b.source_start - (a.source_end - a.source_start)
  );

  const results: AmbiguityFinding[] = [];
  const seenSpans = new Set<string>();

  for (const finding of findings) {
    const span = `${finding.source_start}:${finding.source_end}`;
    if (seenSpans.has(span)) continue;
    seenSpans.add(span);

    results.push({
      ambiguity_id: padId("AMB", results.length + 1),
      ...finding,
    });
  }

  return results;
}

export function detectContradictions(sourceText: string): ContradictionFinding[] {
  if (!sourceText.trim()) return [];

  const language = detectLanguage(sourceText);
  const findings: Array<Omit<ContradictionFinding, "contradiction_id">> = [];

  for (const [category, qKey, posPattern, negPattern, explanation, question] of CONTRADICTION_RULES) {
    posPattern.lastIndex = 0;
    negPattern.lastIndex = 0;
    const localizedQ = localizeQuestion(qKey, language, question);

    const positives = Array.from(sourceText.matchAll(posPattern)).filter((pos) => {
      const posStart = pos.index ?? 0;
      const posEnd = posStart + pos[0].length;
      return !isActuallyNegatedPositive(sourceText, posStart, posEnd);
    });
    const negatives = Array.from(sourceText.matchAll(negPattern));

    let categoryCount = 0;
    for (const pos of positives) {
      if (categoryCount >= MAX_CONTRADICTIONS_PER_CATEGORY) break;
      const posStart = pos.index ?? 0;
      const posEnd = posStart + pos[0].length;
      const posPhase = detectPhaseLabel(sourceText, posStart, posEnd);
      const posConditional = isConditionalStatement(sourceText, posStart, posEnd);

      for (const neg of negatives) {
        if (categoryCount >= MAX_CONTRADICTIONS_PER_CATEGORY) break;
        const negStart = neg.index ?? 0;
        const negEnd = negStart + neg[0].length;

        if (posStart < negEnd && negStart < posEnd) continue;

        const negPhase = detectPhaseLabel(sourceText, negStart, negEnd);
        if (posPhase && negPhase && posPhase !== negPhase) continue;
        if (posConditional) continue;

        categoryCount += 1;
        findings.push({
          category,
          first_statement: sourceText.slice(posStart, posEnd),
          first_start: posStart,
          first_end: posEnd,
          second_statement: sourceText.slice(negStart, negEnd),
          second_start: negStart,
          second_end: negEnd,
          explanation,
          clarification_question: localizedQ,
        });
      }
    }
  }

  findings.sort((a, b) => a.first_start - b.first_start || a.second_start - b.second_start);

  const results: ContradictionFinding[] = [];
  const seenPairs = new Set<string>();

  for (const finding of findings) {
    const key = `${finding.category}:${finding.first_start}:${finding.second_start}`;
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);

    results.push({
      contradiction_id: padId("CON", results.length + 1),
      ...finding,
    });
  }

  return results;
}

export function identifyMissingInformation(sourceText: string): MissingInformation[] {
  if (!sourceText.trim()) return [];

  const language = detectLanguage(sourceText);
  const missing: MissingInformation[] = [];

  const addMissing = (
    item: string,
    category: string,
    explanation: string,
    qKey: string,
    fallbackEn: string
  ) => {
    missing.push({
      requirement_id: padId("MISS", missing.length + 1),
      item,
      category,
      status: "Missing",
      evidence: null,
      explanation,
      clarification_question: localizeQuestion(qKey, language, fallbackEn),
    });
  };

  if (!DEADLINE_PATTERN.test(sourceText)) {
    addMissing(
      "Exact project deadline",
      "timeline",
      "No specific delivery date or duration was identified.",
      "missing_deadline",
      "What is the exact expected project delivery date?"
    );
  }

  if (BUSINESS_MENTION_PATTERN.test(sourceText) && !BUSINESS_NAME_PATTERN.test(sourceText)) {
    addMissing(
      "Business or brand details",
      "business_context",
      "The request mentions a business but does not identify it.",
      "missing_business",
      "What is the business or brand name, and what does it do?"
    );
  }

  if (CONTENT_PROMISE_PATTERN.test(sourceText) && !CONTENT_DATE_PATTERN.test(sourceText)) {
    addMissing(
      "Content delivery date",
      "content_dependency",
      "Content will be supplied, but its expected delivery date is absent.",
      "missing_content_date",
      "When will the content, text and images be provided?"
    );
  }

  if (!ACCEPTANCE_PATTERN.test(sourceText)) {
    addMissing(
      "Project acceptance criteria",
      "acceptance_criteria",
      "The conditions for considering the project complete are unspecified.",
      "missing_acceptance",
      "What conditions must be met for you to approve the completed project?"
    );
  }

  if (CONTACT_PATTERN.test(sourceText) && !CONTACT_FUNCTIONALITY_PATTERN.test(sourceText)) {
    addMissing(
      "Contact section functionality",
      "feature_clarification",
      "A contact section is requested, but its expected functionality is unspecified.",
      "missing_contact_func",
      "Should the contact section display static details or include a working contact form?"
    );
  }

  if (BUDGET_SIGNAL_PATTERN.test(sourceText) && !BUDGET_VALUE_PATTERN.test(sourceText)) {
    addMissing(
      "Project budget range",
      "budget",
      "Cost sensitivity or budget was mentioned without specifying a numeric range.",
      "missing_budget",
      "What is your approximate project budget?"
    );
  }

  if (MOBILE_APP_SIGNAL_PATTERN.test(sourceText) && !MOBILE_PLATFORM_SPEC_PATTERN.test(sourceText)) {
    addMissing(
      "Target mobile platform",
      "platform",
      "A mobile application is requested without specifying iOS, Android, or cross-platform support.",
      "missing_mobile_platform",
      "Which mobile platforms should be supported (iOS, Android, or both)?"
    );
  }

  if (
    GENERIC_CONTAINER_PATTERN.test(sourceText) &&
    !CONCRETE_FEATURE_OR_PAGE_PATTERN.test(sourceText)
  ) {
    const hasExtractedFeatures = extractRequirements(sourceText).some(
      (candidate) => candidate.category === "feature"
    );
    if (!hasExtractedFeatures) {
      addMissing(
        "Required features and pages",
        "required_features",
        "A high-level product was requested without listing specific pages or features.",
        "missing_required_features",
        "Which specific pages or core features must be included in the initial release?"
      );
    }
  }

  if (
    TARGET_AUDIENCE_SIGNAL_PATTERN.test(sourceText) &&
    !TARGET_AUDIENCE_SPEC_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Target audience definition",
      "target_audience",
      "Target users were referenced without defining who they are.",
      "missing_target_audience",
      "Who are the primary target users and what roles will they have?"
    );
  }

  if (
    DESIGN_REF_SIGNAL_PATTERN.test(sourceText) &&
    !DESIGN_REF_PROVIDED_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Design references or wireframes",
      "design_references",
      "Design assets or guidelines were mentioned without indicating whether they are ready.",
      "missing_design_refs",
      "Do you have existing wireframes, mockups, or brand guidelines to share?"
    );
  }

  if (
    INTEGRATION_SIGNAL_PATTERN.test(sourceText) &&
    !INTEGRATION_PROVIDER_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Third-party integration details",
      "integrations",
      "External integrations were mentioned without naming the provider or API specification.",
      "missing_integrations",
      "Which specific third-party services or APIs must be integrated?"
    );
  }

  if (
    SECURITY_SIGNAL_PATTERN.test(sourceText) &&
    !SECURITY_CONTROL_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Security and compliance standards",
      "security",
      "Security or sensitive data was mentioned without specifying required controls or compliance standards.",
      "missing_security",
      "Which security requirements or compliance standards (e.g., HTTPS, 2FA, GDPR, HIPAA) apply?"
    );
  }

  if (
    MAINTENANCE_SIGNAL_PATTERN.test(sourceText) &&
    !MAINTENANCE_SPEC_PATTERN.test(sourceText)
  ) {
    addMissing(
      "Hosting and maintenance ownership",
      "maintenance",
      "Hosting or ongoing support was mentioned without specifying infrastructure or support terms.",
      "missing_maintenance",
      "Who will manage hosting, deployment, and ongoing maintenance after launch?"
    );
  }

  return missing;
}

function normalizeQuestion(q: string): string {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F\u00C0-\u024F]+/g, " ")
    .trim();
}

function getMissingPriority(category: string): PriorityLevel {
  if (
    category === "timeline" ||
    category === "content_dependency" ||
    category === "budget" ||
    category === "platform" ||
    category === "required_features" ||
    category === "security"
  ) {
    return "High";
  }
  if (category === "design_references" || category === "maintenance") {
    return "Low";
  }
  return "Medium";
}

function getAmbiguityPriority(category: string): PriorityLevel {
  if (category === "timeline" || category === "security" || category === "budget") {
    return "High";
  }
  return "Medium";
}

export function generateClientQuestions(
  missingInformation: MissingInformation[],
  ambiguities: AmbiguityFinding[],
  contradictions: ContradictionFinding[]
): ClientQuestion[] {
  const merged = new Map<
    string,
    {
      question: string;
      priority: PriorityLevel;
      category: string;
      source_types: string[];
      source_references: SourceReference[];
      evidence: EvidenceSpan[];
    }
  >();

  const addQuestion = (
    question: string,
    priority: PriorityLevel,
    category: string,
    sourceType: string,
    sourceId: string,
    evidence: EvidenceSpan[]
  ) => {
    const key = normalizeQuestion(question);
    if (!key) return;

    let record = merged.get(key);
    if (!record) {
      record = {
        question: question.trim(),
        priority,
        category,
        source_types: [],
        source_references: [],
        evidence: [],
      };
      merged.set(key, record);
    }

    if (PRIORITY_ORDER[priority] < PRIORITY_ORDER[record.priority]) {
      record.priority = priority;
    }

    if (!record.source_types.includes(sourceType)) {
      record.source_types.push(sourceType);
    }

    if (!record.source_references.some((r) => r.source_type === sourceType && r.source_id === sourceId)) {
      record.source_references.push({ source_type: sourceType, source_id: sourceId });
    }

    for (const ev of evidence) {
      if (
        !record.evidence.some(
          (e) => e.text === ev.text && e.source_start === ev.source_start && e.source_end === ev.source_end
        )
      ) {
        record.evidence.push(ev);
      }
    }
  };

  for (const item of missingInformation) {
    addQuestion(
      item.clarification_question,
      getMissingPriority(item.category),
      item.category,
      "Missing",
      item.requirement_id,
      []
    );
  }

  for (const item of ambiguities) {
    addQuestion(
      item.clarification_question,
      getAmbiguityPriority(item.category),
      item.category,
      "Ambiguity",
      item.ambiguity_id,
      [
        {
          text: item.evidence,
          source_start: item.source_start,
          source_end: item.source_end,
        },
      ]
    );
  }

  for (const item of contradictions) {
    addQuestion(item.clarification_question, "High", item.category, "Contradiction", item.contradiction_id, [
      {
        text: item.first_statement,
        source_start: item.first_start,
        source_end: item.first_end,
      },
      {
        text: item.second_statement,
        source_start: item.second_start,
        source_end: item.second_end,
      },
    ]);
  }

  return Array.from(merged.values())
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
    .map((item, idx) => ({
      question_id: padId("Q", idx + 1),
      ...item,
    }));
}

function spansOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function analyzeRequest(sourceText: string): AnalysisResult {
  if (typeof sourceText !== "string") {
    throw new TypeError("source_text must be a string");
  }
  if (!sourceText.trim()) {
    throw new Error("source_text cannot be empty");
  }
  if (sourceText.length > MAX_SOURCE_TEXT_LENGTH) {
    throw new Error(
      `source_text exceeds maximum length of ${MAX_SOURCE_TEXT_LENGTH} characters`
    );
  }

  const detectedLanguage = detectLanguage(sourceText);
  const languageLabel = getLanguageLabel(detectedLanguage);

  const candidates = extractRequirements(sourceText);
  const classified = classifyRequirements(sourceText, candidates);
  const ambiguities = detectAmbiguities(sourceText);
  const contradictions = detectContradictions(sourceText);
  const missing = identifyMissingInformation(sourceText);
  const questions = generateClientQuestions(missing, ambiguities, contradictions);

  const disputedTerms = new Set<string>();
  const conflictSpans: Array<[number, number]> = [];
  for (const conflict of contradictions) {
    for (const term of CONFLICT_CATEGORY_TERMS[conflict.category] ?? []) {
      disputedTerms.add(term);
    }
    conflictSpans.push([conflict.first_start, conflict.first_end]);
    conflictSpans.push([conflict.second_start, conflict.second_end]);
  }

  const disputed: ClassifiedRequirement[] = [];
  const confirmed: ClassifiedRequirement[] = [];
  const excluded: ClassifiedRequirement[] = [];
  const unclear: ClassifiedRequirement[] = [];

  for (const item of classified) {
    const itemLower = item.item.toLowerCase();
    let matchesTerm = false;
    disputedTerms.forEach((term) => {
      if (itemLower.includes(term)) matchesTerm = true;
    });
    const matchesSpan =
      typeof item.source_start === "number" &&
      typeof item.source_end === "number" &&
      conflictSpans.some(([cStart, cEnd]) =>
        spansOverlap(item.source_start!, item.source_end!, cStart, cEnd)
      );

    if (matchesTerm || matchesSpan) {
      disputed.push({
        ...item,
        status: "Disputed",
        explanation:
          "This requirement is involved in a detected contradiction. Do not treat it as confirmed until the client clarifies.",
      });
    } else if (item.status === "Excluded") {
      excluded.push(item);
    } else if (item.status === "Confirmed") {
      confirmed.push(item);
    } else {
      unclear.push(item);
    }
  }

  const disputedIds = new Set(disputed.map((d) => d.requirement_id));
  const requirements: ClassifiedRequirement[] = classified.map((item) =>
    disputedIds.has(item.requirement_id)
      ? {
          ...item,
          status: "Disputed",
          explanation:
            "This requirement conflicts with another statement in the request and needs client clarification.",
        }
      : item
  );

  const checklist: ChecklistItem[] = [
    ...confirmed.map((item) => ({
      item: item.item,
      status: "Confirmed",
      action: "Include in project scope and define acceptance criteria.",
    })),
    ...excluded.map((item) => ({
      item: item.item,
      status: "Excluded",
      action: "Keep out of scope unless the client explicitly reverses this decision.",
    })),
    ...unclear.map((item) => ({
      item: item.item,
      status: "Needs clarification",
      action: item.explanation,
    })),
    ...disputed.map((item) => ({
      item: item.item,
      status: "Disputed",
      action: "Resolve the contradiction with the client before implementation.",
    })),
    ...missing.map((item) => ({
      item: item.item,
      status: "Missing",
      action: item.clarification_question,
    })),
    ...contradictions.map((item) => ({
      item: item.category,
      status: "Contradiction",
      action: item.clarification_question,
    })),
  ];

  const goals = extractMatchingSentences(sourceText, GOAL_KEYWORD_PATTERN);

  const targetUsers = confirmed
    .filter((item) => item.category === "user_role")
    .map((item) => item.item);

  const technicalConsiderations = confirmed
    .filter((item) => TECHNICAL_CATEGORIES.has(item.category))
    .map((item) => `${item.item} (${item.category})`);

  const dependencies = [...confirmed, ...unclear]
    .filter((item) => item.category === "content_dependency" || item.category === "integration")
    .map((item) => item.item);

  const timeline = [...confirmed, ...unclear]
    .filter((item) => item.category === "timeline")
    .map((item) => `${item.item} (${item.status})`);

  const acceptanceCriteria = extractMatchingSentences(sourceText, ACCEPTANCE_KEYWORD_PATTERN);

  const openQuestions: string[] = [];
  const seenOpenQ = new Set<string>();
  for (const q of [
    ...contradictions.map((c) => c.clarification_question),
    ...missing.map((m) => m.clarification_question),
    ...ambiguities.map((a) => a.clarification_question),
  ]) {
    const trimmed = q.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seenOpenQ.has(key)) {
      seenOpenQ.add(key);
      openQuestions.push(trimmed);
    }
  }

  const brief = {
    source_request: sourceText,
    project_overview:
      "This brief is generated from the client's original request. No additional project details have been assumed.",
    confirmed_requirements: confirmed,
    excluded_requirements: excluded,
    unclear_requirements: unclear,
    disputed_requirements: disputed,
    missing_information: missing,
    ambiguities,
    contradictions,
    checklist,
    goals: goals.length > 0 ? goals : ["To be confirmed"],
    target_users: targetUsers.length > 0 ? targetUsers : ["To be confirmed"],
    technical_considerations: technicalConsiderations,
    dependencies,
    timeline: timeline.length > 0 ? timeline : ["To be confirmed"],
    open_questions: openQuestions,
    acceptance_criteria: acceptanceCriteria.length > 0 ? acceptanceCriteria : ["To be confirmed"],
  };

  return {
    source_request: sourceText,
    requirements,
    extracted_candidates: candidates,
    missing_information: missing,
    ambiguities,
    contradictions,
    client_questions: questions,
    brief,
    checklist,
    summary: {
      total_requirements: requirements.length,
      confirmed: confirmed.length,
      excluded: excluded.length,
      unclear: unclear.length,
      disputed: disputed.length,
      missing: missing.length,
      ambiguities: ambiguities.length,
      contradictions: contradictions.length,
      client_questions: questions.length,
      checklist_items: checklist.length,
    },
    detected_language: detectedLanguage,
    language_label: languageLabel,
    engine_source: "local-deterministic-engine",
  };
}
