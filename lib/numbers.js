// Spoken number words for the 13 supported languages -> tokens the amount evaluator understands.
// A token is either a digit string ("45", "500": a whole spoken number such as "पाचशे"), a multiplier
// ("sau", "hazar", "lakh") or a fraction word ("dhai", "dedh", "sawa", "paune", "saadhe").
// Speech recognisers return digits most of the time, but number words do occur, and every one that is
// missing here makes the app say it could not understand the amount.

export const NUMBER_TOKENS = {};

// add(value, "word word word"): every word means that value.
function add(value, words) {
  for (const w of words.split(/\s+/).filter(Boolean)) NUMBER_TOKENS[w.normalize('NFC')] = String(value);
}
// Words ending in a bare virama are often written with a trailing "u" vowel sign (Malayalam, Kannada...).
function addWithU(value, words, sign = 'ു') {
  const list = words.split(/\s+/).filter(Boolean);
  add(value, words);
  for (const w of list) if (w.endsWith('്')) NUMBER_TOKENS[w.slice(0, -1) + sign] = String(value);
}
// compound(prefixes, suffixes, factor): "ఐదు"+"వందల" -> 500 for a prefix list [[word, n], ...].
function compound(prefixes, suffixes, factor) {
  for (const [p, n] of prefixes) for (const s of suffixes.split(/\s+/)) NUMBER_TOKENS[p + s] = String(n * factor);
}

// ---------------------------------------------------------------- Hindi (Devanagari + Roman), 1 to 99
const HI = [
  'एक ek', 'दो do', 'तीन teen', 'चार chaar char', 'पाँच पांच paanch panch', 'छह छः छे chhe che chah chhah',
  'सात saat', 'आठ aath', 'नौ nau', 'दस das',
  'ग्यारह gyarah', 'बारह barah', 'तेरह terah', 'चौदह chaudah', 'पंद्रह पन्द्रह pandrah', 'सोलह solah',
  'सत्रह satrah', 'अठारह atharah', 'उन्नीस unnis', 'बीस bees',
  'इक्कीस ikkis', 'बाईस baees baais', 'तेईस teis', 'चौबीस chaubis', 'पच्चीस pachchis pachees', 'छब्बीस chhabbis',
  'सत्ताईस sattais', 'अट्ठाईस अठाईस atthais', 'उनतीस untis', 'तीस tees',
  'इकतीस iktis', 'बत्तीस battis', 'तैंतीस taintis', 'चौंतीस chauntis', 'पैंतीस paintis', 'छत्तीस chhattis',
  'सैंतीस saintis', 'अड़तीस adtis', 'उनतालीस untalis', 'चालीस chalis chaalis chalees chaaleess',
  'इकतालीस iktalis', 'बयालीस bayalis', 'तैंतालीस taintalis', 'चौवालीस chauvalis', 'पैंतालीस paintalis',
  'छियालीस chhiyalis', 'सैंतालीस saintalis', 'अड़तालीस adtalis', 'उनचास unchas', 'पचास pachaas pachas pachaash pachas',
  'इक्यावन ikyavan', 'बावन bavan', 'तिरपन trepan', 'चौवन chauvan', 'पचपन pachpan', 'छप्पन chhappan',
  'सत्तावन sattavan', 'अट्ठावन atthavan', 'उनसठ unsath', 'साठ saath',
  'इकसठ iksath', 'बासठ baasath', 'तिरसठ tirsath', 'चौंसठ chausath', 'पैंसठ painsath', 'छियासठ chhiyasath',
  'सड़सठ sadsath', 'अड़सठ adsath', 'उनहत्तर unhattar', 'सत्तर sattar',
  'इकहत्तर ikhattar', 'बहत्तर bahattar', 'तिहत्तर tihattar', 'चौहत्तर chauhattar', 'पचहत्तर pachhattar',
  'छिहत्तर chhihattar', 'सतहत्तर satattar', 'अठहत्तर athattar', 'उन्यासी unyasi', 'अस्सी assi',
  'इक्यासी ikyasi', 'बयासी bayasi', 'तिरासी tirasi', 'चौरासी chaurasi', 'पचासी pachasi', 'छियासी chhiyasi',
  'सत्तासी sattasi', 'अट्ठासी atthasi', 'नवासी navasi', 'नब्बे nabbe',
  'इक्यानवे ikyanve', 'बानवे baanve', 'तिरानवे tiranve', 'चौरानवे chauranve', 'पंचानवे pachanve',
  'छियानवे chhiyanve', 'सत्तानवे sattanve', 'अट्ठानवे atthanve', 'निन्यानवे ninyanve',
];
HI.forEach((entry, i) => add(i + 1, entry));
add('sau', 'सौ sau'); add('hazar', 'हज़ार हजार hazar hazaar hajar hajaar'); add('lakh', 'लाख lakh lac laakh lakhs');
add('dhai', 'ढाई dhai dhaai'); add('dedh', 'डेढ़ डेढ dedh'); add('sawa', 'सवा sawa sava'); add('paune', 'पौने paune pauna');
add('saadhe', 'साढ़े साढे saadhe sadhe');
// "dedh sau" spoken as one word, and Hindi hundreds written together
add(150, 'डेढ़सौ डेढसौ'); add(250, 'ढाईसौ');
compound([['एक', 1], ['दो', 2], ['तीन', 3], ['चार', 4], ['पाँच', 5], ['पांच', 5], ['छह', 6], ['सात', 7], ['आठ', 8], ['नौ', 9]], 'सौ', 100);
compound([['एक', 1], ['दो', 2], ['तीन', 3], ['चार', 4], ['पाँच', 5], ['पांच', 5], ['छह', 6], ['सात', 7], ['आठ', 8], ['नौ', 9], ['दस', 10]], 'हज़ार हजार', 1000);

// ---------------------------------------------------------------- Marathi
add(1, 'एक'); add(2, 'दोन'); add(3, 'तीन'); add(4, 'चार'); add(5, 'पाच'); add(6, 'सहा'); add(7, 'सात'); add(8, 'आठ');
add(9, 'नऊ'); add(10, 'दहा'); add(11, 'अकरा'); add(12, 'बारा'); add(13, 'तेरा'); add(14, 'चौदा'); add(15, 'पंधरा');
add(16, 'सोळा'); add(17, 'सतरा'); add(18, 'अठरा'); add(19, 'एकोणीस'); add(20, 'वीस'); add(21, 'एकवीस');
add(22, 'बावीस'); add(23, 'तेवीस'); add(24, 'चोवीस'); add(25, 'पंचवीस'); add(26, 'सव्वीस'); add(27, 'सत्तावीस');
add(28, 'अठ्ठावीस'); add(30, 'तीस'); add(31, 'एकतीस'); add(32, 'बत्तीस'); add(33, 'तेहतीस'); add(34, 'चौतीस');
add(35, 'पस्तीस'); add(36, 'छत्तीस'); add(37, 'सदतीस'); add(38, 'अडतीस'); add(40, 'चाळीस'); add(45, 'पंचेचाळीस');
add(50, 'पन्नास'); add(55, 'पंचावन्न'); add(60, 'साठ'); add(65, 'पासष्ट'); add(70, 'सत्तर'); add(75, 'पंचाहत्तर');
add(80, 'ऐंशी'); add(85, 'पंचाऐंशी'); add(90, 'नव्वद'); add(95, 'पंच्याण्णव'); add(99, 'नव्व्याण्णव');
add('sau', 'शे शंभर'); add('hazar', 'हजार'); add('lakh', 'लाख');
add(150, 'दीडशे'); add(250, 'अडीचशे'); add('dedh', 'दीड'); add('dhai', 'अडीच'); add('sawa', 'सव्वा'); add('paune', 'पावणे');
add('saadhe', 'साडे');
compound([['दोन', 2], ['तीन', 3], ['चार', 4], ['पाच', 5], ['सहा', 6], ['सात', 7], ['आठ', 8], ['नऊ', 9]], 'शे', 100);

// ---------------------------------------------------------------- Telugu
add(1, 'ఒకటి ఒక'); add(2, 'రెండు'); add(3, 'మూడు'); add(4, 'నాలుగు'); add(5, 'ఐదు అయిదు'); add(6, 'ఆరు'); add(7, 'ఏడు');
add(8, 'ఎనిమిది'); add(9, 'తొమ్మిది'); add(10, 'పది'); add(11, 'పదకొండు'); add(12, 'పన్నెండు'); add(13, 'పదమూడు');
add(14, 'పద్నాలుగు'); add(15, 'పదిహేను'); add(16, 'పదహారు'); add(17, 'పదిహేడు'); add(18, 'పద్దెనిమిది');
add(19, 'పంతొమ్మిది'); add(20, 'ఇరవై'); add(30, 'ముప్పై'); add(40, 'నలభై'); add(50, 'యాభై'); add(60, 'అరవై');
add(70, 'డెబ్బై'); add(80, 'ఎనభై'); add(90, 'తొంభై'); add(100, 'నూరు నూట');
add('sau', 'వంద వందల వందలు'); add('hazar', 'వెయ్యి వేల వేలు'); add('lakh', 'లక్ష లక్షలు');
{
  const units = [['రెండు', 2], ['మూడు', 3], ['నాలుగు', 4], ['ఐదు', 5], ['అయిదు', 5], ['ఆరు', 6], ['ఏడు', 7], ['ఎనిమిది', 8], ['తొమ్మిది', 9]];
  compound(units, 'వందలు వందల వంద', 100);
  compound([['ఐదు', 5], ['అయిదు', 5], ['ఒక', 1], ...units], 'వేలు వేల వేయి', 1000);
  compound([['రెండు', 2], ['మూడు', 3], ['నాలుగు', 4], ['ఐదు', 5]], 'వేలు వేల', 1000);
}

// ---------------------------------------------------------------- Tamil
add(1, 'ஒன்று ஒரு'); add(2, 'இரண்டு'); add(3, 'மூன்று'); add(4, 'நான்கு'); add(5, 'ஐந்து'); add(6, 'ஆறு'); add(7, 'ஏழு');
add(8, 'எட்டு'); add(9, 'ஒன்பது'); add(10, 'பத்து'); add(15, 'பதினைந்து'); add(20, 'இருபது'); add(25, 'இருபத்தைந்து');
add(30, 'முப்பது'); add(35, 'முப்பத்தைந்து'); add(40, 'நாற்பது'); add(45, 'நாற்பத்தைந்து'); add(50, 'ஐம்பது');
add(55, 'ஐம்பத்தைந்து'); add(60, 'அறுபது'); add(65, 'அறுபத்தைந்து'); add(70, 'எழுபது'); add(75, 'எழுபத்தைந்து');
add(80, 'எண்பது'); add(90, 'தொண்ணூறு');
add('sau', 'நூறு'); add('hazar', 'ஆயிரம்'); add('lakh', 'லட்சம் இலட்சம்');
add(200, 'இருநூறு'); add(300, 'முந்நூறு'); add(400, 'நானூறு'); add(500, 'ஐநூறு'); add(600, 'அறுநூறு'); add(700, 'எழுநூறு');
add(800, 'எண்ணூறு'); add(900, 'தொள்ளாயிரம்'); add(2000, 'இரண்டாயிரம்'); add(3000, 'மூவாயிரம்'); add(4000, 'நான்காயிரம்');
add(5000, 'ஐயாயிரம்'); add(10000, 'பத்தாயிரம்');
NUMBER_TOKENS['ஒன்றரை'] = 'dedh'; NUMBER_TOKENS['இரண்டரை'] = 'dhai';

// ---------------------------------------------------------------- Kannada
addWithU(1, 'ಒಂದು ಒಂದ'); add(2, 'ಎರಡು'); add(3, 'ಮೂರು'); add(4, 'ನಾಲ್ಕು'); add(5, 'ಐದು'); add(6, 'ಆರು'); add(7, 'ಏಳು');
add(8, 'ಎಂಟು'); add(9, 'ಒಂಬತ್ತು'); add(10, 'ಹತ್ತು'); add(15, 'ಹದಿನೈದು'); add(20, 'ಇಪ್ಪತ್ತು'); add(25, 'ಇಪ್ಪತ್ತೈದು');
add(30, 'ಮೂವತ್ತು'); add(40, 'ನಲವತ್ತು'); add(50, 'ಐವತ್ತು'); add(60, 'ಅರವತ್ತು'); add(70, 'ಎಪ್ಪತ್ತು'); add(80, 'ಎಂಬತ್ತು');
add(90, 'ತೊಂಬತ್ತು'); add('sau', 'ನೂರು'); add('hazar', 'ಸಾವಿರ'); add('lakh', 'ಲಕ್ಷ');
add(200, 'ಇನ್ನೂರು'); add(300, 'ಮುನ್ನೂರು'); add(400, 'ನಾನೂರು'); add(500, 'ಐನೂರು'); add(600, 'ಆರುನೂರು');
add(700, 'ಏಳುನೂರು'); add(800, 'ಎಂಟುನೂರು'); add(900, 'ಒಂಬೈನೂರು'); add(2000, 'ಎರಡುಸಾವಿರ'); add(5000, 'ಐದುಸಾವಿರ');
add('dedh', 'ಒಂದೂವರೆ'); add('dhai', 'ಎರಡೂವರೆ');

// ---------------------------------------------------------------- Malayalam
addWithU(1, 'ഒന്ന്'); addWithU(2, 'രണ്ട്'); addWithU(3, 'മൂന്ന്'); addWithU(4, 'നാല്'); addWithU(5, 'അഞ്ച്'); addWithU(6, 'ആറ്');
addWithU(7, 'ഏഴ്'); addWithU(8, 'എട്ട്'); addWithU(9, 'ഒമ്പത് ഒൻപത്'); addWithU(10, 'പത്ത്'); addWithU(15, 'പതിനഞ്ച്');
addWithU(20, 'ഇരുപത്'); addWithU(25, 'ഇരുപത്തഞ്ച്'); addWithU(30, 'മുപ്പത്'); addWithU(40, 'നാല്പത് നാൽപ്പത്');
addWithU(50, 'അമ്പത്'); addWithU(60, 'അറുപത്'); addWithU(70, 'എഴുപത്'); addWithU(80, 'എൺപത്'); addWithU(90, 'തൊണ്ണൂറ്');
addWithU('sau', 'നൂറ്'); add('hazar', 'ആയിരം'); add('lakh', 'ലക്ഷം');
addWithU(200, 'ഇരുനൂറ്'); addWithU(300, 'മുന്നൂറ്'); addWithU(400, 'നാനൂറ്'); addWithU(500, 'അഞ്ഞൂറ്'); addWithU(600, 'അറുനൂറ്');
addWithU(700, 'എഴുനൂറ്'); addWithU(800, 'എണ്ണൂറ്'); add(900, 'തൊള്ളായിരം'); add(2000, 'രണ്ടായിരം'); add(3000, 'മൂവായിരം');
add(5000, 'അയ്യായിരം'); add(10000, 'പതിനായിരം'); add('dedh', 'ഒന്നര'); add('dhai', 'രണ്ടര');

// ---------------------------------------------------------------- Bengali
add(1, 'এক'); add(2, 'দুই দুটি'); add(3, 'তিন'); add(4, 'চার'); add(5, 'পাঁচ'); add(6, 'ছয়'); add(7, 'সাত'); add(8, 'আট');
add(9, 'নয়'); add(10, 'দশ'); add(11, 'এগারো'); add(12, 'বারো'); add(13, 'তেরো'); add(14, 'চৌদ্দ'); add(15, 'পনেরো');
add(16, 'ষোলো'); add(17, 'সতেরো'); add(18, 'আঠারো'); add(19, 'উনিশ'); add(20, 'কুড়ি বিশ'); add(25, 'পঁচিশ'); add(30, 'ত্রিশ তিরিশ');
add(35, 'পঁয়ত্রিশ'); add(40, 'চল্লিশ'); add(45, 'পঁয়তাল্লিশ'); add(50, 'পঞ্চাশ'); add(55, 'পঞ্চান্ন'); add(60, 'ষাট');
add(70, 'সত্তর'); add(80, 'আশি'); add(90, 'নব্বই');
add('sau', 'শো শ শত'); add('hazar', 'হাজার'); add('lakh', 'লাখ লক্ষ');
add(100, 'একশো একশ'); add(200, 'দুইশো দুশো দুইশ'); add(300, 'তিনশো তিনশ'); add(400, 'চারশো চারশ'); add(500, 'পাঁচশো পাঁচশ');
add(600, 'ছয়শো ছশো'); add(700, 'সাতশো সাতশ'); add(800, 'আটশো আটশ'); add(900, 'নয়শো নয়শ');
add('dedh', 'দেড়'); add('dhai', 'আড়াই'); add('saadhe', 'সাড়ে');

// ---------------------------------------------------------------- Gujarati
add(1, 'એક'); add(2, 'બે'); add(3, 'ત્રણ'); add(4, 'ચાર'); add(5, 'પાંચ'); add(6, 'છ'); add(7, 'સાત'); add(8, 'આઠ'); add(9, 'નવ');
add(10, 'દસ'); add(11, 'અગિયાર'); add(12, 'બાર'); add(13, 'તેર'); add(14, 'ચૌદ'); add(15, 'પંદર'); add(16, 'સોળ');
add(17, 'સત્તર'); add(18, 'અઢાર'); add(19, 'ઓગણીસ'); add(20, 'વીસ'); add(25, 'પચીસ'); add(30, 'ત્રીસ'); add(35, 'પાંત્રીસ');
add(40, 'ચાલીસ'); add(45, 'પિસ્તાલીસ'); add(50, 'પચાસ'); add(55, 'પંચાવન'); add(60, 'સાઠ'); add(65, 'પાંસઠ');
add(70, 'સિત્તેર'); add(75, 'પંચોતેર'); add(80, 'એંસી'); add(90, 'નેવું');
add('sau', 'સો'); add('hazar', 'હજાર'); add('lakh', 'લાખ');
add(200, 'બસો'); add(300, 'ત્રણસો'); add(400, 'ચારસો'); add(500, 'પાંચસો'); add(600, 'છસો'); add(700, 'સાતસો');
add(800, 'આઠસો'); add(900, 'નવસો'); add(150, 'દોઢસો'); add(250, 'અઢીસો');
add('dedh', 'દોઢ'); add('dhai', 'અઢી'); add('sawa', 'સવા'); add('saadhe', 'સાડા');

// ---------------------------------------------------------------- Punjabi
add(1, 'ਇੱਕ ਇਕ'); add(2, 'ਦੋ'); add(3, 'ਤਿੰਨ'); add(4, 'ਚਾਰ'); add(5, 'ਪੰਜ'); add(6, 'ਛੇ'); add(7, 'ਸੱਤ'); add(8, 'ਅੱਠ');
add(9, 'ਨੌਂ ਨੌ'); add(10, 'ਦਸ'); add(11, 'ਗਿਆਰਾਂ'); add(12, 'ਬਾਰਾਂ'); add(13, 'ਤੇਰਾਂ'); add(14, 'ਚੌਦਾਂ'); add(15, 'ਪੰਦਰਾਂ');
add(16, 'ਸੋਲਾਂ'); add(17, 'ਸਤਾਰਾਂ'); add(18, 'ਅਠਾਰਾਂ'); add(19, 'ਉੱਨੀ'); add(20, 'ਵੀਹ'); add(25, 'ਪੱਚੀ'); add(30, 'ਤੀਹ');
add(35, 'ਪੈਂਤੀ'); add(40, 'ਚਾਲੀ'); add(45, 'ਪੰਤਾਲੀ'); add(50, 'ਪੰਜਾਹ'); add(55, 'ਪਚਵੰਜਾ'); add(60, 'ਸੱਠ'); add(70, 'ਸੱਤਰ');
add(80, 'ਅੱਸੀ'); add(90, 'ਨੱਬੇ');
add('sau', 'ਸੌ'); add('hazar', 'ਹਜ਼ਾਰ ਹਜਾਰ'); add('lakh', 'ਲੱਖ');
add('dedh', 'ਡੇਢ'); add('dhai', 'ਢਾਈ'); add('sawa', 'ਸਵਾ'); add('saadhe', 'ਸਾਢੇ'); add(150, 'ਡੇਢਸੌ'); add(250, 'ਢਾਈਸੌ');

// ---------------------------------------------------------------- Odia
add(1, 'ଏକ'); add(2, 'ଦୁଇ'); add(3, 'ତିନି'); add(4, 'ଚାରି'); add(5, 'ପାଞ୍ଚ'); add(6, 'ଛଅ'); add(7, 'ସାତ'); add(8, 'ଆଠ'); add(9, 'ନଅ');
add(10, 'ଦଶ'); add(15, 'ପନ୍ଦର'); add(20, 'କୋଡିଏ କୋଡ଼ିଏ ବିଶ'); add(25, 'ପଚିଶି'); add(30, 'ତିରିଶ'); add(40, 'ଚାଳିଶ');
add(50, 'ପଚାଶ'); add(60, 'ଷାଠିଏ'); add(70, 'ସତୁରି'); add(80, 'ଅଶୀ'); add(90, 'ନବେ');
add('sau', 'ଶହ'); add(100, 'ଶହେ'); add('hazar', 'ହଜାର'); add('lakh', 'ଲକ୍ଷ');
compound([['ଦୁଇ', 2], ['ତିନି', 3], ['ଚାରି', 4], ['ପାଞ୍ଚ', 5], ['ଛଅ', 6], ['ସାତ', 7], ['ଆଠ', 8], ['ନଅ', 9]], 'ଶହ', 100);
add('dedh', 'ଦେଢ'); add('dhai', 'ଅଢ଼େଇ');

// ---------------------------------------------------------------- Urdu
add(1, 'ایک'); add(2, 'دو'); add(3, 'تین'); add(4, 'چار'); add(5, 'پانچ'); add(6, 'چھ'); add(7, 'سات'); add(8, 'آٹھ');
add(9, 'نو'); add(10, 'دس'); add(11, 'گیارہ'); add(12, 'بارہ'); add(13, 'تیرہ'); add(14, 'چودہ'); add(15, 'پندرہ');
add(16, 'سولہ'); add(17, 'سترہ'); add(18, 'اٹھارہ'); add(19, 'انیس'); add(20, 'بیس'); add(25, 'پچیس'); add(30, 'تیس');
add(35, 'پینتیس'); add(40, 'چالیس'); add(45, 'پینتالیس'); add(50, 'پچاس'); add(55, 'پچپن'); add(60, 'ساٹھ'); add(65, 'پینسٹھ');
add(70, 'ستر'); add(75, 'پچھتر'); add(80, 'اسی'); add(90, 'نوے');
add('sau', 'سو'); add('hazar', 'ہزار'); add('lakh', 'لاکھ');
add('dhai', 'ڈھائی'); add('dedh', 'ڈیڑھ'); add('sawa', 'سوا'); add('paune', 'پونے'); add('saadhe', 'ساڑھے');

// ---------------------------------------------------------------- English (also typed Hinglish)
export const ENGLISH_NUMBERS = {};
{
  const ones = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  ones.forEach((w, i) => { ENGLISH_NUMBERS[w] = String(i + 1); });
  const tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  tens.forEach((w, i) => { ENGLISH_NUMBERS[w] = String((i + 2) * 10); });
  ENGLISH_NUMBERS.hundred = 'sau'; ENGLISH_NUMBERS.hundreds = 'sau';
  ENGLISH_NUMBERS.thousand = 'hazar'; ENGLISH_NUMBERS.thousands = 'hazar';
  ENGLISH_NUMBERS.lakh = 'lakh'; ENGLISH_NUMBERS.lakhs = 'lakh'; ENGLISH_NUMBERS.lac = 'lakh'; ENGLISH_NUMBERS.lacs = 'lakh';
}
// Extra Roman Hindi spellings that are not in the evaluator's own tables.
export const ROMAN_EXTRA = { lakh: 'lakh', lac: 'lakh', laakh: 'lakh', lakhs: 'lakh', saadhe: 'saadhe', sadhe: 'saadhe' };
