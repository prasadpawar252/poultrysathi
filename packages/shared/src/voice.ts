/** Turns a spoken sentence into a draft entry. It never guesses: anything unclear is returned as an issue to resolve. */
export type VoiceIntent = 'MORTALITY' | 'CULLS' | 'FEED' | 'WATER' | 'EGGS' | 'WEIGHT' | 'ASK';
export interface VoiceDraft { intent: VoiceIntent | null; quantity: number | null; unit: string | null; day: 'TODAY' | 'YESTERDAY'; locale: 'en' | 'mr' | 'hi'; issues: string[]; text: string }

const MR = 'एक दोन तीन चार पाच सहा सात आठ नऊ दहा अकरा बारा तेरा चौदा पंधरा सोळा सतरा अठरा एकोणीस वीस एकवीस बावीस तेवीस चोवीस पंचवीस सव्वीस सत्तावीस अठ्ठावीस एकोणतीस तीस एकतीस बत्तीस तेहतीस चौतीस पस्तीस छत्तीस सदतीस अडतीस एकोणचाळीस चाळीस एक्केचाळीस बेचाळीस त्रेचाळीस चव्वेचाळीस पंचेचाळीस सेहेचाळीस सत्तेचाळीस अठ्ठेचाळीस एकोणपन्नास पन्नास एक्कावन्न बावन्न त्रेपन्न चोपन्न पंचावन्न छप्पन्न सत्तावन्न अठ्ठावन्न एकोणसाठ साठ एकसष्ट बासष्ट त्रेसष्ट चौसष्ट पासष्ट सहासष्ट सदुसष्ट अडुसष्ट एकोणसत्तर सत्तर एक्काहत्तर बाहत्तर त्र्याहत्तर चौऱ्याहत्तर पंच्याहत्तर शहात्तर सत्त्याहत्तर अठ्ठ्याहत्तर एकोणऐंशी ऐंशी एक्क्याऐंशी ब्याऐंशी त्र्याऐंशी चौऱ्याऐंशी पंच्याऐंशी शहाऐंशी सत्त्याऐंशी अठ्ठ्याऐंशी एकोणनव्वद नव्वद एक्क्याण्णव ब्याण्णव त्र्याण्णव चौऱ्याण्णव पंच्याण्णव शहाण्णव सत्त्याण्णव अठ्ठ्याण्णव नव्व्याण्णव'.split(' ');
const HI = 'एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
const EN1 = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const EN10 = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

const nfc = (s: string) => s.normalize('NFC');
const SMALL = new Map<string, number>();
[MR, HI, EN1].forEach((l) => l.forEach((w, i) => SMALL.set(nfc(w), i + 1)));
EN10.forEach((w, i) => SMALL.set(w, (i + 2) * 10));
([['पाँच', 5], ['पंधराशे', 1500], ['छः', 6], ['छे', 6], ['शून्य', 0], ['zero', 0], ['सव्वाशे', 125], ['दीडशे', 150], ['अडीचशे', 250], ['डेढ़सौ', 150]] as [string, number][]).forEach(([w, n]) => SMALL.set(nfc(w), n));
const MULT = new Map<string, number>([['शंभर', 100], ['शे', 100], ['सौ', 100], ['hundred', 100], ['हजार', 1000], ['हज़ार', 1000], ['thousand', 1000], ['लाख', 100000], ['lakh', 100000]].map(([w, n]) => [nfc(w as string), n as number]));
/** Fractions such as "साडे तीन" (3.5) change the meaning of the next number, so they are sent back for manual entry. */
const FRACTION = new Set(['साडे', 'साढ़े', 'सव्वा', 'सवा', 'दीड', 'डेढ़', 'अडीच', 'ढाई', 'पावणे', 'पौने', 'half', 'quarter', 'अर्धा', 'आधा'].map(nfc));

export function extractNumbers(text: string): { numbers: number[]; unclear: boolean } {
  const t = nfc(text).toLowerCase().replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/(\d),(?=\d)/g, '$1').replace(/[।?!,;:"']/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/(\d)([^\d.\s])/g, '$1 $2');
  const out: number[] = []; let cur: number | null = null; let total = 0; let unclear = false;
  const flush = () => { if (cur !== null || total) out.push(total + (cur ?? 0)); cur = null; total = 0; };
  for (const w of t.split(/[\s-]+/).filter(Boolean)) {
    if (FRACTION.has(w)) { unclear = true; continue; }
    if (/^\d+(\.\d+)?$/.test(w)) { if (cur !== null) flush(); cur = Number(w); continue; }
    const joined = w.length > 2 && w.endsWith('शे') ? SMALL.get(w.slice(0, -2)) : undefined; // पाचशे = 500
    const s = SMALL.get(w); const m = MULT.get(w);
    if (s !== undefined) { cur = cur === null ? s : cur % 100 === 0 && s < 100 ? cur + s : cur >= 20 && cur % 10 === 0 && s < 10 ? cur + s : (flush(), s); }
    else if (joined !== undefined) { if (cur !== null) flush(); cur = joined * 100; }
    else if (m === 100) cur = (cur ?? 1) * 100;
    else if (m) { total += (cur ?? 1) * m; cur = null; }
    else if (w !== 'and') flush();
  }
  flush();
  return { numbers: out, unclear };
}

const has = (t: string, ...w: string[]) => w.some((x) => t.includes(nfc(x)));
export function parseVoice(raw: string, hint: 'en' | 'mr' | 'hi' = 'mr'): VoiceDraft {
  const text = raw.trim(); const t = nfc(text).toLowerCase();
  const locale = !/[\u0900-\u097f]/.test(t) ? 'en'
    : has(t, 'आहे', 'मेले', 'मेली', 'खाद्य', 'वापर', 'अंडी', 'कोणती', 'किती', 'काल ', 'केली', 'पाणी', 'माझ्या') ? 'mr'
    : has(t, 'मरे', 'मर गए', 'मुर्गि', 'दाना', 'अंडे', 'कितने', 'कितना', 'है', 'हैं', 'पानी', 'गए') ? 'hi' : hint === 'en' ? 'hi' : hint;
  const issues: string[] = [];
  const day = has(t, 'yesterday', 'काल', 'कल') ? 'YESTERDAY' : 'TODAY';
  const question = /\?/.test(t) || has(t, 'किती', 'कितने', 'कितना', 'कितनी', 'कोणती', 'कोणते', 'कौन', 'क्या', 'कसे', 'कसा', 'कशी', 'कैसे', 'कैसा', 'का ', 'how', 'what', 'which', 'why', 'when');
  if (question) return { intent: 'ASK', quantity: null, unit: null, day, locale, issues, text };

  const found: VoiceIntent[] = [];
  if (has(t, 'मेले', 'मेली', 'मेला', 'मृत', 'मरतूक', 'मरे', 'मर गए', 'मर गई', 'मर गयी', 'मौत', 'died', 'dead', 'mortality', 'death')) found.push('MORTALITY');
  if (has(t, 'cull', 'कलिंग', 'छाटणी', 'छंटाई')) found.push('CULLS');
  if (has(t, 'खाद्य', 'फीड', 'दाना', 'दाणा', 'feed')) found.push('FEED');
  if (has(t, 'पाणी', 'पानी', 'water')) found.push('WATER');
  if (has(t, 'अंडी', 'अंडे', 'अंडा', 'अंड्', 'egg')) found.push('EGGS');
  if (has(t, 'वजन', 'वज़न', 'weight', 'weigh')) found.push('WEIGHT');
  const { numbers, unclear } = extractNumbers(text);
  const intent = found.length === 1 ? found[0] : null;
  if (!found.length) issues.push('INTENT_UNCLEAR'); else if (found.length > 1) issues.push('ONE_THING_AT_A_TIME');
  let quantity: number | null = null;
  if (unclear || numbers.length > 1) issues.push('NUMBER_UNCLEAR'); else if (!numbers.length) issues.push('NUMBER_MISSING'); else quantity = numbers[0];
  let unit: string | null = intent === 'FEED' ? 'KG' : intent === 'WATER' ? 'LITRE' : intent === 'WEIGHT' ? 'G' : null;
  if (intent === 'FEED' && has(t, 'पोती', 'पोते', 'पोत', 'बोरी', 'बोरे', 'bag', 'गोणी')) { unit = 'BAG'; quantity = null; issues.push('BAGS_NEED_KG'); }
  if (intent === 'WEIGHT' && has(t, 'किलो', 'kg', 'kilo') && quantity !== null) quantity = quantity * 1000;
  if (quantity !== null && intent && ['MORTALITY', 'CULLS', 'EGGS'].includes(intent) && !Number.isInteger(quantity)) { quantity = null; issues.push('NUMBER_UNCLEAR'); }
  return { intent, quantity, unit, day, locale, issues, text };
}
