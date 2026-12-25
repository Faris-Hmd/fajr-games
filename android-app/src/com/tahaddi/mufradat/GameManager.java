package com.tahaddi.mufradat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

/**
 * Thread-safe multiplayer + solo game engine for the embedded Android LAN server.
 * Speaks the exact same WebSocket JSON protocol as lib/gameEngine.js.
 */
public class GameManager {
    public interface ClientSession {
        void sendText(String text);
        boolean isOpen();
    }

    private static final String[] BOT_NAMES = {
        "المحنّك", "أبو الفصحى", "الخبير", "داهية الحروف",
        "سريع البديهة", "القنّاص", "المدرّع", "الفارس"
    };
    private static final String[] AVATAR_COLORS = {
        "#2563EB", "#DC2626", "#D97706", "#16A34A",
        "#9333EA", "#0891B2", "#DB2777", "#65A30D"
    };
    private static final String ROOM_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int MAX_PLAYERS = 8;
    private static final int MIN_PLAYERS = 2;
    private static final int CHALLENGE_VOTE_SECONDS = 15;

    private static int getMaxPlayersForGame(String gt) {
        if ("cards".equals(gt) || "fruits".equals(gt)) return 4;
        if ("neon".equals(gt)) return 8;
        return 6;
    }

    private static boolean isValidGameType(String gt) {
        return "words".equals(gt) || "fruits".equals(gt) || "cards".equals(gt) || "neon".equals(gt);
    }

    private final ArabicDictionary dictionary;
    private final SecureRandom random = new SecureRandom();
    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2, r -> {
        Thread t = new Thread(r, "GameScheduler");
        t.setDaemon(true);
        return t;
    });

    private final Map<String, Room> rooms = new LinkedHashMap<>();
    private final Map<ClientSession, ClientRef> clientToRoom = new HashMap<>();

    public GameManager(ArabicDictionary dictionary) {
        this.dictionary = dictionary;
    }

    public void shutdown() {
        scheduler.shutdownNow();
    }

    private static class ClientRef {
        final String roomCode;
        final String playerId;
        ClientRef(String roomCode, String playerId) { this.roomCode = roomCode; this.playerId = playerId; }
    }

    private static class Settings {
        String gameType = "words"; // words | fruits | cards | neon
        int cardsPerPlayer = 10;
        int turnSeconds = 10;
        String timerMode = "auto"; // auto | buzzer
        String validationMode = "classic"; // classic | strict
        boolean falseChallengePenalty = false;
        int jokerCount = 6;
        boolean specialCards = true;
        String botDifficulty = "normal"; // easy | normal | pro
        String neonMode = "ffa"; // ffa | ctf
        String neonArena = "random"; // random | 0 | 1 | 2

        JSONObject toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("gameType", gameType);
                o.put("cardsPerPlayer", cardsPerPlayer);
                o.put("turnSeconds", turnSeconds);
                o.put("timerMode", timerMode);
                o.put("validationMode", validationMode);
                o.put("falseChallengePenalty", falseChallengePenalty);
                o.put("jokerCount", jokerCount);
                o.put("specialCards", specialCards);
                o.put("botDifficulty", botDifficulty);
                o.put("neonMode", neonMode);
                o.put("neonArena", neonArena);
            } catch (Exception ignored) {}
            return o;
        }
    }

    private static class Player {
        String id;
        String token;
        String name;
        boolean isBot;
        boolean connected;
        ClientSession ws;
        String color;
        List<ArabicDictionary.Card> hand = new ArrayList<>();
        List<MiniGames.FruitCard> fruitHand = new ArrayList<>();
        List<MiniGames.PlayingCard> cardHand = new ArrayList<>();
        String team;
        int roundsWon;
        int totalLeftover;
        int wordsPlayed;
        int penalties;
    }

    private static class StagedPlay {
        String playerId;
        String playerName;
        String cardId;
        int slot;
        String letter;
        boolean isJoker;
        String prevWord;
        String nextWord;
        boolean inDictionary;
    }

    private static class LastMove {
        String id;
        String playerId;
        String playerName;
        ArabicDictionary.Card card;
        String prevWord;
        String word;
        int slot;
        String letter;
        boolean isJoker;
        boolean inDictionary;
        boolean challenged;
    }

    private static class Challenge {
        String mode = "meaning";
        String challengerId;
        String challengerName;
        String accusedId;
        String accusedName;
        String word;
        String prevWord;
        boolean inDictionary;
        String meaning;
        List<String> voters = new ArrayList<>();
        Map<String, String> votes = new LinkedHashMap<>();
        long endsAt;
    }

    private static class HistoryEntry {
        String word;
        String playerId;
        String playerName;
        Integer slot;
        String letter;
        boolean isJoker;
        boolean inDictionary;
        long timestamp;
    }

    private static class RoomEvent {
        String id;
        String kind;
        String text;
        long at;
    }

    private static class Room {
        String code;
        String gameType = "words";
        String hostId;
        boolean isSolo;
        String phase = "lobby"; // lobby | countdown | playing | round_over
        Settings settings = new Settings();
        List<Player> players = new ArrayList<>();
        int roundNumber;
        String currentWord = "";
        List<String> usedWords = new ArrayList<>();
        Set<String> usedWordsSet = new HashSet<>();
        Set<String> customWordsSet = new HashSet<>();
        Set<String> starterHistory = new HashSet<>();
        List<ArabicDictionary.Card> reservePile = new ArrayList<>();
        List<ArabicDictionary.Card> discardPile = new ArrayList<>();
        int currentTurnIndex;
        Long turnEndsAt;
        Long countdownEndsAt;
        ScheduledFuture<?> turnTimerHandle;
        ScheduledFuture<?> countdownHandle;
        ScheduledFuture<?> botTimerHandle;
        ScheduledFuture<?> challengeTimerHandle;
        ScheduledFuture<?> fruitsBotTimer;
        int fruitsPassCount;
        String fruitsLastPassBy;
        List<MiniGames.FruitCard> fruitsReserve = new ArrayList<>();
        int fruitsTypeCount;
        List<MiniGames.PlayingCard> cardsReserve = new ArrayList<>();
        List<MiniGames.PlayingCard> cardsDiscard = new ArrayList<>();
        MiniGames.PlayingCard topCard;
        String activeSuit;
        String activeRank;
        int cardsDirection = 1;
        boolean hasDrawnThisTurn;
        StagedPlay stagedPlay;
        LastMove lastMove;
        Challenge challenge;
        Long pausedRemainingMs;
        List<HistoryEntry> history = new ArrayList<>();
        RoomEvent lastEvent;
        JSONObject roundSummary;
    }

    public synchronized JSONArray getPublicRoomsJson() {
        JSONArray arr = new JSONArray();
        for (Room room : rooms.values()) {
            if (room.isSolo) continue;
            try {
                JSONObject o = new JSONObject();
                o.put("code", room.code);
                o.put("gameType", room.gameType);
                Player host = findPlayer(room, room.hostId);
                o.put("hostName", host != null ? host.name : "مضيف");
                o.put("playerCount", room.players.size());
                o.put("maxPlayers", getMaxPlayersForGame(room.gameType));
                o.put("phase", room.phase);
                o.put("settings", room.settings.toJson());
                arr.put(o);
            } catch (Exception ignored) {}
        }
        return arr;
    }

    public synchronized void handleMessage(ClientSession ws, JSONObject msg) {
        String type = msg.optString("type", "");
        switch (type) {
            case "create_room":
                createRoom(ws, msg.optString("name", ""), msg.optJSONObject("settings"), false, false,
                    msg.optString("gameType", ""));
                break;
            case "start_solo":
                startSoloGame(ws, msg.optString("name", ""), msg.optInt("botCount", 1),
                    msg.optString("botDifficulty", "normal"), msg.optJSONObject("settings"),
                    msg.optString("gameType", ""));
                break;
            case "join_room":
                joinRoom(ws, msg.optString("roomCode", ""), msg.optString("name", ""),
                    msg.isNull("token") ? null : msg.optString("token", null));
                break;
            case "rename_player":
                renamePlayer(ws, msg.optString("name", ""));
                break;
            case "set_player_team":
                setPlayerTeam(ws, msg.optString("playerId", ""), msg.optString("team", ""));
                break;
            case "add_bot":
                addBot(ws);
                break;
            case "remove_player":
                removePlayer(ws, msg.optString("playerId", ""));
                break;
            case "update_settings":
                updateSettings(ws, msg.optJSONObject("settings"));
                break;
            case "start_round":
                startRound(ws);
                break;
            case "return_to_lobby":
                returnToLobby(ws);
                break;
            case "stage_card":
                stageCard(ws, msg);
                break;
            case "unstage_card":
                unstageCard(ws);
                break;
            case "press_buzzer":
                pressBuzzer(ws);
                break;
            case "pass_turn":
                passTurn(ws);
                break;
            case "start_challenge":
                startChallenge(ws);
                break;
            case "judge_challenge":
                judgeChallenge(ws, msg.optString("verdict", ""));
                break;
            case "vote_challenge":
                voteChallenge(ws, msg.optString("vote", ""));
                break;
            case "fruits_pass":
                fruitsPass(ws, msg.optString("cardId", ""));
                break;
            case "fruits_claim":
                fruitsClaim(ws);
                break;
            case "cards_play":
                cardsPlay(ws, msg.optString("cardId", ""),
                    msg.isNull("chosenSuit") ? null : msg.optString("chosenSuit", null));
                break;
            case "cards_draw":
                cardsDraw(ws);
                break;
            case "neon_state":
            case "neon_input":
            case "neon_perk":
                relayNeonMessage(ws, msg);
                break;
            case "leave_room":
                leaveRoom(ws);
                break;
            default:
                break;
        }
    }

    private Room createRoom(ClientSession ws, String playerName, JSONObject customSettings, boolean isSolo, boolean silent, String requestedGame) {
        leaveRoom(ws);
        String name = sanitizeName(playerName);
        String code = generateRoomCode();
        String playerId = "p_" + randomHex(4);
        String token = randomHex(8);

        Room room = new Room();
        room.code = code;
        room.hostId = playerId;
        room.isSolo = isSolo;
        applySettingsPatch(room.settings, customSettings);
        String gType = isValidGameType(requestedGame) ? requestedGame
            : (isValidGameType(room.settings.gameType) ? room.settings.gameType : "words");
        room.gameType = gType;
        room.settings.gameType = gType;
        if ("cards".equals(gType) && (customSettings == null || !customSettings.has("cardsPerPlayer"))) {
            room.settings.cardsPerPlayer = 7;
        }

        Player host = new Player();
        host.id = playerId;
        host.token = token;
        host.name = name;
        host.isBot = false;
        host.connected = true;
        host.ws = ws;
        host.color = AVATAR_COLORS[0];
        host.team = "A";
        room.players.add(host);

        if (!isSolo && ("cards".equals(gType) || "fruits".equals(gType))) {
            host.team = "A";
            Set<String> usedNames = new HashSet<>();
            usedNames.add(host.name);
            while (room.players.size() < 4) {
                String botName = null;
                for (String cand : BOT_NAMES) {
                    if (!usedNames.contains(cand)) { botName = cand; break; }
                }
                if (botName == null) botName = "بوت " + room.players.size();
                usedNames.add(botName);
                Player bot = new Player();
                bot.id = "bot_" + randomHex(3);
                bot.name = botName;
                bot.isBot = true;
                bot.connected = true;
                bot.color = AVATAR_COLORS[room.players.size() % AVATAR_COLORS.length];
                bot.team = (room.players.size() % 2 == 0) ? "A" : "B";
                room.players.add(bot);
            }
        }

        rooms.put(code, room);
        clientToRoom.put(ws, new ClientRef(code, playerId));

        sendSession(ws, code, playerId, token);
        if (!silent) broadcastState(room);
        return room;
    }

    private void startSoloGame(ClientSession ws, String playerName, int botCount, String difficulty, JSONObject settingsObj, String requestedGame) {
        int maxP = getMaxPlayersForGame(requestedGame);
        int count;
        if ("cards".equals(requestedGame) || "fruits".equals(requestedGame)) {
            count = 3;
        } else if ("neon".equals(requestedGame)) {
            count = (botCount == 1 || botCount == 3 || botCount == 5 || botCount == 7)
                ? botCount : Math.max(1, Math.min(7, botCount > 0 ? botCount : 3));
        } else {
            count = Math.max(1, Math.min(maxP - 1, botCount));
        }
        JSONObject merged = new JSONObject();
        try {
            if (settingsObj != null) {
                JSONArray names = settingsObj.names();
                if (names != null) {
                    for (int i = 0; i < names.length(); i++) {
                        String k = names.getString(i);
                        merged.put(k, settingsObj.get(k));
                    }
                }
            }
            merged.put("botDifficulty", difficulty);
            if (isValidGameType(requestedGame)) merged.put("gameType", requestedGame);
        } catch (Exception ignored) {}

        Room room = createRoom(ws, playerName, merged, true, true, requestedGame);
        Set<String> usedNames = new HashSet<>();
        for (Player p : room.players) usedNames.add(p.name);

        for (int i = 0; i < count; i++) {
            String botName = null;
            for (String cand : BOT_NAMES) {
                if (!usedNames.contains(cand)) { botName = cand; break; }
            }
            if (botName == null) botName = "بوت " + (i + 1);
            usedNames.add(botName);

            Player bot = new Player();
            bot.id = "bot_" + randomHex(3);
            bot.name = botName;
            bot.isBot = true;
            bot.connected = true;
            bot.color = AVATAR_COLORS[room.players.size() % AVATAR_COLORS.length];
            bot.team = (room.players.size() % 2 == 0) ? "A" : "B";
            room.players.add(bot);
        }

        startRound(ws);
    }

    private void joinRoom(ClientSession ws, String roomCode, String playerName, String reconnectToken) {
        String code = roomCode == null ? "" : roomCode.trim().toUpperCase();
        Room room = rooms.get(code);
        if (room == null) {
            sendError(ws, "الغرفة غير موجودة — تأكد من رمز الغرفة", "Room not found");
            return;
        }

        if (reconnectToken != null && !reconnectToken.isEmpty()) {
            for (Player p : room.players) {
                if (!p.isBot && reconnectToken.equals(p.token)) {
                    if (p.ws != null && p.ws != ws) clientToRoom.remove(p.ws);
                    p.ws = ws;
                    p.connected = true;
                    clientToRoom.put(ws, new ClientRef(code, p.id));
                    sendSession(ws, code, p.id, p.token);
                    broadcastState(room);
                    return;
                }
            }
        }

        if (!"lobby".equals(room.phase)) {
            sendError(ws, "الجولة قيد اللعب حالياً — انتظر عودتهم للغرفة", "Game already in progress");
            return;
        }
        int maxCap = getMaxPlayersForGame(room.gameType);
        if (("cards".equals(room.gameType) || "fruits".equals(room.gameType)) && room.players.size() >= 4) {
            for (int i = room.players.size() - 1; i >= 0; i--) {
                if (room.players.get(i).isBot) {
                    room.players.remove(i);
                    break;
                }
            }
        } else if ("neon".equals(room.gameType) && room.players.size() >= maxCap) {
            for (int i = room.players.size() - 1; i >= 0; i--) {
                if (room.players.get(i).isBot) {
                    room.players.remove(i);
                    break;
                }
            }
        }
        if (room.players.size() >= maxCap) {
            sendError(ws, "الغرفة ممتلئة (الحد الأقصى " + maxCap + " لاعبين)", "Room is full");
            return;
        }

        int countA = 0, countB = 0;
        for (Player p : room.players) {
            if ("A".equals(p.team)) countA++;
            else if ("B".equals(p.team)) countB++;
        }

        Player player = new Player();
        player.id = "p_" + randomHex(4);
        player.token = randomHex(8);
        player.name = sanitizeName(playerName);
        player.isBot = false;
        player.connected = true;
        player.ws = ws;
        player.color = AVATAR_COLORS[room.players.size() % AVATAR_COLORS.length];
        player.team = countA <= countB ? "A" : "B";

        room.players.add(player);
        clientToRoom.put(ws, new ClientRef(code, player.id));
        sendSession(ws, code, player.id, player.token);
        setEvent(room, "player_joined", player.name + " انضم للطاولة!");
        broadcastState(room);
    }

    private void renamePlayer(ClientSession ws, String rawName) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null) return;
        String clean = rawName == null ? "" : rawName.trim();
        if (clean.length() > 18) clean = clean.substring(0, 18);
        if (clean.isEmpty()) {
            sendError(ws, "أدخل اسماً صالحاً", "Enter a valid name");
            return;
        }
        String oldName = actor.name;
        if (oldName.equals(clean)) return;
        actor.name = clean;
        if (room.stagedPlay != null && actor.id.equals(room.stagedPlay.playerId)) {
            room.stagedPlay.playerName = clean;
        }
        if (room.lastMove != null && actor.id.equals(room.lastMove.playerId)) {
            room.lastMove.playerName = clean;
        }
        setEvent(room, "player_renamed", oldName + " غيّر اسمه إلى " + clean);
        broadcastState(room);
    }

    private void setPlayerTeam(ClientSession ws, String targetId, String rawTeam) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !"lobby".equals(room.phase)) return;
        String team = "A".equals(rawTeam) ? "A" : "B".equals(rawTeam) ? "B" : null;
        if (team == null) return;
        Player target = findPlayer(room, (targetId == null || targetId.isEmpty()) ? actor.id : targetId);
        if (target == null) return;
        if (!actor.id.equals(room.hostId) && !target.id.equals(actor.id)) {
            sendError(ws, "المضيف فقط يمكنه تعديل فرق الآخرين", "Host only");
            return;
        }
        for (int i = 0; i < room.players.size(); i++) {
            Player p = room.players.get(i);
            if (!"A".equals(p.team) && !"B".equals(p.team)) {
                p.team = (i % 2 == 0) ? "A" : "B";
            }
        }
        String prevTeam = target.team;
        if (prevTeam.equals(team)) return;

        int teamCap = "neon".equals(room.gameType) ? 4 : 2;
        List<Player> onTarget = new ArrayList<>();
        for (Player p : room.players) {
            if (!p.id.equals(target.id) && team.equals(p.team)) {
                onTarget.add(p);
            }
        }
        if (onTarget.size() >= teamCap) {
            Player swap = null;
            for (Player p : onTarget) if (p.isBot) { swap = p; break; }
            if (swap == null) swap = onTarget.get(0);
            swap.team = prevTeam;
        }
        target.team = team;
        String label = "neon".equals(room.gameType)
            ? ("A".equals(team) ? "الأزرق" : "الأحمر")
            : ("A".equals(team) ? "أ" : "ب");
        setEvent(room, "player_renamed", target.name + " انتقل إلى الفريق " + label);
        broadcastState(room);
    }

    private void addBot(ClientSession ws) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null) return;
        if (!actor.id.equals(room.hostId)) { sendError(ws, "المضيف فقط يمكنه إضافة بوت", "Host only"); return; }
        if (!"lobby".equals(room.phase)) return;
        int maxCap = getMaxPlayersForGame(room.gameType);
        if (room.players.size() >= maxCap) { sendError(ws, "الطاولة ممتلئة", "Table is full"); return; }

        Set<String> usedNames = new HashSet<>();
        int countA = 0, countB = 0;
        for (Player p : room.players) {
            usedNames.add(p.name);
            if ("A".equals(p.team)) countA++;
            else if ("B".equals(p.team)) countB++;
        }
        String botName = null;
        for (String cand : BOT_NAMES) {
            if (!usedNames.contains(cand)) { botName = cand; break; }
        }
        if (botName == null) botName = "بوت " + room.players.size();

        Player bot = new Player();
        bot.id = "bot_" + randomHex(3);
        bot.name = botName;
        bot.isBot = true;
        bot.connected = true;
        bot.color = AVATAR_COLORS[room.players.size() % AVATAR_COLORS.length];
        bot.team = countA <= countB ? "A" : "B";
        room.players.add(bot);
        setEvent(room, "bot_added", "تمت إضافة " + botName + " (بوت)");
        broadcastState(room);
    }

    private void removePlayer(ClientSession ws, String targetId) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null) return;
        if (!actor.id.equals(room.hostId) || targetId.equals(room.hostId) || !"lobby".equals(room.phase)) return;

        Player target = findPlayer(room, targetId);
        if (target == null) return;
        room.players.remove(target);
        if (target.ws != null) {
            clientToRoom.remove(target.ws);
            try {
                JSONObject o = new JSONObject();
                o.put("type", "kicked");
                o.put("message", "تم إخراجك من الغرفة");
                target.ws.sendText(o.toString());
            } catch (Exception ignored) {}
        }
        setEvent(room, "player_left", "غادر " + target.name);
        broadcastState(room);
    }

    private void updateSettings(ClientSession ws, JSONObject patch) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !actor.id.equals(room.hostId) || !"lobby".equals(room.phase)) return;
        applySettingsPatch(room.settings, patch);
        if (isValidGameType(room.settings.gameType)) {
            room.gameType = room.settings.gameType;
            if ("cards".equals(room.gameType) && room.settings.cardsPerPlayer != 5 && room.settings.cardsPerPlayer != 7 && room.settings.cardsPerPlayer != 10) {
                room.settings.cardsPerPlayer = 7;
            }
            if ("words".equals(room.gameType) && room.settings.cardsPerPlayer != 7 && room.settings.cardsPerPlayer != 10 && room.settings.cardsPerPlayer != 12) {
                room.settings.cardsPerPlayer = 10;
            }
        }
        broadcastState(room);
    }

    private void applySettingsPatch(Settings s, JSONObject patch) {
        if (patch == null) return;
        String gt = patch.optString("gameType", "");
        if (isValidGameType(gt)) s.gameType = gt;
        int cards = patch.optInt("cardsPerPlayer", -1);
        if (cards == 5 || cards == 7 || cards == 10 || cards == 12) s.cardsPerPlayer = cards;
        int sec = patch.optInt("turnSeconds", -1);
        if (sec == 10 || sec == 15 || sec == 20 || sec == 30) s.turnSeconds = sec;
        String tm = patch.optString("timerMode", "");
        if ("buzzer".equals(tm) || "auto".equals(tm)) s.timerMode = tm;
        String vm = patch.optString("validationMode", "");
        if ("classic".equals(vm) || "strict".equals(vm)) s.validationMode = vm;
        if (patch.has("falseChallengePenalty")) s.falseChallengePenalty = patch.optBoolean("falseChallengePenalty", false);
        if (patch.has("specialCards")) s.specialCards = patch.optBoolean("specialCards", true);
        int j = patch.optInt("jokerCount", -1);
        if (j == 4 || j == 6 || j == 8) s.jokerCount = j;
        String bd = patch.optString("botDifficulty", "");
        if ("easy".equals(bd) || "normal".equals(bd) || "pro".equals(bd)) s.botDifficulty = bd;
        String nm = patch.optString("neonMode", "");
        if ("ffa".equals(nm) || "ctf".equals(nm)) s.neonMode = nm;
        String na = patch.optString("neonArena", "");
        if ("random".equals(na) || "0".equals(na) || "1".equals(na) || "2".equals(na)) s.neonArena = na;
    }

    private void startRound(ClientSession ws) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null) return;
        if (!actor.id.equals(room.hostId)) { sendError(ws, "المضيف فقط يمكنه بدء الجولة", "Host only"); return; }
        if (room.players.size() < MIN_PLAYERS) { sendError(ws, "تحتاج لاعبين على الأقل للبدء (أو أضف بوت!)", "Need at least 2 players"); return; }
        if (!"lobby".equals(room.phase) && !"round_over".equals(room.phase)) return;

        clearAllTimers(room);
        room.roundNumber += 1;
        room.stagedPlay = null;
        room.lastMove = null;
        room.challenge = null;
        room.pausedRemainingMs = null;
        room.roundSummary = null;
        room.fruitsPassCount = 0;
        room.fruitsLastPassBy = null;
        room.topCard = null;
        room.activeSuit = null;
        room.activeRank = null;
        room.cardsDirection = 1;
        room.hasDrawnThisTurn = false;

        final String rCode = room.code;

        if ("neon".equals(room.gameType)) {
            boolean isCtf = "ctf".equals(room.settings.neonMode);
            Set<String> usedNames = new HashSet<>();
            for (Player p : room.players) usedNames.add(p.name);

            if (isCtf) {
                int cA = 0, cB = 0;
                for (Player p : room.players) {
                    if (!"A".equals(p.team) && !"B".equals(p.team)) {
                        p.team = cA <= cB ? "A" : "B";
                    }
                    if ("A".equals(p.team)) cA++; else cB++;
                }
                while (cA != cB && room.players.size() < 8) {
                    String botTeam = cA < cB ? "A" : "B";
                    String botName = null;
                    for (String cand : BOT_NAMES) {
                        if (!usedNames.contains(cand)) { botName = cand; break; }
                    }
                    if (botName == null) botName = "بوت " + room.players.size();
                    usedNames.add(botName);
                    Player bot = new Player();
                    bot.id = "bot_" + randomHex(3);
                    bot.name = botName;
                    bot.isBot = true;
                    bot.connected = true;
                    bot.color = AVATAR_COLORS[room.players.size() % AVATAR_COLORS.length];
                    bot.team = botTeam;
                    room.players.add(bot);
                    if ("A".equals(botTeam)) cA++; else cB++;
                }
                while (cA > 4) {
                    for (int i = room.players.size() - 1; i >= 0; i--) {
                        if ("A".equals(room.players.get(i).team)) {
                            room.players.get(i).team = "B";
                            cA--; cB++;
                            break;
                        }
                    }
                }
                while (cB > 4) {
                    for (int i = room.players.size() - 1; i >= 0; i--) {
                        if ("B".equals(room.players.get(i).team)) {
                            room.players.get(i).team = "A";
                            cB--; cA++;
                            break;
                        }
                    }
                }
            } else {
                while (room.players.size() < 2) {
                    String botName = null;
                    for (String cand : BOT_NAMES) {
                        if (!usedNames.contains(cand)) { botName = cand; break; }
                    }
                    if (botName == null) botName = "بوت " + room.players.size();
                    usedNames.add(botName);
                    Player bot = new Player();
                    bot.id = "bot_" + randomHex(3);
                    bot.name = botName;
                    bot.isBot = true;
                    bot.connected = true;
                    bot.color = AVATAR_COLORS[room.players.size() % AVATAR_COLORS.length];
                    bot.team = (room.players.size() % 2 == 0) ? "A" : "B";
                    room.players.add(bot);
                }
            }
            room.phase = "playing";
            setEvent(room, "round_starting", isCtf ? "الاستيلاء على العلم 3D — استعدوا للمعركة!" : "معركة الدبابات 3D — ابدأ القتال!");
            broadcastState(room);
            return;
        }

        if ("fruits".equals(room.gameType)) {
            List<MiniGames.FruitCard> fDeck = MiniGames.createFruitsDeck(room.players.size(), random);
            room.fruitsTypeCount = Math.min(MiniGames.FRUITS.length, Math.max(4, room.players.size() + 2));
            for (Player p : room.players) {
                p.fruitHand.clear();
                for (int i = 0; i < 4 && !fDeck.isEmpty(); i++) {
                    p.fruitHand.add(fDeck.remove(fDeck.size() - 1));
                }
            }
            // Remix so nobody starts with 3 or 4 identical fruits
            for (int attempt = 0; attempt < 25 && !fDeck.isEmpty(); attempt++) {
                Player bad = null;
                for (Player p : room.players) {
                    if (MiniGames.getMaxMatchCount(p.fruitHand) >= 3) { bad = p; break; }
                }
                if (bad == null) break;
                Map<String, Integer> cnts = new HashMap<>();
                String bestFid = null; int bestC = 0;
                for (MiniGames.FruitCard fc : bad.fruitHand) {
                    int n = cnts.getOrDefault(fc.fruit.id, 0) + 1;
                    cnts.put(fc.fruit.id, n);
                    if (n > bestC) { bestC = n; bestFid = fc.fruit.id; }
                }
                for (int i = 0; i < bad.fruitHand.size(); i++) {
                    if (bad.fruitHand.get(i).fruit.id.equals(bestFid)) {
                        int rIdx = random.nextInt(fDeck.size());
                        MiniGames.FruitCard tmp = bad.fruitHand.get(i);
                        bad.fruitHand.set(i, fDeck.get(rIdx));
                        fDeck.set(rIdx, tmp);
                        break;
                    }
                }
            }
            room.fruitsReserve = fDeck;
            room.currentTurnIndex = (room.roundNumber - 1) % room.players.size();
            room.phase = "countdown";
            room.countdownEndsAt = System.currentTimeMillis() + 1800L;
            setEvent(room, "round_starting", "الجولة " + room.roundNumber + " — جمّع 4 فواكه متشابهة!");
            broadcastState(room);
            room.countdownHandle = scheduler.schedule(() -> {
                synchronized (GameManager.this) {
                    Room r = rooms.get(rCode);
                    if (r == null || !"countdown".equals(r.phase)) return;
                    r.countdownHandle = null;
                    r.phase = "playing";
                    startFruitsTurn(r);
                    broadcastState(r);
                }
            }, 1800, TimeUnit.MILLISECONDS);
            return;
        }

        if ("cards".equals(room.gameType)) {
            for (Player p : room.players) {
                if (!"A".equals(p.team) && !"B".equals(p.team)) {
                    int cA = 0, cB = 0;
                    for (Player x : room.players) { if ("A".equals(x.team)) cA++; else if ("B".equals(x.team)) cB++; }
                    p.team = cA <= cB ? "A" : "B";
                }
            }
            Set<String> usedNames = new HashSet<>();
            for (Player p : room.players) usedNames.add(p.name);
            while (room.players.size() < 4) {
                String botName = null;
                for (String cand : BOT_NAMES) {
                    if (!usedNames.contains(cand)) { botName = cand; break; }
                }
                if (botName == null) botName = "بوت " + room.players.size();
                usedNames.add(botName);
                int cA = 0;
                for (Player x : room.players) if ("A".equals(x.team)) cA++;
                Player bot = new Player();
                bot.id = "bot_" + randomHex(3);
                bot.name = botName;
                bot.isBot = true;
                bot.connected = true;
                bot.color = AVATAR_COLORS[room.players.size() % AVATAR_COLORS.length];
                bot.team = cA < 2 ? "A" : "B";
                room.players.add(bot);
            }
            List<Player> teamA = new ArrayList<>();
            List<Player> teamB = new ArrayList<>();
            for (Player p : room.players) {
                if ("A".equals(p.team)) teamA.add(p); else teamB.add(p);
            }
            while (teamA.size() > 2) { Player m = teamA.remove(teamA.size() - 1); m.team = "B"; teamB.add(m); }
            while (teamB.size() > 2) { Player m = teamB.remove(teamB.size() - 1); m.team = "A"; teamA.add(m); }
            List<Player> seated = new ArrayList<>();
            for (int i = 0; i < 2; i++) {
                if (i < teamA.size()) seated.add(teamA.get(i));
                if (i < teamB.size()) seated.add(teamB.get(i));
            }
            if (seated.size() == room.players.size()) room.players = seated;
            List<MiniGames.PlayingCard> cDeck = MiniGames.createCardsDeck(random);
            int perPlayer = (room.settings.cardsPerPlayer == 5 || room.settings.cardsPerPlayer == 7 || room.settings.cardsPerPlayer == 10)
                ? room.settings.cardsPerPlayer : 7;
            for (Player p : room.players) {
                p.cardHand.clear();
                for (int i = 0; i < perPlayer && !cDeck.isEmpty(); i++) {
                    p.cardHand.add(cDeck.remove(cDeck.size() - 1));
                }
            }
            // Pick a non-8 starting card
            MiniGames.PlayingCard starterCard = null;
            for (int i = cDeck.size() - 1; i >= 0; i--) {
                if (!"8".equals(cDeck.get(i).rank)) {
                    starterCard = cDeck.remove(i);
                    break;
                }
            }
            if (starterCard == null && !cDeck.isEmpty()) starterCard = cDeck.remove(cDeck.size() - 1);
            room.cardsReserve = cDeck;
            room.cardsDiscard.clear();
            if (starterCard != null) {
                room.cardsDiscard.add(starterCard);
                room.topCard = starterCard;
                room.activeSuit = starterCard.suit;
                room.activeRank = starterCard.rank;
            }
            room.currentTurnIndex = (room.roundNumber - 1) % room.players.size();
            room.phase = "countdown";
            room.countdownEndsAt = System.currentTimeMillis() + 1800L;
            setEvent(room, "round_starting", "الجولة " + room.roundNumber + " — كوتشينة رباعية بالفرق (أ مقابل ب)!");
            broadcastState(room);
            room.countdownHandle = scheduler.schedule(() -> {
                synchronized (GameManager.this) {
                    Room r = rooms.get(rCode);
                    if (r == null || !"countdown".equals(r.phase)) return;
                    r.countdownHandle = null;
                    r.phase = "playing";
                    startCardsTurn(r);
                    broadcastState(r);
                }
            }, 1800, TimeUnit.MILLISECONDS);
            return;
        }

        // Default: 'words'
        int needed = room.players.size() * room.settings.cardsPerPlayer + 45;
        int mult = needed > 125 ? 2 : 1;
        List<ArabicDictionary.Card> deck = dictionary.createDeck(room.settings.jokerCount, mult);

        for (Player p : room.players) {
            p.hand.clear();
            for (int i = 0; i < room.settings.cardsPerPlayer && !deck.isEmpty(); i++) {
                p.hand.add(deck.remove(deck.size() - 1));
            }
        }
        room.reservePile = deck;
        room.discardPile.clear();

        String starter = dictionary.pickStarterWord(room.starterHistory);
        room.starterHistory.add(starter);
        room.currentWord = starter;
        room.usedWords.clear();
        room.usedWords.add(starter);
        room.usedWordsSet.clear();
        room.usedWordsSet.add(starter);
        room.history.clear();
        HistoryEntry first = new HistoryEntry();
        first.word = starter;
        first.playerName = "كلمة البداية";
        first.inDictionary = true;
        first.timestamp = System.currentTimeMillis();
        room.history.add(first);

        room.currentTurnIndex = (room.roundNumber - 1) % room.players.size();
        room.phase = "countdown";
        room.countdownEndsAt = System.currentTimeMillis() + 2400L;
        setEvent(room, "round_starting", "الجولة " + room.roundNumber + " — استعدوا! كلمة البداية: " + starter);
        broadcastState(room);

        room.countdownHandle = scheduler.schedule(() -> {
            synchronized (GameManager.this) {
                Room r = rooms.get(rCode);
                if (r == null || !"countdown".equals(r.phase)) return;
                r.countdownHandle = null;
                r.phase = "playing";
                startTurnTimer(r, null);
                broadcastState(r);
            }
        }, 2400, TimeUnit.MILLISECONDS);
    }

    // =========================================================================
    // FRUITS (4 فواكه)
    // =========================================================================
    private void startFruitsTurn(Room room) {
        clearTurnTimers(room);
        long ms = 10_000L;
        room.turnEndsAt = System.currentTimeMillis() + ms;
        final String rCode = room.code;

        room.turnTimerHandle = scheduler.schedule(() -> {
            synchronized (GameManager.this) {
                Room r = rooms.get(rCode);
                if (r == null || !"playing".equals(r.phase) || !"fruits".equals(r.gameType)) return;
                r.turnTimerHandle = null;
                Player active = r.players.get(r.currentTurnIndex);
                if (MiniGames.hasFourOfAKind(active.fruitHand)) {
                    finishFruitsRound(r, active);
                    return;
                }
                if (active.fruitHand.size() >= 4) {
                    MiniGames.FruitCard auto = active.fruitHand.get(random.nextInt(active.fruitHand.size()));
                    executeFruitsPass(r, active, auto.id, true);
                } else {
                    setEvent(r, "timeout", "انتهى وقت " + active.name + " — انتقل الدور");
                    r.currentTurnIndex = (r.currentTurnIndex + 1) % r.players.size();
                    startFruitsTurn(r);
                    broadcastState(r);
                }
            }
        }, ms, TimeUnit.MILLISECONDS);

        Player active = room.players.get(room.currentTurnIndex);
        if (active.isBot) {
            String diff = room.settings.botDifficulty;
            long delay = "pro".equals(diff) ? 1450L : "easy".equals(diff) ? 2600L : 2000L;
            final String botId = active.id;
            room.botTimerHandle = scheduler.schedule(() -> {
                synchronized (GameManager.this) {
                    Room r = rooms.get(rCode);
                    if (r == null || !"playing".equals(r.phase) || !"fruits".equals(r.gameType)) return;
                    r.botTimerHandle = null;
                    Player curr = r.players.get(r.currentTurnIndex);
                    if (!curr.id.equals(botId)) return;
                    if (MiniGames.hasFourOfAKind(curr.fruitHand)) {
                        finishFruitsRound(r, curr);
                        return;
                    }
                    MiniGames.FruitCard toPass = MiniGames.chooseFruitsBotPass(curr.fruitHand, random);
                    if (toPass != null && curr.fruitHand.size() >= 4) {
                        executeFruitsPass(r, curr, toPass.id, false);
                    } else {
                        r.currentTurnIndex = (r.currentTurnIndex + 1) % r.players.size();
                        startFruitsTurn(r);
                        broadcastState(r);
                    }
                }
            }, delay, TimeUnit.MILLISECONDS);
        }
    }

    private void fruitsPass(ClientSession ws, String cardId) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !"fruits".equals(room.gameType) || !"playing".equals(room.phase)) return;
        Player active = room.players.get(room.currentTurnIndex);
        if (!active.id.equals(actor.id)) {
            sendError(ws, "ليس دورك الآن!", "Not your turn");
            return;
        }
        executeFruitsPass(room, actor, cardId, false);
    }

    private void executeFruitsPass(Room room, Player player, String cardId, boolean isTimeout) {
        if (player.fruitHand.size() < 4) {
            room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.size();
            startFruitsTurn(room);
            broadcastState(room);
            return;
        }
        MiniGames.FruitCard removed = null;
        for (int i = 0; i < player.fruitHand.size(); i++) {
            if (player.fruitHand.get(i).id.equals(cardId)) {
                removed = player.fruitHand.remove(i);
                break;
            }
        }
        if (removed == null) return;
        int pIdx = room.players.indexOf(player);
        Player nextPlayer = room.players.get((pIdx + 1) % room.players.size());

        MiniGames.FruitCard cardToGive = removed;
        if (!room.fruitsReserve.isEmpty() && random.nextDouble() < 0.5) {
            int rIdx = random.nextInt(room.fruitsReserve.size());
            cardToGive = room.fruitsReserve.get(rIdx);
            room.fruitsReserve.set(rIdx, removed);
        }

        if (nextPlayer.fruitHand.size() < 5) {
            nextPlayer.fruitHand.add(cardToGive);
        } else if (!room.fruitsReserve.isEmpty()) {
            int rIdx = random.nextInt(room.fruitsReserve.size());
            MiniGames.FruitCard drawn = room.fruitsReserve.get(rIdx);
            room.fruitsReserve.set(rIdx, cardToGive);
            player.fruitHand.add(drawn);
        } else {
            player.fruitHand.add(cardToGive);
        }

        room.fruitsPassCount += 1;
        room.fruitsLastPassBy = player.id;
        setEvent(room, isTimeout ? "timeout" : "word_locked",
            isTimeout ? ("انتهى وقت " + player.name + " — انتقل الدور تلقائياً") : (player.name + " مرّر بطاقة"));
        room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.size();
        startFruitsTurn(room);
        broadcastState(room);
    }

    private void fruitsClaim(ClientSession ws) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !"fruits".equals(room.gameType) || !"playing".equals(room.phase)) return;
        if (!MiniGames.hasFourOfAKind(actor.fruitHand)) {
            sendError(ws, "تحتاج 4 بطاقات متشابهة من نفس الفاكهة!", "Need 4 matching fruits");
            return;
        }
        finishFruitsRound(room, actor);
    }

    private void finishFruitsRound(Room room, Player winner) {
        clearAllTimers(room);
        room.phase = "round_over";
        winner.roundsWon += 1;

        List<Player> sorted = new ArrayList<>(room.players);
        sorted.sort(Comparator.comparingInt((Player p) -> MiniGames.hasFourOfAKind(p.fruitHand) ? 0 : p.fruitHand.size())
            .thenComparing((a, b) -> Integer.compare(b.roundsWon, a.roundsWon)));
        Player loser = sorted.get(sorted.size() - 1);
        try {
            JSONObject sum = new JSONObject();
            sum.put("gameType", "fruits");
            sum.put("roundNumber", room.roundNumber);
            sum.put("winnerId", winner.id);
            sum.put("winnerName", winner.name);
            sum.put("loserId", loser.id);
            sum.put("loserName", loser.name);
            sum.put("totalWords", room.fruitsPassCount);
            sum.put("wordChain", new JSONArray());
            JSONArray rankings = new JSONArray();
            for (Player p : sorted) {
                JSONObject r = new JSONObject();
                r.put("id", p.id);
                r.put("name", p.name);
                r.put("color", p.color);
                r.put("isBot", p.isBot);
                r.put("cardsLeft", MiniGames.hasFourOfAKind(p.fruitHand) ? 0 : p.fruitHand.size());
                r.put("roundsWon", p.roundsWon);
                r.put("totalLeftover", p.totalLeftover);
                r.put("wordsPlayed", p.wordsPlayed);
                r.put("penalties", p.penalties);
                rankings.put(r);
            }
            sum.put("rankings", rankings);
            room.roundSummary = sum;
        } catch (Exception ignored) {}
        setEvent(room, "round_won", "🎉 " + winner.name + " جمع 4 فواكه متشابهة وفاز!");
        broadcastState(room);
    }

    // =========================================================================
    // MATCHING CARDS (كوتشينة المطابقة)
    // =========================================================================
    private MiniGames.PlayingCard drawFromCardsDeck(Room room, Player player) {
        if (room.cardsReserve.isEmpty() && room.cardsDiscard.size() > 1) {
            MiniGames.PlayingCard top = room.cardsDiscard.remove(room.cardsDiscard.size() - 1);
            room.cardsReserve.addAll(room.cardsDiscard);
            room.cardsDiscard.clear();
            room.cardsDiscard.add(top);
            Collections.shuffle(room.cardsReserve, random);
        }
        if (room.cardsReserve.isEmpty()) return null;
        MiniGames.PlayingCard c = room.cardsReserve.remove(room.cardsReserve.size() - 1);
        player.cardHand.add(c);
        return c;
    }

    private void startCardsTurn(Room room) {
        clearTurnTimers(room);
        room.hasDrawnThisTurn = false;
        long ms = 10_000L;
        room.turnEndsAt = System.currentTimeMillis() + ms;
        final String rCode = room.code;

        room.turnTimerHandle = scheduler.schedule(() -> {
            synchronized (GameManager.this) {
                Room r = rooms.get(rCode);
                if (r == null || !"playing".equals(r.phase) || !"cards".equals(r.gameType)) return;
                r.turnTimerHandle = null;
                Player active = r.players.get(r.currentTurnIndex);
                drawFromCardsDeck(r, active);
                setEvent(r, "timeout", "انتهى وقت " + active.name + " — سحب ورقة تلقائياً وانتقل الدور");
                advanceCardsTurn(r, 1);
                startCardsTurn(r);
                broadcastState(r);
            }
        }, ms, TimeUnit.MILLISECONDS);

        Player active = room.players.get(room.currentTurnIndex);
        if (active.isBot) {
            String diff = room.settings.botDifficulty;
            long delay = "pro".equals(diff) ? 1350L : "easy".equals(diff) ? 2400L : 1900L;
            final String botId = active.id;
            room.botTimerHandle = scheduler.schedule(() -> {
                synchronized (GameManager.this) {
                    Room r = rooms.get(rCode);
                    if (r == null || !"playing".equals(r.phase) || !"cards".equals(r.gameType)) return;
                    r.botTimerHandle = null;
                    Player curr = r.players.get(r.currentTurnIndex);
                    if (!curr.id.equals(botId)) return;
                    MiniGames.PlayingCard playable = null;
                    for (MiniGames.PlayingCard c : curr.cardHand) {
                        if (MiniGames.canPlayCard(c, r.activeSuit, r.activeRank)) { playable = c; break; }
                    }
                    if (playable != null) {
                        String chosen = "8".equals(playable.rank)
                            ? MiniGames.chooseBestSuitForBot(curr.cardHand, playable.id) : null;
                        executeCardsPlay(r, curr, playable.id, chosen, null);
                    } else {
                        drawFromCardsDeck(r, curr);
                        setEvent(r, "turn_passed", curr.name + " سحب ورقة وانتقل الدور");
                        advanceCardsTurn(r, 1);
                        startCardsTurn(r);
                        broadcastState(r);
                    }
                }
            }, delay, TimeUnit.MILLISECONDS);
        } else {
            boolean hasPlayable = false;
            for (MiniGames.PlayingCard c : active.cardHand) {
                if (MiniGames.canPlayCard(c, room.activeSuit, room.activeRank)) { hasPlayable = true; break; }
            }
            if (!hasPlayable) {
                final String pId = active.id;
                room.botTimerHandle = scheduler.schedule(() -> {
                    synchronized (GameManager.this) {
                        Room r = rooms.get(rCode);
                        if (r == null || !"playing".equals(r.phase) || !"cards".equals(r.gameType)) return;
                        r.botTimerHandle = null;
                        Player curr = r.players.get(r.currentTurnIndex);
                        if (!curr.id.equals(pId)) return;
                        drawFromCardsDeck(r, curr);
                        setEvent(r, "turn_passed", "لا توجد ورقة مطابقة — " + curr.name + " سحب تلقائياً وانتقل الدور");
                        advanceCardsTurn(r, 1);
                        startCardsTurn(r);
                        broadcastState(r);
                    }
                }, 950, TimeUnit.MILLISECONDS);
            }
        }
    }

    private void advanceCardsTurn(Room room, int steps) {
        int n = room.players.size();
        room.currentTurnIndex = ((room.currentTurnIndex + room.cardsDirection * steps) % n + n) % n;
    }

    private void cardsPlay(ClientSession ws, String cardId, String chosenSuit) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !"cards".equals(room.gameType) || !"playing".equals(room.phase)) return;
        executeCardsPlay(room, actor, cardId, chosenSuit, ws);
    }

    private boolean executeCardsPlay(Room room, Player player, String cardId, String chosenSuit, ClientSession ws) {
        Player active = room.players.get(room.currentTurnIndex);
        if (!active.id.equals(player.id)) {
            if (ws != null) sendError(ws, "ليس دورك الآن!", "Not your turn");
            return false;
        }
        MiniGames.PlayingCard card = null;
        int idx = -1;
        for (int i = 0; i < player.cardHand.size(); i++) {
            if (player.cardHand.get(i).id.equals(cardId)) { card = player.cardHand.get(i); idx = i; break; }
        }
        if (card == null) return false;
        if (!MiniGames.canPlayCard(card, room.activeSuit, room.activeRank)) {
            if (ws != null) sendError(ws, "طابق الرسم أو الرقم مع الورقة في الساحة!", "Must match suit or rank");
            return false;
        }

        player.cardHand.remove(idx);
        room.cardsDiscard.add(card);
        room.topCard = card;
        room.activeRank = card.rank;

        String nextSuit = card.suit;
        if ("8".equals(card.rank) && chosenSuit != null && MiniGames.isValidSuit(chosenSuit)) {
            nextSuit = chosenSuit;
        }
        room.activeSuit = nextSuit;
        player.wordsPlayed += 1;

        if (player.cardHand.isEmpty()) {
            finishCardsRound(room, player);
            return true;
        }

        MiniGames.SuitDef suitMeta = MiniGames.getSuitMeta(nextSuit);
        boolean fx = room.settings.specialCards;
        int skipSteps = 1;
        String msg = player.name + " لعب " + card.rank + card.symbol;

        if (fx && "8".equals(card.rank)) {
            msg = player.name + " غيّر النوع إلى " + suitMeta.name + " " + suitMeta.symbol;
        } else if (fx && "4".equals(card.rank)) {
            msg = player.name + " لعب 4" + card.symbol + " — مرّر الدور للبعد التالي!";
            skipSteps = 2;
        } else if (fx && "2".equals(card.rank)) {
            int n = room.players.size();
            int nextIdx = ((room.currentTurnIndex + room.cardsDirection) % n + n) % n;
            Player victim = room.players.get(nextIdx);
            drawFromCardsDeck(room, victim);
            drawFromCardsDeck(room, victim);
            victim.penalties += 2;
            msg = player.name + " لعب 2" + card.symbol + " — " + victim.name + " سحب ورقتين!";
            skipSteps = 2;
        }

        setEvent(room, "word_locked", msg);
        advanceCardsTurn(room, skipSteps);
        startCardsTurn(room);
        broadcastState(room);
        return true;
    }

    private void cardsDraw(ClientSession ws) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !"cards".equals(room.gameType) || !"playing".equals(room.phase)) return;
        if (!room.players.get(room.currentTurnIndex).id.equals(actor.id)) return;

        drawFromCardsDeck(room, actor);
        // Drawing always passes turn to the next player
        setEvent(room, "turn_passed", actor.name + " سحب ورقة وانتقل الدور");
        advanceCardsTurn(room, 1);
        startCardsTurn(room);
        broadcastState(room);
    }

    private void finishCardsRound(Room room, Player winner) {
        clearAllTimers(room);
        room.phase = "round_over";
        String winTeam = winner.team;
        List<String> mateNames = new ArrayList<>();
        for (Player p : room.players) {
            if (winTeam != null && winTeam.equals(p.team)) {
                p.roundsWon += 1;
                mateNames.add(p.name);
            }
        }
        if (winTeam == null) {
            winner.roundsWon += 1;
            mateNames.add(winner.name);
        }
        String teamLabel = "A".equals(winTeam) ? "الفريق أ" : "B".equals(winTeam) ? "الفريق ب" : "";
        String teamNames = String.join(" و ", mateNames);

        List<Player> sorted = new ArrayList<>(room.players);
        for (Player p : sorted) p.totalLeftover += p.cardHand.size();
        sorted.sort(Comparator.comparingInt((Player p) -> p.cardHand.size())
            .thenComparing((a, b) -> Integer.compare(b.roundsWon, a.roundsWon)));
        Player loser = sorted.get(sorted.size() - 1);
        try {
            JSONObject sum = new JSONObject();
            sum.put("gameType", "cards");
            sum.put("roundNumber", room.roundNumber);
            sum.put("winnerId", winner.id);
            sum.put("winnerName", !teamLabel.isEmpty() ? (teamLabel + " (" + teamNames + ")") : winner.name);
            sum.put("winningTeam", winTeam != null ? winTeam : JSONObject.NULL);
            sum.put("loserId", loser.id);
            sum.put("loserName", loser.name);
            sum.put("totalWords", room.cardsDiscard.size());
            sum.put("wordChain", new JSONArray());
            JSONArray rankings = new JSONArray();
            for (Player p : sorted) {
                JSONObject r = new JSONObject();
                r.put("id", p.id);
                r.put("name", p.name);
                r.put("color", p.color);
                r.put("isBot", p.isBot);
                r.put("team", p.team != null ? p.team : JSONObject.NULL);
                r.put("cardsLeft", p.cardHand.size());
                r.put("roundsWon", p.roundsWon);
                r.put("totalLeftover", p.totalLeftover);
                r.put("wordsPlayed", p.wordsPlayed);
                r.put("penalties", p.penalties);
                rankings.put(r);
            }
            sum.put("rankings", rankings);
            room.roundSummary = sum;
        } catch (Exception ignored) {}
        setEvent(room, "round_won", !teamLabel.isEmpty() ? ("🏆 فاز " + teamLabel + "! (" + teamNames + ")") : ("🏆 " + winner.name + " خلّص كل أوراق الكوتشينة وفاز!"));
        broadcastState(room);
    }

    private void relayNeonMessage(ClientSession ws, JSONObject msg) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !"neon".equals(room.gameType)) return;
        String type = msg.optString("type", "");
        if ("neon_state".equals(type) && actor.id.equals(room.hostId)) {
            String raw = msg.toString();
            for (Player p : room.players) {
                if (!p.isBot && !p.id.equals(actor.id) && p.ws != null && p.ws.isOpen()) {
                    p.ws.sendText(raw);
                }
            }
        } else if ("neon_input".equals(type) || "neon_perk".equals(type)) {
            Player host = findPlayer(room, room.hostId);
            if (host != null && host.ws != null && host.ws.isOpen() && !host.id.equals(actor.id)) {
                try { msg.put("playerId", actor.id); } catch (Exception ignored) {}
                host.ws.sendText(msg.toString());
            }
        }
    }

    private void returnToLobby(ClientSession ws) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !actor.id.equals(room.hostId)) return;
        clearAllTimers(room);
        room.phase = "lobby";
        room.stagedPlay = null;
        room.lastMove = null;
        room.challenge = null;
        room.roundSummary = null;
        setEvent(room, "back_to_lobby", "العودة لإعدادات الغرفة");
        broadcastState(room);
    }

    private void stageCard(ClientSession ws, JSONObject msg) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null) return;
        executeStageCard(room, actor, msg.optString("cardId", ""), msg.optInt("slot", -1),
            msg.isNull("jokerLetter") ? null : msg.optString("jokerLetter", null), ws);
    }

    private boolean executeStageCard(Room room, Player player, String cardId, int slot, String jokerLetter, ClientSession ws) {
        if (!"playing".equals(room.phase) || room.challenge != null) return false;
        Player active = room.players.get(room.currentTurnIndex);
        if (!active.id.equals(player.id)) {
            if (ws != null) sendError(ws, "ليس دورك الآن!", "Not your turn");
            return false;
        }
        if (slot < 0 || slot > 2) {
            if (ws != null) sendError(ws, "اختر خانة حرف صالحة (1، 2، أو 3)", "Invalid slot");
            return false;
        }

        ArabicDictionary.Card card = null;
        for (ArabicDictionary.Card c : player.hand) {
            if (c.id.equals(cardId)) { card = c; break; }
        }
        if (card == null) {
            if (ws != null) sendError(ws, "الورقة غير موجودة في يدك", "Card not in hand");
            return false;
        }

        String chosenLetter;
        if (card.isJoker) {
            String normJ = ArabicDictionary.normalizeArabic(jokerLetter);
            if (normJ.length() != 1 || !ArabicDictionary.isArabicLetter(normJ)) {
                if (ws != null) sendError(ws, "اختر حرفاً عربياً للجوكر ★", "Pick a valid Arabic letter for Joker");
                return false;
            }
            chosenLetter = normJ;
        } else {
            chosenLetter = card.letter;
        }

        char[] chars = room.currentWord.toCharArray();
        if (chars.length != 3) return false;
        if (chars[slot] == chosenLetter.charAt(0)) {
            if (ws != null) sendCardReturned(ws, card.id, slot, null, "نفس الحرف! عاد الحرف لأوراقك", "Same letter — card returned");
            return false;
        }

        char[] nextChars = chars.clone();
        nextChars[slot] = chosenLetter.charAt(0);
        String nextWord = new String(nextChars);

        if (room.usedWordsSet.contains(nextWord)) {
            if (ws != null) sendCardReturned(ws, card.id, slot, nextWord, "كلمة \"" + nextWord + "\" مكررة — عاد الحرف لأوراقك", "\"" + nextWord + "\" already used — card returned");
            return false;
        }

        boolean inDict = dictionary.isValidWord(nextWord, room.customWordsSet);
        if ("strict".equals(room.settings.validationMode) && !inDict) {
            if (ws != null) sendCardReturned(ws, card.id, slot, nextWord, "كلمة \"" + nextWord + "\" غير مقبولة — عاد الحرف لأوراقك", "\"" + nextWord + "\" not accepted — card returned");
            return false;
        }

        StagedPlay sp = new StagedPlay();
        sp.playerId = player.id;
        sp.playerName = player.name;
        sp.cardId = card.id;
        sp.slot = slot;
        sp.letter = chosenLetter;
        sp.isJoker = card.isJoker;
        sp.prevWord = room.currentWord;
        sp.nextWord = nextWord;
        sp.inDictionary = inDict;
        room.stagedPlay = sp;

        if ("auto".equals(room.settings.timerMode)) {
            return commitStagedPlay(room, player, ws);
        }

        setEvent(room, "card_staged", player.name + " وضع \"" + nextWord + "\" — اضغط المؤقت لتمرير الدور!");
        broadcastState(room);
        return true;
    }

    private void unstageCard(ClientSession ws) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !"playing".equals(room.phase) || room.challenge != null) return;
        if (room.stagedPlay == null || !room.stagedPlay.playerId.equals(actor.id)) return;
        room.stagedPlay = null;
        setEvent(room, "card_unstaged", actor.name + " تراجع عن الورقة");
        broadcastState(room);
    }

    private void pressBuzzer(ClientSession ws) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null) return;
        commitStagedPlay(room, actor, ws);
    }

    private boolean commitStagedPlay(Room room, Player player, ClientSession ws) {
        if (!"playing".equals(room.phase) || room.challenge != null) return false;
        Player active = room.players.get(room.currentTurnIndex);
        if (!active.id.equals(player.id)) return false;
        if (room.stagedPlay == null || !room.stagedPlay.playerId.equals(player.id)) {
            if (ws != null) sendError(ws, "ضع ورقة على أحد الحروف أولاً ثم اضغط المؤقت!", "Place a card first");
            return false;
        }

        StagedPlay st = room.stagedPlay;
        ArabicDictionary.Card playedCard = null;
        for (int i = 0; i < player.hand.size(); i++) {
            if (player.hand.get(i).id.equals(st.cardId)) {
                playedCard = player.hand.remove(i);
                break;
            }
        }
        if (playedCard == null) { room.stagedPlay = null; return false; }

        room.discardPile.add(playedCard);
        room.currentWord = st.nextWord;
        room.usedWords.add(st.nextWord);
        room.usedWordsSet.add(st.nextWord);
        player.wordsPlayed += 1;

        LastMove lm = new LastMove();
        lm.id = "m_" + System.currentTimeMillis() + "_" + randomHex(2);
        lm.playerId = player.id;
        lm.playerName = player.name;
        lm.card = playedCard;
        lm.prevWord = st.prevWord;
        lm.word = st.nextWord;
        lm.slot = st.slot;
        lm.letter = st.letter;
        lm.isJoker = st.isJoker;
        lm.inDictionary = st.inDictionary;
        room.lastMove = lm;

        HistoryEntry he = new HistoryEntry();
        he.word = st.nextWord;
        he.playerId = player.id;
        he.playerName = player.name;
        he.slot = st.slot;
        he.letter = st.letter;
        he.isJoker = st.isJoker;
        he.inDictionary = st.inDictionary;
        he.timestamp = System.currentTimeMillis();
        room.history.add(he);

        room.stagedPlay = null;

        if (player.hand.isEmpty()) {
            finishRound(room, player);
            return true;
        }

        String note = st.inDictionary ? "" : " (غير مسجلة بالقاموس — يمكن الاعتراض!)";
        setEvent(room, "word_locked", player.name + " لعب: " + st.nextWord + note);
        room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.size();
        startTurnTimer(room, null);
        broadcastState(room);

        if (!st.inDictionary && !player.isBot) {
            List<Player> otherBots = new ArrayList<>();
            for (Player p : room.players) if (p.isBot && !p.id.equals(player.id)) otherBots.add(p);
            if (!otherBots.isEmpty() && random.nextDouble() < 0.8) {
                Player challenger = otherBots.get(random.nextInt(otherBots.size()));
                String moveId = lm.id;
                String rCode = room.code;
                scheduler.schedule(() -> {
                    synchronized (GameManager.this) {
                        Room r = rooms.get(rCode);
                        if (r != null && "playing".equals(r.phase) && r.challenge == null
                            && r.lastMove != null && r.lastMove.id.equals(moveId) && !r.lastMove.challenged) {
                            initiateChallenge(r, challenger, null);
                        }
                    }
                }, 1200, TimeUnit.MILLISECONDS);
            }
        }
        return true;
    }

    private void passTurn(ClientSession ws) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || !"playing".equals(room.phase) || room.challenge != null) return;
        if (!room.players.get(room.currentTurnIndex).id.equals(actor.id)) return;
        applyTimeoutOrPass(room, actor, "pass");
    }

    private void startChallenge(ClientSession ws) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null) return;
        initiateChallenge(room, actor, ws);
    }

    private void initiateChallenge(Room room, Player challenger, ClientSession ws) {
        if (!"playing".equals(room.phase) || room.challenge != null) return;
        if (room.lastMove == null) {
            if (ws != null) sendError(ws, "لا توجد كلمة سابقة للاعتراض عليها", "No word to challenge");
            return;
        }
        if (room.lastMove.challenged) {
            if (ws != null) sendError(ws, "تم التحكيم في هذه الكلمة مسبقاً", "Already challenged");
            return;
        }
        if (room.lastMove.playerId.equals(challenger.id)) {
            if (ws != null) sendError(ws, "لا يمكنك الاعتراض على كلمتك!", "Cannot challenge your own word");
            return;
        }

        long remaining = Math.max(2000L, (room.turnEndsAt != null ? room.turnEndsAt : System.currentTimeMillis()) - System.currentTimeMillis());
        clearTurnTimers(room);
        room.pausedRemainingMs = remaining;
        room.lastMove.challenged = true;

        Challenge ch = new Challenge();
        ch.mode = "meaning";
        ch.challengerId = challenger.id;
        ch.challengerName = challenger.name;
        ch.accusedId = room.lastMove.playerId;
        ch.accusedName = room.lastMove.playerName;
        ch.word = room.lastMove.word;
        ch.prevWord = room.lastMove.prevWord;
        ch.inDictionary = room.lastMove.inDictionary;
        ch.meaning = dictionary.getMeaning(room.lastMove.word);
        ch.voters.add(challenger.id);
        ch.endsAt = System.currentTimeMillis() + 45_000L;
        room.challenge = ch;

        setEvent(room, "challenge_started", "وقف الوقت! " + challenger.name + " يسأل " + ch.accusedName + " عن معنى \"" + ch.word + "\"!");
        broadcastState(room);

        final String rCode = room.code;
        final String challengerId = challenger.id;
        if (challenger.isBot) {
            scheduler.schedule(() -> {
                synchronized (GameManager.this) {
                    Room r = rooms.get(rCode);
                    if (r != null && r.challenge != null && challengerId.equals(r.challenge.challengerId)) {
                        resolveMeaningVerdict(r, r.challenge.inDictionary ? "correct" : "wrong");
                    }
                }
            }, 1800, TimeUnit.MILLISECONDS);
        }

        room.challengeTimerHandle = scheduler.schedule(() -> {
            synchronized (GameManager.this) {
                Room r = rooms.get(rCode);
                if (r != null && r.challenge != null) {
                    r.challengeTimerHandle = null;
                    resolveMeaningVerdict(r, "correct");
                }
            }
        }, 45, TimeUnit.SECONDS);
    }

    private void judgeChallenge(ClientSession ws, String verdict) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || room.challenge == null) return;
        if (!actor.id.equals(room.challenge.challengerId)) {
            sendError(ws, "المعترض فقط يحدد الحكم!", "Only the challenger can judge");
            return;
        }
        if (!"correct".equals(verdict) && !"wrong".equals(verdict)) return;
        resolveMeaningVerdict(room, verdict);
    }

    private void resolveMeaningVerdict(Room room, String verdict) {
        if (room.challenge == null || room.lastMove == null) return;
        if (room.challengeTimerHandle != null) {
            room.challengeTimerHandle.cancel(false);
            room.challengeTimerHandle = null;
        }

        LastMove move = room.lastMove;
        Challenge ch = room.challenge;
        Player accused = findPlayer(room, move.playerId);
        Player challenger = findPlayer(room, ch.challengerId);
        int accusedIdx = accused != null ? room.players.indexOf(accused) : -1;
        room.challenge = null;

        if ("wrong".equals(verdict)) {
            room.currentWord = move.prevWord;
            room.usedWordsSet.remove(move.word);
            int uIdx = room.usedWords.lastIndexOf(move.word);
            if (uIdx != -1) room.usedWords.remove(uIdx);
            if (room.history.size() > 1 && room.history.get(room.history.size() - 1).word.equals(move.word)) {
                room.history.remove(room.history.size() - 1);
            }
            room.stagedPlay = null;
            if (accused != null) {
                room.discardPile.remove(move.card);
                accused.hand.add(move.card);
                accused.wordsPlayed = Math.max(0, accused.wordsPlayed - 1);
                drawCard(room, accused);
                accused.penalties += 1;
            }
            if (accusedIdx != -1) {
                room.currentTurnIndex = (accusedIdx + 1) % room.players.size();
            }
            room.lastMove = null;
            setEvent(room, "challenge_rejected",
                "اعتراض مقبول! " + (accused != null ? accused.name : "اللاعب")
                    + " لم يعرف معنى \"" + move.word + "\" — ورقة عقوبة وخسارة الدور!");
        } else {
            room.customWordsSet.add(move.word);
            boolean newlyAdded = dictionary.addApprovedWord(move.word);
            if (challenger != null) {
                drawCard(room, challenger);
                challenger.penalties += 1;
            }
            String savedNote = newlyAdded ? " (أُضيفت للقاموس دائماً!)" : "";
            setEvent(room, "challenge_accepted",
                "اعتراض مرفوض! إجابة صحيحة لـ \"" + move.word + "\"" + savedNote + " — "
                    + (challenger != null ? challenger.name : "المعترض") + " يسحب ورقة عقوبة!");
        }

        long resumeMs = Math.max(5000L, room.pausedRemainingMs != null ? room.pausedRemainingMs : room.settings.turnSeconds * 1000L);
        room.pausedRemainingMs = null;
        startTurnTimer(room, resumeMs);
        broadcastState(room);
    }

    private void voteChallenge(ClientSession ws, String vote) {
        Room room = getRoom(ws);
        Player actor = getPlayer(ws, room);
        if (room == null || actor == null || room.challenge == null) return;
        if (!"accept".equals(vote) && !"reject".equals(vote)) return;
        recordVote(room, actor.id, vote);
    }

    private void recordVote(Room room, String playerId, String vote) {
        if (room.challenge == null || !room.challenge.voters.contains(playerId)) return;
        room.challenge.votes.put(playerId, vote);
        boolean allVoted = true;
        for (String vid : room.challenge.voters) {
            if (!room.challenge.votes.containsKey(vid)) { allVoted = false; break; }
        }
        if (allVoted) {
            if (room.challengeTimerHandle != null) {
                room.challengeTimerHandle.cancel(false);
                room.challengeTimerHandle = null;
            }
            finalizeChallengeVotes(room);
        } else {
            broadcastState(room);
        }
    }

    private void finalizeChallengeVotes(Room room) {
        Challenge ch = room.challenge;
        if (ch == null) return;
        int accept = 0, reject = 0;
        for (String v : ch.votes.values()) {
            if ("accept".equals(v)) accept++;
            else if ("reject".equals(v)) reject++;
        }
        boolean accepted = accept >= reject;
        String challengerId = ch.challengerId;
        room.challenge = null;
        resolveChallengeOutcome(room, accepted, challengerId);
    }

    private void resolveChallengeOutcome(Room room, boolean accepted, String challengerId) {
        LastMove move = room.lastMove;
        Player accused = findPlayer(room, move.playerId);
        Player challenger = findPlayer(room, challengerId);

        if (accepted) {
            room.customWordsSet.add(move.word);
            if (room.settings.falseChallengePenalty && challenger != null) {
                drawCard(room, challenger);
                challenger.penalties += 1;
                setEvent(room, "challenge_accepted", "تم قبول \"" + move.word + "\"! " + challenger.name + " يسحب ورقة عقوبة");
            } else {
                setEvent(room, "challenge_accepted", "التصويت حسمها: كلمة \"" + move.word + "\" مقبولة ✓ — يكمل اللعب!");
            }
        } else {
            room.currentWord = move.prevWord;
            room.usedWordsSet.remove(move.word);
            int uIdx = room.usedWords.lastIndexOf(move.word);
            if (uIdx != -1) room.usedWords.remove(uIdx);
            if (room.history.size() > 1 && room.history.get(room.history.size() - 1).word.equals(move.word)) {
                room.history.remove(room.history.size() - 1);
            }
            room.stagedPlay = null;
            if (accused != null) {
                room.discardPile.remove(move.card);
                accused.hand.add(move.card);
                accused.wordsPlayed = Math.max(0, accused.wordsPlayed - 1);
                drawCard(room, accused);
                accused.penalties += 1;
            }
            room.lastMove = null;
            setEvent(room, "challenge_rejected", "مرفوضة ✗! عادت الكلمة إلى \"" + move.prevWord + "\" و" + (accused != null ? accused.name : "اللاعب") + " سحب ورقة عقوبة!");
        }

        long resumeMs = Math.max(5000L, room.pausedRemainingMs != null ? room.pausedRemainingMs : room.settings.turnSeconds * 1000L);
        room.pausedRemainingMs = null;
        startTurnTimer(room, resumeMs);
        broadcastState(room);
    }

    private void startTurnTimer(Room room, Long durationMs) {
        clearTurnTimers(room);
        long ms = durationMs != null ? durationMs : room.settings.turnSeconds * 1000L;
        room.turnEndsAt = System.currentTimeMillis() + ms;
        final String rCode = room.code;

        room.turnTimerHandle = scheduler.schedule(() -> {
            synchronized (GameManager.this) {
                Room r = rooms.get(rCode);
                if (r == null || !"playing".equals(r.phase) || r.challenge != null) return;
                r.turnTimerHandle = null;
                Player curr = r.players.get(r.currentTurnIndex);
                applyTimeoutOrPass(r, curr, "timeout");
            }
        }, ms, TimeUnit.MILLISECONDS);

        Player active = room.players.get(room.currentTurnIndex);
        if (active.isBot) scheduleBotTurn(room, active, ms);
    }

    private void scheduleBotTurn(Room room, Player bot, long remainingMs) {
        String diff = room.settings.botDifficulty;
        long minThink = "easy".equals(diff) ? 3200 : "pro".equals(diff) ? 1000 : 1800;
        int span = "easy".equals(diff) ? 3400 : "pro".equals(diff) ? 1200 : 2300;
        long buzzerDelay = "easy".equals(diff) ? 800 : "pro".equals(diff) ? 360 : 550;
        double missChance = "easy".equals(diff) ? 0.18 : "pro".equals(diff) ? 0.0 : 0.04;

        long thinkMs = Math.max(650L, Math.min(remainingMs - 1300L, minThink + random.nextInt(span)));
        final String rCode = room.code;
        final String botId = bot.id;

        room.botTimerHandle = scheduler.schedule(() -> {
            synchronized (GameManager.this) {
                Room r = rooms.get(rCode);
                if (r == null || !"playing".equals(r.phase) || r.challenge != null) return;
                r.botTimerHandle = null;
                Player active = r.players.get(r.currentTurnIndex);
                if (!active.id.equals(botId)) return;

                List<ArabicDictionary.BotMove> moves = dictionary.findValidMoves(r.currentWord, active.hand, r.usedWordsSet, r.customWordsSet);
                if (moves.isEmpty() || (missChance > 0 && random.nextDouble() < missChance)) {
                    applyTimeoutOrPass(r, active, "pass");
                    return;
                }

                List<ArabicDictionary.BotMove> normals = new ArrayList<>();
                List<ArabicDictionary.BotMove> commonNormals = new ArrayList<>();
                List<ArabicDictionary.BotMove> commonAll = new ArrayList<>();
                for (ArabicDictionary.BotMove m : moves) {
                    if (m.isCommon) commonAll.add(m);
                    if (!m.isJoker) {
                        normals.add(m);
                        if (m.isCommon) commonNormals.add(m);
                    }
                }
                List<ArabicDictionary.BotMove> pool;
                if (!commonNormals.isEmpty() && active.hand.size() > 1) {
                    pool = commonNormals;
                } else if (!normals.isEmpty() && active.hand.size() > 2) {
                    pool = normals;
                } else if (!commonAll.isEmpty()) {
                    pool = commonAll;
                } else {
                    pool = moves;
                }
                ArabicDictionary.BotMove chosen = pool.get(random.nextInt(pool.size()));

                boolean staged = executeStageCard(r, active, chosen.cardId, chosen.slot, chosen.jokerLetter, null);
                if (staged && "buzzer".equals(r.settings.timerMode) && "playing".equals(r.phase)) {
                    r.botTimerHandle = scheduler.schedule(() -> {
                        synchronized (GameManager.this) {
                            Room r2 = rooms.get(rCode);
                            if (r2 != null && "playing".equals(r2.phase) && r2.challenge == null) {
                                r2.botTimerHandle = null;
                                commitStagedPlay(r2, active, null);
                            }
                        }
                    }, buzzerDelay, TimeUnit.MILLISECONDS);
                }
            }
        }, thinkMs, TimeUnit.MILLISECONDS);
    }

    private void applyTimeoutOrPass(Room room, Player player, String reason) {
        clearTurnTimers(room);
        boolean hadStaged = room.stagedPlay != null && room.stagedPlay.playerId.equals(player.id);
        room.stagedPlay = null;
        drawCard(room, player);
        player.penalties += 1;

        if ("timeout".equals(reason)) {
            String extra = hadStaged ? " (نسي يضغط المؤقت!)" : "";
            setEvent(room, "timeout", "طوط! انتهى وقت " + player.name + extra + " — سحب ورقة عقوبة من المستودع");
        } else {
            setEvent(room, "turn_passed", player.name + " تجاوز دوره وسحب ورقة من المستودع");
        }

        room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.size();
        startTurnTimer(room, null);
        broadcastState(room);
    }

    private void drawCard(Room room, Player player) {
        if (room.reservePile.isEmpty()) {
            if (!room.discardPile.isEmpty()) {
                room.reservePile.addAll(room.discardPile);
                room.discardPile.clear();
                Collections.shuffle(room.reservePile, random);
            } else {
                room.reservePile = dictionary.createDeck(2, 1);
            }
        }
        if (!room.reservePile.isEmpty()) {
            player.hand.add(room.reservePile.remove(room.reservePile.size() - 1));
        }
    }

    private void finishRound(Room room, Player winner) {
        clearAllTimers(room);
        room.phase = "round_over";
        winner.roundsWon += 1;

        List<Player> sorted = new ArrayList<>(room.players);
        for (Player p : sorted) p.totalLeftover += p.hand.size();
        sorted.sort(Comparator.comparingInt((Player p) -> p.hand.size()).thenComparing((a, b) -> Integer.compare(b.roundsWon, a.roundsWon)));

        Player loser = sorted.get(sorted.size() - 1);
        try {
            JSONObject sum = new JSONObject();
            sum.put("roundNumber", room.roundNumber);
            sum.put("winnerId", winner.id);
            sum.put("winnerName", winner.name);
            sum.put("loserId", loser.id);
            sum.put("loserName", loser.name);
            sum.put("totalWords", room.usedWords.size());
            JSONArray chain = new JSONArray();
            for (String w : room.usedWords) chain.put(w);
            sum.put("wordChain", chain);
            JSONArray rankings = new JSONArray();
            for (Player p : sorted) {
                JSONObject r = new JSONObject();
                r.put("id", p.id);
                r.put("name", p.name);
                r.put("color", p.color);
                r.put("isBot", p.isBot);
                r.put("cardsLeft", p.hand.size());
                r.put("roundsWon", p.roundsWon);
                r.put("totalLeftover", p.totalLeftover);
                r.put("wordsPlayed", p.wordsPlayed);
                r.put("penalties", p.penalties);
                rankings.put(r);
            }
            sum.put("rankings", rankings);
            room.roundSummary = sum;
        } catch (Exception ignored) {}

        setEvent(room, "round_won", "🏆 " + winner.name + " خلّص أوراقه وفاز بالجولة " + room.roundNumber + "!");
        broadcastState(room);
    }

    public synchronized void handleDisconnect(ClientSession ws) {
        ClientRef ref = clientToRoom.remove(ws);
        if (ref == null) return;
        Room room = rooms.get(ref.roomCode);
        if (room == null) return;
        Player player = findPlayer(room, ref.playerId);
        if (player == null) return;

        if ("lobby".equals(room.phase)) {
            room.players.remove(player);
            Player human = firstHuman(room);
            if (human == null) { destroyRoom(room); return; }
            if (room.hostId.equals(player.id)) room.hostId = human.id;
            setEvent(room, "player_left", "غادر " + player.name + " الغرفة");
            broadcastState(room);
        } else {
            player.connected = false;
            player.ws = null;
            boolean anyConnected = false;
            for (Player p : room.players) if (!p.isBot && p.connected) { anyConnected = true; break; }
            if (!anyConnected) {
                final String rCode = room.code;
                scheduler.schedule(() -> {
                    synchronized (GameManager.this) {
                        Room r = rooms.get(rCode);
                        if (r == null) return;
                        for (Player p : r.players) if (!p.isBot && p.connected) return;
                        destroyRoom(r);
                    }
                }, 180, TimeUnit.SECONDS);
            }
            broadcastState(room);
        }
    }

    private void leaveRoom(ClientSession ws) {
        ClientRef ref = clientToRoom.remove(ws);
        if (ref == null) return;
        Room room = rooms.get(ref.roomCode);
        if (room == null) return;
        Player player = findPlayer(room, ref.playerId);
        if (player == null) return;

        room.players.remove(player);
        Player human = firstHuman(room);
        if (human == null) { destroyRoom(room); return; }
        if (room.hostId.equals(player.id)) room.hostId = human.id;
        if (!"lobby".equals(room.phase) && room.players.size() < MIN_PLAYERS) {
            clearAllTimers(room);
            room.phase = "lobby";
            room.stagedPlay = null;
            room.challenge = null;
        } else if ("playing".equals(room.phase)) {
            room.currentTurnIndex = room.currentTurnIndex % room.players.size();
        }
        setEvent(room, "player_left", "غادر " + player.name);
        broadcastState(room);
    }

    private void destroyRoom(Room room) {
        clearAllTimers(room);
        rooms.remove(room.code);
    }

    private void clearTurnTimers(Room room) {
        if (room.turnTimerHandle != null) { room.turnTimerHandle.cancel(false); room.turnTimerHandle = null; }
        if (room.botTimerHandle != null) { room.botTimerHandle.cancel(false); room.botTimerHandle = null; }
    }

    private void clearAllTimers(Room room) {
        clearTurnTimers(room);
        if (room.countdownHandle != null) { room.countdownHandle.cancel(false); room.countdownHandle = null; }
        if (room.challengeTimerHandle != null) { room.challengeTimerHandle.cancel(false); room.challengeTimerHandle = null; }
        if (room.fruitsBotTimer != null) { room.fruitsBotTimer.cancel(false); room.fruitsBotTimer = null; }
    }

    private Room getRoom(ClientSession ws) {
        ClientRef ref = clientToRoom.get(ws);
        return ref != null ? rooms.get(ref.roomCode) : null;
    }

    private Player getPlayer(ClientSession ws, Room room) {
        if (room == null) return null;
        ClientRef ref = clientToRoom.get(ws);
        return ref != null ? findPlayer(room, ref.playerId) : null;
    }

    private Player findPlayer(Room room, String id) {
        for (Player p : room.players) if (p.id.equals(id)) return p;
        return null;
    }

    private Player firstHuman(Room room) {
        for (Player p : room.players) if (!p.isBot) return p;
        return null;
    }

    private void setEvent(Room room, String kind, String text) {
        RoomEvent e = new RoomEvent();
        e.id = System.currentTimeMillis() + "_" + randomHex(2);
        e.kind = kind;
        e.text = text;
        e.at = System.currentTimeMillis();
        room.lastEvent = e;
    }

    private void broadcastState(Room room) {
        for (Player p : room.players) {
            if (!p.isBot && p.ws != null && p.ws.isOpen()) {
                p.ws.sendText(buildStateJson(room, p).toString());
            }
        }
    }

    private JSONObject buildStateJson(Room room, Player viewer) {
        JSONObject root = new JSONObject();
        try {
            root.put("type", "state");
            root.put("serverNow", System.currentTimeMillis());

            JSONObject r = new JSONObject();
            r.put("code", room.code);
            r.put("gameType", room.gameType);
            r.put("hostId", room.hostId);
            r.put("phase", room.phase);
            r.put("roundNumber", room.roundNumber);
            r.put("settings", room.settings.toJson());
            r.put("currentWord", room.currentWord);
            r.put("reserveCount", "cards".equals(room.gameType) ? room.cardsReserve.size() : room.reservePile.size());
            r.put("usedWordsCount", room.usedWords.size());

            if ("fruits".equals(room.gameType)) {
                JSONObject fs = new JSONObject();
                fs.put("passCount", room.fruitsPassCount);
                fs.put("reserveCount", room.fruitsReserve.size());
                fs.put("lastPassBy", room.fruitsLastPassBy != null ? room.fruitsLastPassBy : JSONObject.NULL);
                JSONArray af = new JSONArray();
                int fc = room.fruitsTypeCount > 0 ? room.fruitsTypeCount : Math.min(MiniGames.FRUITS.length, Math.max(4, room.players.size() + 2));
                for (int i = 0; i < fc; i++) {
                    MiniGames.FruitDef fd = MiniGames.FRUITS[i];
                    JSONObject fo = new JSONObject();
                    fo.put("id", fd.id);
                    fo.put("name", fd.name);
                    fo.put("emoji", fd.emoji);
                    fo.put("color", fd.color);
                    fo.put("bg", fd.bg);
                    af.put(fo);
                }
                fs.put("activeFruits", af);
                r.put("fruitsState", fs);
            } else {
                r.put("fruitsState", JSONObject.NULL);
            }

            if ("cards".equals(room.gameType)) {
                JSONObject cs = new JSONObject();
                cs.put("topCard", room.topCard != null ? room.topCard.toJson() : JSONObject.NULL);
                cs.put("activeSuit", room.activeSuit != null ? room.activeSuit : JSONObject.NULL);
                cs.put("activeRank", room.activeRank != null ? room.activeRank : JSONObject.NULL);
                cs.put("direction", room.cardsDirection);
                cs.put("hasDrawnThisTurn", room.hasDrawnThisTurn);
                cs.put("specialEffects", room.settings.specialCards);
                r.put("cardsState", cs);
            } else {
                r.put("cardsState", JSONObject.NULL);
            }

            JSONArray hist = new JSONArray();
            int start = Math.max(0, room.history.size() - 14);
            for (int i = start; i < room.history.size(); i++) {
                HistoryEntry h = room.history.get(i);
                JSONObject ho = new JSONObject();
                ho.put("word", h.word);
                ho.put("playerId", h.playerId != null ? h.playerId : JSONObject.NULL);
                ho.put("playerName", h.playerName);
                ho.put("slot", h.slot != null ? h.slot : JSONObject.NULL);
                ho.put("letter", h.letter != null ? h.letter : JSONObject.NULL);
                ho.put("isJoker", h.isJoker);
                ho.put("inDictionary", h.inDictionary);
                ho.put("timestamp", h.timestamp);
                hist.put(ho);
            }
            r.put("recentHistory", hist);

            Player active = !room.players.isEmpty() ? room.players.get(room.currentTurnIndex % room.players.size()) : null;
            r.put("currentTurnPlayerId", active != null ? active.id : JSONObject.NULL);
            r.put("turnEndsAt", room.turnEndsAt != null ? room.turnEndsAt : JSONObject.NULL);
            r.put("countdownEndsAt", room.countdownEndsAt != null ? room.countdownEndsAt : JSONObject.NULL);

            if (room.stagedPlay != null) {
                JSONObject sp = new JSONObject();
                sp.put("playerId", room.stagedPlay.playerId);
                sp.put("playerName", room.stagedPlay.playerName);
                sp.put("cardId", room.stagedPlay.cardId);
                sp.put("slot", room.stagedPlay.slot);
                sp.put("letter", room.stagedPlay.letter);
                sp.put("isJoker", room.stagedPlay.isJoker);
                sp.put("prevWord", room.stagedPlay.prevWord);
                sp.put("nextWord", room.stagedPlay.nextWord);
                sp.put("inDictionary", room.stagedPlay.inDictionary);
                r.put("stagedPlay", sp);
            } else {
                r.put("stagedPlay", JSONObject.NULL);
            }

            if (room.lastMove != null) {
                JSONObject lm = new JSONObject();
                lm.put("id", room.lastMove.id);
                lm.put("playerId", room.lastMove.playerId);
                lm.put("playerName", room.lastMove.playerName);
                lm.put("prevWord", room.lastMove.prevWord);
                lm.put("word", room.lastMove.word);
                lm.put("inDictionary", room.lastMove.inDictionary);
                lm.put("challenged", room.lastMove.challenged);
                r.put("lastMove", lm);
            } else {
                r.put("lastMove", JSONObject.NULL);
            }

            if (room.challenge != null) {
                JSONObject ch = new JSONObject();
                ch.put("mode", room.challenge.mode != null ? room.challenge.mode : "meaning");
                ch.put("challengerId", room.challenge.challengerId);
                ch.put("challengerName", room.challenge.challengerName);
                ch.put("accusedId", room.challenge.accusedId);
                ch.put("accusedName", room.challenge.accusedName);
                ch.put("word", room.challenge.word);
                ch.put("prevWord", room.challenge.prevWord);
                ch.put("inDictionary", room.challenge.inDictionary);
                // Strictly private: only the player who pressed "اعتراض" sees the meaning!
                if (viewer.id.equals(room.challenge.challengerId) && room.challenge.meaning != null) {
                    ch.put("meaning", room.challenge.meaning);
                } else {
                    ch.put("meaning", JSONObject.NULL);
                }
                JSONArray voters = new JSONArray();
                for (String v : room.challenge.voters) voters.put(v);
                ch.put("voters", voters);
                JSONObject votes = new JSONObject();
                for (Map.Entry<String, String> en : room.challenge.votes.entrySet()) {
                    votes.put(en.getKey(), en.getValue());
                }
                ch.put("votes", votes);
                ch.put("endsAt", room.challenge.endsAt);
                r.put("challenge", ch);
            } else {
                r.put("challenge", JSONObject.NULL);
            }

            r.put("roundSummary", room.roundSummary != null ? room.roundSummary : JSONObject.NULL);

            if (room.lastEvent != null) {
                JSONObject ev = new JSONObject();
                ev.put("id", room.lastEvent.id);
                ev.put("kind", room.lastEvent.kind);
                ev.put("text", room.lastEvent.text);
                ev.put("at", room.lastEvent.at);
                r.put("lastEvent", ev);
            } else {
                r.put("lastEvent", JSONObject.NULL);
            }

            JSONArray playersArr = new JSONArray();
            for (Player p : room.players) {
                JSONObject po = new JSONObject();
                po.put("id", p.id);
                po.put("name", p.name);
                po.put("color", p.color);
                po.put("isBot", p.isBot);
                po.put("connected", p.connected);
                po.put("isHost", p.id.equals(room.hostId));
                int cc = "fruits".equals(room.gameType) ? p.fruitHand.size()
                    : "cards".equals(room.gameType) ? p.cardHand.size()
                    : p.hand.size();
                po.put("cardCount", cc);
                po.put("team", p.team != null ? p.team : JSONObject.NULL);
                po.put("roundsWon", p.roundsWon);
                po.put("totalLeftover", p.totalLeftover);
                po.put("wordsPlayed", p.wordsPlayed);
                po.put("penalties", p.penalties);
                playersArr.put(po);
            }
            r.put("players", playersArr);
            root.put("room", r);

            JSONArray handArr = new JSONArray();
            if ("fruits".equals(room.gameType)) {
                for (MiniGames.FruitCard fc : viewer.fruitHand) {
                    handArr.put(fc.toJson());
                }
            } else if ("cards".equals(room.gameType)) {
                for (MiniGames.PlayingCard pc : viewer.cardHand) {
                    handArr.put(pc.toJson());
                }
            } else {
                for (ArabicDictionary.Card c : viewer.hand) {
                    JSONObject co = new JSONObject();
                    co.put("id", c.id);
                    co.put("letter", c.letter);
                    co.put("isJoker", c.isJoker);
                    handArr.put(co);
                }
            }
            root.put("myHand", handArr);

            JSONObject me = new JSONObject();
            me.put("id", viewer.id);
            me.put("name", viewer.name);
            me.put("isHost", viewer.id.equals(room.hostId));
            root.put("me", me);
        } catch (Exception ignored) {}
        return root;
    }

    private void sendSession(ClientSession ws, String code, String playerId, String token) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", "session");
            o.put("roomCode", code);
            o.put("playerId", playerId);
            o.put("token", token);
            ws.sendText(o.toString());
        } catch (Exception ignored) {}
    }

    private void sendError(ClientSession ws, String ar, String en) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", "error");
            o.put("message", ar);
            o.put("messageEn", en);
            ws.sendText(o.toString());
        } catch (Exception ignored) {}
    }

    private void sendCardReturned(ClientSession ws, String cardId, int slot, String rejectedWord, String ar, String en) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", "error");
            o.put("code", "CARD_RETURNED");
            o.put("cardId", cardId);
            o.put("slot", slot);
            if (rejectedWord != null) o.put("rejectedWord", rejectedWord);
            o.put("message", ar);
            o.put("messageEn", en);
            ws.sendText(o.toString());
        } catch (Exception ignored) {}
    }

    private String sanitizeName(String raw) {
        String s = raw == null ? "" : raw.trim();
        if (s.length() > 18) s = s.substring(0, 18);
        return s.isEmpty() ? ("لاعب " + (10 + random.nextInt(89))) : s;
    }

    private String generateRoomCode() {
        String code;
        do {
            StringBuilder sb = new StringBuilder(4);
            for (int i = 0; i < 4; i++) sb.append(ROOM_CHARS.charAt(random.nextInt(ROOM_CHARS.length())));
            code = sb.toString();
        } while (rooms.containsKey(code));
        return code;
    }

    private String randomHex(int bytes) {
        byte[] b = new byte[bytes];
        random.nextBytes(b);
        StringBuilder sb = new StringBuilder(bytes * 2);
        for (byte x : b) sb.append(String.format("%02x", x & 0xff));
        return sb.toString();
    }
}
