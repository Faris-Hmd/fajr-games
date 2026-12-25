package com.tahaddi.mufradat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * Shared helpers & data models for the two additional LAN + Bot party card games:
 * 1) "fruits" — 4 فواكه (4-of-a-kind rapid passing)
 * 2) "cards"  — كوتشينة المطابقة (Crazy Eights / Mau-Mau suit-or-rank matching)
 */
public final class MiniGames {
    private MiniGames() {}

    public static final class FruitDef {
        public final String id, name, emoji, color, bg;
        FruitDef(String id, String name, String emoji, String color, String bg) {
            this.id = id; this.name = name; this.emoji = emoji; this.color = color; this.bg = bg;
        }
    }

    public static final FruitDef[] FRUITS = {
        new FruitDef("apple",      "تفاح",   "🍎", "#d94141", "#fff0ee"),
        new FruitDef("mango",      "مانجو",  "🥭", "#d98a10", "#fff7e6"),
        new FruitDef("banana",     "موز",    "🍌", "#b5920e", "#fffbe2"),
        new FruitDef("grape",      "عنب",    "🍇", "#7640b0", "#f5edff"),
        new FruitDef("orange",     "برتقال", "🍊", "#de6214", "#fff3e8"),
        new FruitDef("melon",      "بطيخ",   "🍉", "#1f9460", "#e8fbf2"),
        new FruitDef("strawberry", "فراولة", "🍓", "#d62d5a", "#ffedf2"),
        new FruitDef("pineapple",  "أناناس", "🍍", "#c48d0a", "#fff9de"),
        new FruitDef("kiwi",       "كيوي",   "🥝", "#588a24", "#f1fbe6"),
        new FruitDef("cherry",     "كرز",    "🍒", "#b81f3f", "#ffeaee"),
        new FruitDef("peach",      "خوخ",    "🍑", "#d9694a", "#fff1ec"),
        new FruitDef("pear",       "كمثرى",  "🍐", "#6b9420", "#f3f9e6")
    };

    public static final class SuitDef {
        public final String id, symbol, name, color;
        SuitDef(String id, String symbol, String name, String color) {
            this.id = id; this.symbol = symbol; this.name = name; this.color = color;
        }
    }

    public static final SuitDef[] SUITS = {
        new SuitDef("hearts",   "♥", "قلب",    "#d63638"),
        new SuitDef("diamonds", "♦", "ديناري", "#d63638"),
        new SuitDef("spades",   "♠", "بستوني", "#1b2421"),
        new SuitDef("clubs",    "♣", "سباتي",  "#1b2421")
    };

    public static final String[] RANKS = { "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K" };

    public static final class FruitCard {
        public final String id;
        public final FruitDef fruit;
        public FruitCard(String id, FruitDef fruit) {
            this.id = id; this.fruit = fruit;
        }
        public JSONObject toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("id", id);
                o.put("fruitId", fruit.id);
                o.put("name", fruit.name);
                o.put("emoji", fruit.emoji);
                o.put("color", fruit.color);
                o.put("bg", fruit.bg);
            } catch (Exception ignored) {}
            return o;
        }
    }

    public static final class PlayingCard {
        public final String id, suit, symbol, suitName, color, rank, action;
        public final boolean isWild;
        public PlayingCard(String id, SuitDef s, String rank) {
            this.id = id;
            this.suit = s.id;
            this.symbol = s.symbol;
            this.suitName = s.name;
            this.color = s.color;
            this.rank = rank;
            this.isWild = "8".equals(rank);
            if ("8".equals(rank)) this.action = "wild";
            else if ("2".equals(rank)) this.action = "draw2";
            else if ("4".equals(rank)) this.action = "pass2";
            else this.action = null;
        }
        public JSONObject toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("id", id);
                o.put("suit", suit);
                o.put("symbol", symbol);
                o.put("suitName", suitName);
                o.put("color", color);
                o.put("rank", rank);
                o.put("isWild", isWild);
                o.put("action", action != null ? action : JSONObject.NULL);
            } catch (Exception ignored) {}
            return o;
        }
    }

    public static SuitDef getSuitMeta(String id) {
        for (SuitDef s : SUITS) if (s.id.equals(id)) return s;
        return SUITS[0];
    }

    public static boolean isValidSuit(String id) {
        for (SuitDef s : SUITS) if (s.id.equals(id)) return true;
        return false;
    }

    public static List<FruitCard> createFruitsDeck(int playerCount, Random rng) {
        int count = Math.min(FRUITS.length, Math.max(4, playerCount + 2));
        List<FruitDef> pool = new ArrayList<>();
        Collections.addAll(pool, FRUITS);
        Collections.shuffle(pool, rng);
        List<FruitCard> deck = new ArrayList<>();
        int n = 1;
        for (int i = 0; i < count; i++) {
            FruitDef f = pool.get(i);
            for (int k = 0; k < 4; k++) {
                deck.add(new FruitCard("fr_" + (n++) + "_" + rng.nextInt(999), f));
            }
        }
        Collections.shuffle(deck, rng);
        return deck;
    }

    public static int getMaxMatchCount(List<FruitCard> hand) {
        if (hand == null || hand.isEmpty()) return 0;
        Map<String, Integer> counts = new HashMap<>();
        int max = 0;
        for (FruitCard c : hand) {
            int next = counts.getOrDefault(c.fruit.id, 0) + 1;
            counts.put(c.fruit.id, next);
            if (next > max) max = next;
        }
        return max;
    }

    public static boolean hasFourOfAKind(List<FruitCard> hand) {
        return getMaxMatchCount(hand) >= 4;
    }

    public static FruitCard chooseFruitsBotPass(List<FruitCard> hand, Random rng) {
        if (hand == null || hand.isEmpty()) return null;
        Map<String, Integer> counts = new HashMap<>();
        for (FruitCard c : hand) counts.put(c.fruit.id, counts.getOrDefault(c.fruit.id, 0) + 1);
        int min = Integer.MAX_VALUE;
        List<FruitCard> cands = new ArrayList<>();
        for (FruitCard c : hand) {
            int cnt = counts.getOrDefault(c.fruit.id, 0);
            if (cnt < min) { min = cnt; cands.clear(); cands.add(c); }
            else if (cnt == min) cands.add(c);
        }
        return cands.get(rng.nextInt(cands.size()));
    }

    public static List<PlayingCard> createCardsDeck(Random rng) {
        List<PlayingCard> deck = new ArrayList<>(52);
        int n = 1;
        for (SuitDef s : SUITS) {
            for (String r : RANKS) {
                deck.add(new PlayingCard("k_" + (n++) + "_" + s.id.charAt(0) + r, s, r));
            }
        }
        Collections.shuffle(deck, rng);
        return deck;
    }

    public static boolean canPlayCard(PlayingCard card, String activeSuit, String activeRank) {
        if (card == null) return false;
        if ("8".equals(card.rank)) return true;
        return card.suit.equals(activeSuit) || card.rank.equals(activeRank);
    }

    public static String chooseBestSuitForBot(List<PlayingCard> hand, String excludeId) {
        Map<String, Integer> counts = new HashMap<>();
        for (PlayingCard c : hand) {
            if (c.id.equals(excludeId)) continue;
            counts.put(c.suit, counts.getOrDefault(c.suit, 0) + 1);
        }
        String best = "hearts";
        int bestCnt = -1;
        for (SuitDef s : SUITS) {
            int cnt = counts.getOrDefault(s.id, 0);
            if (cnt > bestCnt) { bestCnt = cnt; best = s.id; }
        }
        return best;
    }
}
