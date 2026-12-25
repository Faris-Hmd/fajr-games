'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Open-source Arabic 3-letter dictionary powered by Arramooz Alwaseet
 * (nouns, مصادر, and adjectives ONLY — no verbs, no archaic gibberish).
 * Court-approved words are persisted permanently to data/approved_words.txt.
 */

const DATA_DIR = path.join(__dirname, '..', 'data');
const ARRAMOOZ_WORDS_PATH = path.join(DATA_DIR, 'arramooz_words.txt');
const APPROVED_WORDS_PATH = path.join(DATA_DIR, 'approved_words.txt');

// 28 standard Arabic letters (ا represents ا/أ/إ/آ)
const ARABIC_LETTERS = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ',
  'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق',
  'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'
];

// Weighted letter distribution calibrated to Arabic 3-letter nouns & مصادر
const LETTER_WEIGHTS = {
  'ر': 15, 'ل': 15, 'م': 14, 'ن': 14, 'ب': 13,
  'س': 12, 'ع': 12, 'ف': 11, 'ق': 11, 'د': 11,
  'ح': 11, 'ا': 11, 'و': 10, 'ي': 10, 'ك': 10,
  'ت': 9,  'ش': 9,  'ص': 9,  'ج': 9,  'ه': 8,
  'خ': 7,  'ز': 7,  'ط': 7,  'ض': 6,  'غ': 5,
  'ذ': 5,  'ث': 4,  'ظ': 4
};

const JOKER_SYMBOL = '★';

function normalizeArabic(str) {
  if (typeof str !== 'string') return '';
  return str
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
}

const DICTIONARY_SET = new Set();
const COMMON_WORDS_SET = new Set();
const APPROVED_WORDS_SET = new Set();

function loadWordFile(filePath, targetSet, markCommon = false) {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const norm = normalizeArabic(line);
    if (norm.length === 3 && [...norm].every(ch => ARABIC_LETTERS.includes(ch))) {
      targetSet.add(norm);
      if (markCommon) COMMON_WORDS_SET.add(norm);
    }
  }
}

// 1) Load open-source Arramooz 3-letter nouns & مصادر
loadWordFile(ARRAMOOZ_WORDS_PATH, DICTIONARY_SET, false);

// 2) Load any words permanently approved by the court in previous games
loadWordFile(APPROVED_WORDS_PATH, APPROVED_WORDS_SET, true);
for (const w of APPROVED_WORDS_SET) {
  DICTIONARY_SET.add(w);
}

// Curated high-frequency everyday nouns & مصادر (prioritized by bots & starters)
const COMMON_SEED = [
  'فجر', 'قمر', 'سفر', 'صبر', 'فرح', 'حزن', 'نهر', 'بحر', 'جبل', 'سهل',
  'شمس', 'مطر', 'نور', 'علم', 'قلم', 'عمل', 'لعب', 'امل', 'عسل', 'نحل',
  'جمل', 'اسد', 'نمر', 'فيل', 'طير', 'سوق', 'درب', 'حرب', 'غرب', 'شرق',
  'برق', 'رعد', 'غيم', 'ثلج', 'برد', 'نار', 'دار', 'جار', 'غار', 'تاج',
  'باب', 'ناب', 'قلب', 'كلب', 'ملح', 'بلح', 'صلح', 'فتح', 'مسح', 'ربح',
  'مدح', 'جرح', 'طرح', 'شرح', 'عرض', 'ارض', 'فرض', 'قرض', 'حفظ', 'نجم',
  'حجم', 'فحم', 'لحم', 'وهم', 'سهم', 'فهم', 'زهر', 'مهر', 'شهر', 'طهر',
  'ظهر', 'سهر', 'جهر', 'بدر', 'صدر', 'قدر', 'عذر', 'نذر', 'حذر', 'بذر',
  'شعر', 'سعر', 'ذعر', 'قعر', 'نقر', 'فقر', 'بقر', 'خبر', 'حبر', 'قبر',
  'جبر', 'عبر', 'شبر', 'كبر', 'عمر', 'تمر', 'جمر', 'خمر', 'سمر', 'قصر',
  'عصر', 'نصر', 'مصر', 'بصر', 'قطر', 'سطر', 'عطر', 'خطر', 'شطر', 'فطر',
  'بطل', 'اهل', 'جهل', 'نهل', 'مهل', 'ليل', 'خيل', 'سيل', 'ميل', 'صيف',
  'ضيف', 'طيف', 'سيف', 'ريف', 'زيت', 'بيت', 'صوت', 'موت', 'حوت', 'توت',
  'لون', 'كون', 'عون', 'نوم', 'يوم', 'قوم', 'صوم', 'لوم', 'روح', 'لوح',
  'موج', 'فوج', 'زوج', 'برج', 'درج', 'فرج', 'ورد', 'طرد', 'قرد', 'فرد',
  'عقد', 'نقد', 'فقد', 'حقد', 'مجد', 'رسم', 'وسم', 'قسم', 'جسم', 'اسم',
  'ملك', 'فلك', 'سلك', 'مسك', 'سمك', 'شكر', 'فكر', 'ذكر', 'بكر', 'مكر',
  'وكر', 'غجر', 'ضجر', 'ظفر', 'شفر', 'صقر', 'صقل', 'حقل', 'كره', 'لغه',
  'مدن', 'سلع', 'بيض', 'خبز', 'صحن', 'كوب', 'طبق', 'جرس', 'ثوب', 'شوك',
  'قمح', 'عدس', 'فول', 'بصل', 'ثوم', 'عنب', 'تين', 'موز', 'لبن', 'جبن',
  'زبد', 'شاي', 'دفء', 'صوم', 'حجج', 'عزم', 'حسم', 'عدل', 'ظلم', 'كرم',
  'بخل', 'حقد', 'حسد', 'صدق', 'كذب', 'غدر', 'خوف', 'امن', 'رعب', 'امل',
  'تعب', 'جهد', 'كسب', 'رزق', 'فوز', 'خسر', 'بيع', 'دفع', 'منع', 'جمع',
  'فرق', 'فصل', 'وصل', 'قطع', 'زرع', 'حصد', 'طبخ', 'طحن', 'رسم', 'نحت',
  'نقش', 'نسخ', 'طبع', 'نشر', 'بحث', 'فحص', 'درس', 'سمع', 'نظر', 'لمس',
  'نطق', 'همس', 'صمت', 'قفز', 'ركض', 'مشي', 'سبح', 'غوص', 'عوم', 'غضب',
  'عفو', 'صفح', 'ندم', 'شوق', 'ملل', 'وجه', 'عين', 'اذن', 'انف', 'عنق',
  'كتف', 'صدر', 'بطن', 'قدم', 'كعب', 'جلد', 'عظم', 'دمع', 'نفس', 'عقل',
  'ذهن', 'بلد', 'وطن', 'مقر', 'جسر', 'نفق', 'وسط', 'ركن', 'قمه', 'قاع',
  'رمل', 'طين', 'حجر', 'صخر', 'كهف', 'غار', 'روض', 'مرج', 'ذهب', 'فضه',
  'مسك', 'رجل', 'طفل', 'بنت', 'ابن', 'اخت', 'خال', 'جار', 'عدو', 'شيخ',
  'قوم', 'ناس', 'شعب', 'جيل', 'بشر', 'فرد', 'ديك', 'بوم', 'نسر', 'قرش',
  'نمل', 'دود', 'ثور', 'عجل', 'غنم', 'كبش', 'فهد', 'ذيب', 'فرس', 'بغل'
];

for (const w of COMMON_SEED) {
  const n = normalizeArabic(w);
  if (n.length === 3 && [...n].every(ch => ARABIC_LETTERS.includes(ch))) {
    DICTIONARY_SET.add(n);
    COMMON_WORDS_SET.add(n);
  }
}

// Curated starter words (all verified inside DICTIONARY_SET)
const CURATED_STARTERS = COMMON_SEED
  .map(normalizeArabic)
  .filter((w, i, arr) => w.length === 3 && DICTIONARY_SET.has(w) && arr.indexOf(w) === i);

/**
 * Permanently add a court-approved word to the dictionary and persist to disk.
 */
function addApprovedWord(word) {
  const norm = normalizeArabic(word);
  if (norm.length !== 3 || ![...norm].every(ch => ARABIC_LETTERS.includes(ch))) {
    return false;
  }
  const alreadyKnown = DICTIONARY_SET.has(norm);
  DICTIONARY_SET.add(norm);
  COMMON_WORDS_SET.add(norm);
  if (!APPROVED_WORDS_SET.has(norm)) {
    APPROVED_WORDS_SET.add(norm);
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.appendFileSync(APPROVED_WORDS_PATH, norm + '\n', 'utf8');
    } catch (_) {}
  }
  return !alreadyKnown;
}

function isValidWord(word, customWordsSet = null) {
  const norm = normalizeArabic(word);
  if (norm.length !== 3) return false;
  if (DICTIONARY_SET.has(norm)) return true;
  if (customWordsSet && customWordsSet.has(norm)) return true;
  return false;
}

function isCommonWord(word) {
  return COMMON_WORDS_SET.has(normalizeArabic(word));
}

function pickStarterWord(excludeSet = null) {
  const pool = CURATED_STARTERS.filter(w => !excludeSet || !excludeSet.has(w));
  const list = pool.length > 0 ? pool : CURATED_STARTERS;
  return list[Math.floor(Math.random() * list.length)];
}

function findValidMoves(currentWord, hand, usedWordsSet, customWordsSet = null) {
  const normWord = normalizeArabic(currentWord);
  const chars = [...normWord];
  const moves = [];

  for (const card of hand) {
    if (card.isJoker || card.letter === JOKER_SYMBOL) {
      for (let slot = 0; slot < 3; slot++) {
        for (const candidateLetter of ARABIC_LETTERS) {
          if (candidateLetter === chars[slot]) continue;
          const nextChars = [...chars];
          nextChars[slot] = candidateLetter;
          const nextWord = nextChars.join('');
          if (!usedWordsSet.has(nextWord) && isValidWord(nextWord, customWordsSet)) {
            moves.push({
              cardId: card.id,
              slot,
              jokerLetter: candidateLetter,
              word: nextWord,
              isJoker: true,
              isCommon: COMMON_WORDS_SET.has(nextWord)
            });
          }
        }
      }
    } else {
      const letter = card.letter;
      for (let slot = 0; slot < 3; slot++) {
        if (letter === chars[slot]) continue;
        const nextChars = [...chars];
        nextChars[slot] = letter;
        const nextWord = nextChars.join('');
        if (!usedWordsSet.has(nextWord) && isValidWord(nextWord, customWordsSet)) {
          moves.push({
            cardId: card.id,
            slot,
            jokerLetter: null,
            word: nextWord,
            isJoker: false,
            isCommon: COMMON_WORDS_SET.has(nextWord)
          });
        }
      }
    }
  }
  return moves;
}

function createDeck(jokerCount = 6, deckMultiplier = 1) {
  const cards = [];
  let idCounter = 1;

  for (let m = 0; m < deckMultiplier; m++) {
    for (const [letter, weight] of Object.entries(LETTER_WEIGHTS)) {
      const count = Math.max(2, Math.round(weight * 0.65));
      for (let i = 0; i < count; i++) {
        cards.push({
          id: `c_${idCounter++}_${Math.random().toString(36).slice(2, 6)}`,
          letter,
          isJoker: false
        });
      }
    }

    for (let j = 0; j < jokerCount; j++) {
      cards.push({
        id: `j_${idCounter++}_${Math.random().toString(36).slice(2, 6)}`,
        letter: JOKER_SYMBOL,
        isJoker: true
      });
    }
  }

  shuffle(cards);
  return cards;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

module.exports = {
  ARABIC_LETTERS,
  JOKER_SYMBOL,
  DICTIONARY_SET,
  COMMON_WORDS_SET,
  APPROVED_WORDS_SET,
  CURATED_STARTERS,
  normalizeArabic,
  isValidWord,
  isCommonWord,
  addApprovedWord,
  pickStarterWord,
  findValidMoves,
  createDeck,
  shuffle
};
