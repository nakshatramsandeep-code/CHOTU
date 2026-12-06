// Keyword lexicons for the rule-based parser, covering Indian languages in native script.
// This is a best-effort offline fallback; Gemini (when a key is set) handles free-form speech.

export const NATIVE_HONORIFICS = [
  'जी', 'भाऊ', 'ताई', 'साहेब', 'साहब', 'भैया', 'दीदी', 'భాయ్', 'గారు', 'గారూ', 'ஜி', 'ஐயா', 'அண்ணா', 'ಜೀ', 'ಅಣ್ಣ',
  'ಅವರು', 'ജി', 'ചേട്ടൻ', 'ചേച്ചി', 'জি', 'দাদা', 'ভাই', 'દીદી', 'ભાઈ', 'જી', 'ਜੀ', 'ਭਾਈ', 'ଜୀ', 'ଭାଇ', 'جی', 'بھائی',
];

export const NATIVE_UDHAAR = [
  'उधार', 'उधारी', 'बाकी',
  // Hindi speech recognisers often mishear "udhaar": उधर, ओधार, उदार, उद्धार, उदहार; and "add to his account" phrasing
  'उधर', 'ओधार', 'ओधर', 'उदार', 'उद्धार', 'उदहार', 'उधाड़', 'उधारा', 'जोड़', 'चढ़ा', 'लेने हैं', 'लेना है', 'लेने है', 'అప్పు', 'బాకీ', 'ఉద్దెర', 'கடன்', 'ಸಾಲ', 'കടം', 'ধার', 'বাকি', 'ઉધાર', 'બાકી',
  'ਉਧਾਰ', 'ਕਰਜ਼ਾ', 'ଉଧାର', 'ବାକି', 'ادھار', 'قرض',
];
// Strong payment words win over udhaar words ("udhaar wapas" is a payment).
export const NATIVE_PAYMENT_STRONG = [
  'जमा', 'वापस', 'चुकाया', 'चुकाए', 'मिले', 'मिला', 'परत', 'भरले', 'मिळाले', 'జమ', 'తిరిగి', 'కట్టారు',
  'చెల్లించారు', 'செலுத்தினார்', 'திருப்பி', 'ಜಮಾ', 'ವಾಪಸ್', 'ಕಟ್ಟಿದ', 'ಪಾವತಿ', 'അടച്ചു', 'തിരികെ', 'ജമ',
  'জমা', 'ফেরত', 'শোধ', 'જમા', 'પાછા', 'ચૂકવ્યા', 'ਜਮ੍ਹਾ', 'ਵਾਪਸ', 'ਚੁਕਾਏ', 'ଜମା', 'ଫେରାଇଲେ', 'جمع', 'واپس', 'ادا',
];
export const NATIVE_PAYMENT_WEAK = [
  'दिए', 'दिये', 'दिया', 'दिले', 'दिला', 'ఇచ్చారు', 'ఇచ్చాడు', 'ఇచ్చింది', 'ఇచ్చారండి', 'கொடுத்தார்', 'கொடுத்தாங்க',
  'ಕೊಟ್ಟರು', 'ಕೊಟ್ಟ', 'കൊടുത്തു', 'দিয়েছে', 'দিলেন', 'દીધા', 'આપ્યા', 'ਦਿੱਤੇ', 'ਦਿੱਤਾ', 'ଦେଲେ', 'ଦେଇଛନ୍ତି', 'دیے', 'دیا',
];
export const NATIVE_BALANCE = [
  'कितना', 'कितने', 'किती', 'कितरा', 'कित्ता', 'बैलेंस', 'ఎంత', 'బ్యాలెన్స్', 'எவ்வளவு', 'ಎಷ್ಟು', 'എത്ര', 'কত', 'કેટલા', 'કેટલું',
  'ਕਿੰਨਾ', 'ਕਿੰਨੇ', 'କେତେ', 'کتنا', 'کتنے',
];
// "likh do" / "write it down" in several languages: an action, not a number.
export const NATIVE_WRITE_RE =
  /लिख\s*दो|लिख\s*दीजिए|लिहून\s*ठेवा|लिहा|రాయండి|రాయి|எழுது|ಬರೆ|എഴുത|লিখে\s*রাখ|લખી\s*લો|ਲਿਖ\s*ਲਓ|ଲେଖ|لکھ\s*دو/gu;
export const NATIVE_CONJ = ['फिर', 'उसके बाद', 'और', 'आणि', 'మరియు', 'மற்றும்', 'ಮತ್ತು', 'এবং', 'અને', 'ਅਤੇ', 'ଏବଂ', 'اور'];
export const NATIVE_PARTICLES = [
  'ने', 'का', 'की', 'के', 'को', 'से', 'है', 'हैं', 'आहे', 'ला', 'चा', 'ची', 'चे', 'नी', 'ही', 'भी', 'तो',
  'ਨੇ', 'ਦਾ', 'ਦੀ', 'ਨੂੰ', 'ਹੈ', 'ను', 'కు', 'కి', 'ఈ', 'ది',
];

// Indic and Arabic-Indic digit blocks -> ASCII digits.
const ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];
export function normalizeDigits(s) {
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    const zero = ZEROS.find((z) => cp >= z && cp <= z + 9);
    out += zero === undefined ? ch : String(cp - zero);
  }
  return out;
}

export const includesAny = (text, words) => words.some((w) => text.includes(w.normalize('NFC')));

// Words that mean "me/my/the customer" and are never a customer's name ("write 10000 in my name").
export const NOT_A_NAME = new Set([
  'my', 'me', 'i', 'mine', 'mere', 'mera', 'meri', 'mujhe', 'mujh', 'apna', 'apne', 'aap', 'tum', 'customer', 'naam', 'name',
  'मेरे', 'मेरा', 'मेरी', 'मुझे', 'अपना', 'अपने', 'आप', 'तुम', 'ग्राहक', 'नाम', 'मला', 'माझ्या', 'माझे', 'माझा', 'నా', 'నాకు', 'నన్ను',
  'என்', 'எனக்கு', 'என்னுடைய', 'ನನ್ನ', 'ನನಗೆ', 'എന്റെ', 'എനിക്ക്', 'আমার', 'আমি', 'મારા', 'મારે', 'મારું', 'ਮੇਰੇ', 'ਮੇਰਾ', 'ਮੇਰੀ', 'ମୋର', 'ମୋତେ',
  'میرے', 'میرا', 'میری', 'مجھے',
  // "name" itself: "write 500 in my name" must not record a customer called Name
  'નામ', 'নাম', 'ਨਾਮ', 'పేరు', 'பெயர்', 'ಹೆಸರು', 'പേര്', 'ନାମ', 'नाव', 'नांव', 'نام',
]);
