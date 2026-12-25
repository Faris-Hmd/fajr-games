package com.tahaddi.mufradat;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * Arabic 3-letter Modern Standard Arabic (فصحى) dictionary, normalization,
 * single-letter deck generator + Star Jokers, and bot move finder.
 */
public class ArabicDictionary {
    public static final String JOKER_SYMBOL = "★";

    public static final String[] ARABIC_LETTERS = {
        "ا", "ب", "ت", "ث", "ج", "ح", "خ",
        "د", "ذ", "ر", "ز", "س", "ش", "ص",
        "ض", "ط", "ظ", "ع", "غ", "ف", "ق",
        "ك", "ل", "م", "ن", "ه", "و", "ي"
    };

    private static final Set<String> LETTER_SET = new HashSet<>(Arrays.asList(ARABIC_LETTERS));

    private static final Map<String, Integer> LETTER_WEIGHTS = new LinkedHashMap<>();
    static {
        LETTER_WEIGHTS.put("ر", 15); LETTER_WEIGHTS.put("ل", 15); LETTER_WEIGHTS.put("م", 14);
        LETTER_WEIGHTS.put("ن", 14); LETTER_WEIGHTS.put("ب", 13); LETTER_WEIGHTS.put("س", 12);
        LETTER_WEIGHTS.put("ع", 12); LETTER_WEIGHTS.put("ف", 11); LETTER_WEIGHTS.put("ق", 11);
        LETTER_WEIGHTS.put("د", 11); LETTER_WEIGHTS.put("ح", 11); LETTER_WEIGHTS.put("ا", 11);
        LETTER_WEIGHTS.put("و", 10); LETTER_WEIGHTS.put("ي", 10); LETTER_WEIGHTS.put("ك", 10);
        LETTER_WEIGHTS.put("ت", 9);  LETTER_WEIGHTS.put("ش", 9);  LETTER_WEIGHTS.put("ص", 9);
        LETTER_WEIGHTS.put("ج", 9);  LETTER_WEIGHTS.put("ه", 8);  LETTER_WEIGHTS.put("خ", 7);
        LETTER_WEIGHTS.put("ز", 7);  LETTER_WEIGHTS.put("ط", 7);  LETTER_WEIGHTS.put("ض", 6);
        LETTER_WEIGHTS.put("غ", 5);  LETTER_WEIGHTS.put("ذ", 5);  LETTER_WEIGHTS.put("ث", 4);
        LETTER_WEIGHTS.put("ظ", 4);
    }

    private static final String[] CURATED_STARTERS = {
        "فجر", "بيت", "قمر", "نهر", "بحر", "سفر", "اهل", "سلم", "حقل", "صقر",
        "مطر", "نور", "شمس", "جبل", "علم", "قلم", "كتب", "لعب", "عمل", "فرح",
        "امل", "عسل", "نحل", "جمل", "اسد", "نمر", "فيل", "طير", "سوق", "درب",
        "حرب", "غرب", "شرق", "برق", "رعد", "غيم", "ثلج", "برد", "نار", "دار",
        "جار", "غار", "تاج", "باب", "ناب", "غاب", "قلب", "كلب", "ملح", "بلح",
        "فتح", "مسح", "سبح", "ربح", "جرح", "طرح", "شرح", "عرض", "ارض", "حفظ",
        "نجم", "حجم", "فحم", "لحم", "سهم", "فهم", "زهر", "مهر", "شهر", "ظهر",
        "سهر", "جهر", "بدر", "صدر", "قدر", "شعر", "سعر", "ذعر", "قعر", "نقر",
        "صبر", "خبر", "حبر", "قبر", "عمر", "تمر", "قصر", "عصر", "نصر", "قطر",
        "سطر", "عطر", "خطر", "شطر", "بطل", "سهل", "جهل", "نهل", "ليل", "خيل",
        "صيف", "ضيف", "سيف", "زيت", "صوت", "موت", "حوت", "لون", "كون", "نوم",
        "يوم", "قوم", "روح", "موج", "زوج", "برج", "درج", "ورد", "فرد", "عقد",
        "نقد", "مجد", "وجد", "جلد", "بلد", "ولد", "رصد", "رسم", "قسم", "جسم",
        "مسك", "سمك", "ملك", "شكر", "فكر", "ذكر", "سكر"
    };

    public static class Card {
        public final String id;
        public final String letter;
        public final boolean isJoker;

        public Card(String id, String letter, boolean isJoker) {
            this.id = id;
            this.letter = letter;
            this.isJoker = isJoker;
        }
    }

    public static class BotMove {
        public final String cardId;
        public final int slot;
        public final String jokerLetter;
        public final String word;
        public final boolean isJoker;
        public final boolean isCommon;

        public BotMove(String cardId, int slot, String jokerLetter, String word, boolean isJoker, boolean isCommon) {
            this.cardId = cardId;
            this.slot = slot;
            this.jokerLetter = jokerLetter;
            this.word = word;
            this.isJoker = isJoker;
            this.isCommon = isCommon;
        }
    }

    private final Set<String> words = new HashSet<>(6000);
    private final Set<String> commonWords = new HashSet<>(4000);
    private final Map<String, String> meanings = new LinkedHashMap<>(2500);
    private final List<String> starters = new ArrayList<>();
    private final Random random = new Random();
    private java.io.File approvedWordsFile;

    public ArabicDictionary(InputStream wordsStream) throws IOException {
        this(wordsStream, null, null);
    }

    public ArabicDictionary(InputStream wordsStream, InputStream commonStream) throws IOException {
        this(wordsStream, commonStream, null);
    }

    public ArabicDictionary(InputStream wordsStream, InputStream commonStream, InputStream meaningsStream) throws IOException {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(wordsStream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String norm = normalizeArabic(line);
                if (norm.length() == 3) {
                    words.add(norm);
                }
            }
        }
        if (commonStream != null) {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(commonStream, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    String norm = normalizeArabic(line);
                    if (norm.length() == 3 && words.contains(norm)) {
                        commonWords.add(norm);
                    }
                }
            }
        }
        if (meaningsStream != null) {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(meaningsStream, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    int tab = line.indexOf('\t');
                    if (tab > 0 && tab < line.length() - 1) {
                        String key = normalizeArabic(line.substring(0, tab));
                        String def = line.substring(tab + 1).trim();
                        if (key.length() == 3 && !def.isEmpty()) {
                            meanings.put(key, def);
                        }
                    }
                }
            }
        }
        for (String s : CURATED_STARTERS) {
            String n = normalizeArabic(s);
            if (words.contains(n)) starters.add(n);
        }
        if (starters.isEmpty()) starters.add("فجر");
    }

    public synchronized void setApprovedWordsFile(java.io.File file) {
        this.approvedWordsFile = file;
        if (file == null || !file.exists()) return;
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(new java.io.FileInputStream(file), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String norm = normalizeArabic(line);
                if (norm.length() == 3) {
                    words.add(norm);
                    commonWords.add(norm);
                }
            }
        } catch (IOException ignored) {}
    }

    public synchronized boolean addApprovedWord(String word) {
        String norm = normalizeArabic(word);
        if (norm.length() != 3) return false;
        boolean newlyAdded = words.add(norm);
        commonWords.add(norm);
        if (newlyAdded && approvedWordsFile != null) {
            try (java.io.OutputStreamWriter w = new java.io.OutputStreamWriter(
                    new java.io.FileOutputStream(approvedWordsFile, true), StandardCharsets.UTF_8)) {
                w.write(norm + "\n");
            } catch (IOException ignored) {}
        }
        return newlyAdded;
    }

    public String getMeaning(String word) {
        String def = meanings.get(normalizeArabic(word));
        return (def != null && !def.isEmpty())
            ? def
            : "لا يوجد تعريف مختصر مسجّل لهذه الكلمة — تحقّق من معناها شفهياً!";
    }

    public boolean isCommonWord(String word) {
        return commonWords.isEmpty() || commonWords.contains(normalizeArabic(word));
    }

    public int size() {
        return words.size();
    }

    public static boolean isArabicLetter(String s) {
        return s != null && LETTER_SET.contains(s);
    }

    public static String normalizeArabic(String str) {
        if (str == null) return "";
        StringBuilder sb = new StringBuilder(str.length());
        for (int i = 0; i < str.length(); i++) {
            char ch = str.charAt(i);
            // Skip whitespace, tashkeel, tatweel
            if (Character.isWhitespace(ch) || ch == '\u0640' || ch == '\u0670' || (ch >= '\u064B' && ch <= '\u065F')) {
                continue;
            }
            if (ch == 'أ' || ch == 'إ' || ch == 'آ' || ch == 'ٱ') ch = 'ا';
            else if (ch == 'ة') ch = 'ه';
            else if (ch == 'ى' || ch == 'ئ') ch = 'ي';
            else if (ch == 'ؤ') ch = 'و';
            sb.append(ch);
        }
        return sb.toString();
    }

    public boolean isValidWord(String word, Set<String> customWords) {
        String norm = normalizeArabic(word);
        if (norm.length() != 3) return false;
        if (words.contains(norm)) return true;
        return customWords != null && customWords.contains(norm);
    }

    public String pickStarterWord(Set<String> exclude) {
        List<String> pool = new ArrayList<>();
        for (String s : starters) {
            if (exclude == null || !exclude.contains(s)) pool.add(s);
        }
        if (pool.isEmpty()) pool = starters;
        return pool.get(random.nextInt(pool.size()));
    }

    public List<Card> createDeck(int jokerCount, int multiplier) {
        List<Card> deck = new ArrayList<>();
        int idCounter = 1;
        for (int m = 0; m < multiplier; m++) {
            for (Map.Entry<String, Integer> entry : LETTER_WEIGHTS.entrySet()) {
                int count = Math.max(2, (int) Math.round(entry.getValue() * 0.65));
                for (int i = 0; i < count; i++) {
                    deck.add(new Card("c_" + (idCounter++) + "_" + Integer.toHexString(random.nextInt(0xffff)), entry.getKey(), false));
                }
            }
            for (int j = 0; j < jokerCount; j++) {
                deck.add(new Card("j_" + (idCounter++) + "_" + Integer.toHexString(random.nextInt(0xffff)), JOKER_SYMBOL, true));
            }
        }
        Collections.shuffle(deck, random);
        return deck;
    }

    public List<BotMove> findValidMoves(String currentWord, List<Card> hand, Set<String> usedWords, Set<String> customWords) {
        String norm = normalizeArabic(currentWord);
        if (norm.length() != 3) return Collections.emptyList();
        char[] chars = norm.toCharArray();
        List<BotMove> moves = new ArrayList<>();

        for (Card card : hand) {
            if (card.isJoker) {
                for (int slot = 0; slot < 3; slot++) {
                    for (String cand : ARABIC_LETTERS) {
                        char c = cand.charAt(0);
                        if (c == chars[slot]) continue;
                        char[] next = chars.clone();
                        next[slot] = c;
                        String nextWord = new String(next);
                        if (!usedWords.contains(nextWord) && isValidWord(nextWord, customWords)) {
                            moves.add(new BotMove(card.id, slot, cand, nextWord, true, isCommonWord(nextWord)));
                        }
                    }
                }
            } else {
                char c = card.letter.charAt(0);
                for (int slot = 0; slot < 3; slot++) {
                    if (c == chars[slot]) continue;
                    char[] next = chars.clone();
                    next[slot] = c;
                    String nextWord = new String(next);
                    if (!usedWords.contains(nextWord) && isValidWord(nextWord, customWords)) {
                        moves.add(new BotMove(card.id, slot, null, nextWord, false, isCommonWord(nextWord)));
                    }
                }
            }
        }
        return moves;
    }
}
