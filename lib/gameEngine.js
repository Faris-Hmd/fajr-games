'use strict';

const crypto = require('crypto');
const {
  ARABIC_LETTERS,
  JOKER_SYMBOL,
  normalizeArabic,
  isValidWord,
  addApprovedWord,
  pickStarterWord,
  findValidMoves,
  createDeck,
  shuffle
} = require('./dictionary');
const { getWordMeaning } = require('./meanings');
const {
  initFruitsRound,
  hasFourOfAKind,
  chooseFruitsBotPass,
  initCardsRound,
  canPlayCard,
  drawFromCardsDeck,
  chooseCardsBotMove,
  getSuitMeta
} = require('./miniGames');

const GAME_TYPES = ['words', 'fruits', 'cards', 'neon'];

const BOT_NAMES = [
  'المحنّك', 'أبو الفصحى', 'الخبير', 'داهية الحروف',
  'سريع البديهة', 'القنّاص', 'المدرّع', 'الفارس'
];
const AVATAR_COLORS = [
  '#2563EB', '#DC2626', '#D97706', '#16A34A',
  '#9333EA', '#0891B2', '#DB2777', '#65A30D'
];

const MAX_PLAYERS = 8;
const MIN_PLAYERS = 2;
const CHALLENGE_VOTE_SECONDS = 15;

function getMaxPlayersForGame(gameType) {
  if (gameType === 'cards' || gameType === 'fruits') return 4;
  if (gameType === 'neon') return 8;
  return 6;
}

function generateRoomCode(existingRooms) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (existingRooms.has(code));
  return code;
}

class GameManager {
  constructor() {
    this.rooms = new Map();
    this.clientToRoom = new Map(); // ws -> { roomCode, playerId }
  }

  getPublicRooms() {
    const list = [];
    for (const room of this.rooms.values()) {
      if (room.isSolo) continue;
      list.push({
        code: room.code,
        gameType: room.gameType || 'words',
        hostName: room.players.find(p => p.id === room.hostId)?.name || 'مضيف',
        playerCount: room.players.length,
        maxPlayers: getMaxPlayersForGame(room.gameType || 'words'),
        phase: room.phase,
        settings: room.settings
      });
    }
    return list;
  }

  createRoom(ws, playerName, customSettings = {}, options = {}) {
    const name = this._sanitizeName(playerName);
    const code = generateRoomCode(this.rooms);
    const playerId = 'p_' + crypto.randomBytes(4).toString('hex');
    const token = crypto.randomBytes(8).toString('hex');

    const requestedGame = options.gameType || customSettings.gameType;
    const gameType = GAME_TYPES.includes(requestedGame) ? requestedGame : 'words';

    const settings = {
      gameType,
      cardsPerPlayer: [5, 7, 10, 12].includes(customSettings.cardsPerPlayer) ? customSettings.cardsPerPlayer : (gameType === 'cards' ? 7 : 10),
      turnSeconds: [10, 15, 20, 30].includes(customSettings.turnSeconds) ? customSettings.turnSeconds : 10,
      timerMode: customSettings.timerMode === 'buzzer' ? 'buzzer' : 'auto',
      validationMode: customSettings.validationMode === 'strict' ? 'strict' : 'classic',
      falseChallengePenalty: Boolean(customSettings.falseChallengePenalty),
      jokerCount: [4, 6, 8].includes(customSettings.jokerCount) ? customSettings.jokerCount : 6,
      specialCards: customSettings.specialCards !== false,
      botDifficulty: ['easy', 'normal', 'pro'].includes(customSettings.botDifficulty) ? customSettings.botDifficulty : 'normal',
      neonMode: customSettings.neonMode === 'ctf' ? 'ctf' : 'ffa',
      neonArena: ['random', '0', '1', '2', '3', '4'].includes(String(customSettings.neonArena)) ? String(customSettings.neonArena) : 'random'
    };

    const host = {
      id: playerId,
      token,
      name,
      isBot: false,
      connected: true,
      ws,
      color: AVATAR_COLORS[0],
      team: 'A',
      hand: [],
      roundsWon: 0,
      totalLeftover: 0,
      wordsPlayed: 0,
      penalties: 0
    };

    const room = {
      code,
      gameType,
      hostId: playerId,
      isSolo: Boolean(options.isSolo),
      phase: 'lobby', // lobby | countdown | playing | round_over
      settings,
      players: [host],
      roundNumber: 0,
      currentWord: '',
      usedWords: [],
      usedWordsSet: new Set(),
      customWordsSet: new Set(),
      starterHistory: new Set(),
      reservePile: [],
      discardPile: [],
      currentTurnIndex: 0,
      turnEndsAt: null,
      turnTimerHandle: null,
      countdownHandle: null,
      botTimerHandle: null,
      stagedPlay: null,
      lastMove: null,
      challenge: null,
      challengeTimerHandle: null,
      pausedRemainingMs: null,
      fruitsState: null,
      fruitsBotTimer: null,
      cardsState: null,
      history: [],
      lastEvent: null,
      roundSummary: null,
      createdAt: Date.now()
    };

    // Auto-fill remaining seats with bots in the lobby for 4-player games (cards & fruits)
    if (!options.isSolo && (gameType === 'cards' || gameType === 'fruits')) {
      const usedNames = new Set(room.players.map(p => p.name));
      while (room.players.length < 4) {
        const botName = BOT_NAMES.find(n => !usedNames.has(n)) || `بوت ${room.players.length}`;
        usedNames.add(botName);
        room.players.push({
          id: 'bot_' + crypto.randomBytes(3).toString('hex'),
          token: null,
          name: botName,
          isBot: true,
          connected: true,
          ws: null,
          color: AVATAR_COLORS[room.players.length % AVATAR_COLORS.length],
          team: room.players.length % 2 === 0 ? 'A' : 'B',
          hand: [],
          roundsWon: 0,
          totalLeftover: 0,
          wordsPlayed: 0,
          penalties: 0
        });
      }
      room.players[0].team = 'A';
    }

    this.rooms.set(code, room);
    this._attachClient(ws, code, playerId);

    this._send(ws, {
      type: 'session',
      roomCode: code,
      playerId,
      token
    });
    if (!options.silent) {
      this._broadcastState(room);
    }
    return room;
  }

  startSoloGame(ws, playerName, { botCount = 1, botDifficulty = 'normal', gameType = 'words', settings = {} } = {}) {
    const gType = GAME_TYPES.includes(gameType) ? gameType : (GAME_TYPES.includes(settings.gameType) ? settings.gameType : 'words');
    const maxP = getMaxPlayersForGame(gType);
    let count;
    if (gType === 'cards' || gType === 'fruits') {
      count = 3;
    } else if (gType === 'neon') {
      const reqBots = Number(botCount);
      count = [1, 3, 5, 7].includes(reqBots) ? reqBots : Math.max(1, Math.min(7, reqBots || 3));
    } else {
      count = Math.max(1, Math.min(maxP - 1, Number(botCount) || 1));
    }
    const difficulty = ['easy', 'normal', 'pro'].includes(botDifficulty) ? botDifficulty : 'normal';
    const room = this.createRoom(
      ws,
      playerName,
      { ...settings, gameType: gType, botDifficulty: difficulty },
      { isSolo: true, silent: true, gameType: gType }
    );

    const usedNames = new Set(room.players.map(p => p.name));
    for (let i = 0; i < count; i++) {
      const botName = BOT_NAMES.find(n => !usedNames.has(n)) || `بوت ${i + 1}`;
      usedNames.add(botName);
      room.players.push({
        id: 'bot_' + crypto.randomBytes(3).toString('hex'),
        token: null,
        name: botName,
        isBot: true,
        connected: true,
        ws: null,
        color: AVATAR_COLORS[room.players.length % AVATAR_COLORS.length],
        team: room.players.length % 2 === 0 ? 'A' : 'B',
        hand: [],
        roundsWon: 0,
        totalLeftover: 0,
        wordsPlayed: 0,
        penalties: 0
      });
    }

    this.startRound(ws);
    return room;
  }

  joinRoom(ws, roomCode, playerName, reconnectToken = null) {
    const code = String(roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this._sendError(ws, 'الغرفة غير موجودة — تأكد من رمز الغرفة', 'Room not found');
      return null;
    }

    // Check reconnect via token
    if (reconnectToken) {
      const existing = room.players.find(p => !p.isBot && p.token === reconnectToken);
      if (existing) {
        if (existing.ws && existing.ws !== ws) {
          this.clientToRoom.delete(existing.ws);
        }
        existing.ws = ws;
        existing.connected = true;
        this._attachClient(ws, code, existing.id);
        this._send(ws, {
          type: 'session',
          roomCode: code,
          playerId: existing.id,
          token: existing.token
        });
        this._broadcastState(room);
        return room;
      }
    }

    if (room.phase !== 'lobby') {
      this._sendError(ws, 'الجولة قيد اللعب حالياً — انتظر عودتهم للغرفة', 'Game already in progress');
      return null;
    }
    const maxCap = getMaxPlayersForGame(room.gameType);
    if ((room.gameType === 'cards' || room.gameType === 'fruits') && room.players.length >= 4) {
      const botIdx = room.players.map(p => p.isBot).lastIndexOf(true);
      if (botIdx !== -1) {
        room.players.splice(botIdx, 1);
      }
    } else if (room.gameType === 'neon' && room.players.length >= maxCap) {
      const botIdx = room.players.map(p => p.isBot).lastIndexOf(true);
      if (botIdx !== -1) {
        room.players.splice(botIdx, 1);
      }
    }
    if (room.players.length >= maxCap) {
      this._sendError(ws, `الغرفة ممتلئة (الحد الأقصى ${maxCap} لاعبين)`, 'Room is full');
      return null;
    }

    const name = this._sanitizeName(playerName);
    const playerId = 'p_' + crypto.randomBytes(4).toString('hex');
    const token = crypto.randomBytes(8).toString('hex');
    const color = AVATAR_COLORS[room.players.length % AVATAR_COLORS.length];
    const countA = room.players.filter(p => p.team === 'A').length;
    const countB = room.players.filter(p => p.team === 'B').length;

    const player = {
      id: playerId,
      token,
      name,
      isBot: false,
      connected: true,
      ws,
      color,
      team: countA <= countB ? 'A' : 'B',
      hand: [],
      roundsWon: 0,
      totalLeftover: 0,
      wordsPlayed: 0,
      penalties: 0
    };

    room.players.push(player);
    this._attachClient(ws, code, playerId);

    this._send(ws, {
      type: 'session',
      roomCode: code,
      playerId,
      token
    });
    this._setEvent(room, 'player_joined', `${player.name} انضم للطاولة!`);
    this._broadcastState(room);
    return room;
  }

  addBot(ws) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.id !== room.hostId) {
      this._sendError(ws, 'المضيف فقط يمكنه إضافة بوت', 'Host only');
      return;
    }
    if (room.phase !== 'lobby') return;
    const maxCap = getMaxPlayersForGame(room.gameType);
    if (room.players.length >= maxCap) {
      this._sendError(ws, 'الطاولة ممتلئة', 'Table is full');
      return;
    }

    const usedNames = new Set(room.players.map(p => p.name));
    const botName = BOT_NAMES.find(n => !usedNames.has(n)) || `بوت ${room.players.length}`;
    const botId = 'bot_' + crypto.randomBytes(3).toString('hex');
    const countA = room.players.filter(p => p.team === 'A').length;
    const countB = room.players.filter(p => p.team === 'B').length;

    room.players.push({
      id: botId,
      token: null,
      name: botName,
      isBot: true,
      connected: true,
      ws: null,
      color: AVATAR_COLORS[room.players.length % AVATAR_COLORS.length],
      team: countA <= countB ? 'A' : 'B',
      hand: [],
      roundsWon: 0,
      totalLeftover: 0,
      wordsPlayed: 0,
      penalties: 0
    });

    this._setEvent(room, 'bot_added', `تمت إضافة ${botName} (بوت)`);
    this._broadcastState(room);
  }

  removePlayer(ws, targetId) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.id !== room.hostId) return;
    if (targetId === room.hostId) return;
    if (room.phase !== 'lobby') return;

    const idx = room.players.findIndex(p => p.id === targetId);
    if (idx === -1) return;
    const removed = room.players.splice(idx, 1)[0];
    if (removed.ws) {
      this.clientToRoom.delete(removed.ws);
      this._send(removed.ws, { type: 'kicked', message: 'تم إخراجك من الغرفة' });
    }
    this._setEvent(room, 'player_left', `غادر ${removed.name}`);
    this._broadcastState(room);
  }

  renamePlayer(ws, newName) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    const cleaned = String(newName || '').trim().slice(0, 18);
    if (!cleaned) return;
    player.name = cleaned;
    this._broadcastState(room);
  }

  setPlayerTeam(ws, targetId, rawTeam) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.phase !== 'lobby') return;
    const team = rawTeam === 'A' ? 'A' : rawTeam === 'B' ? 'B' : null;
    if (!team) return;
    const target = room.players.find(p => p.id === (targetId || player.id));
    if (!target) return;
    // Host can rearrange anyone; other players can only toggle themselves
    if (player.id !== room.hostId && target.id !== player.id) {
      this._sendError(ws, 'المضيف فقط يمكنه تعديل فرق الآخرين', 'Host only');
      return;
    }
    // Materialize implicit alternating teams so other players keep their visible team
    room.players.forEach((p, i) => {
      if (p.team !== 'A' && p.team !== 'B') p.team = i % 2 === 0 ? 'A' : 'B';
    });
    const prevTeam = target.team;
    if (prevTeam === team) return;

    const teamCap = room.gameType === 'neon' ? 4 : 2;
    const onTarget = room.players.filter(p => p.id !== target.id && p.team === team);
    if (onTarget.length >= teamCap) {
      // Swap smoothly with another player on the target team (prefer bot if available)
      const swapCandidate = onTarget.find(p => p.isBot) || onTarget[0];
      if (swapCandidate) swapCandidate.team = prevTeam;
    }
    target.team = team;
    const label = room.gameType === 'neon'
      ? (team === 'A' ? 'الأزرق' : 'الأحمر')
      : (team === 'A' ? 'أ' : 'ب');
    this._setEvent(room, 'player_renamed', `${target.name} انتقل إلى الفريق ${label}`);
    this._broadcastState(room);
  }

  updateSettings(ws, patch) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.id !== room.hostId || room.phase !== 'lobby') return;

    if (GAME_TYPES.includes(patch.gameType)) {
      room.gameType = patch.gameType;
      room.settings.gameType = patch.gameType;
      if (patch.gameType === 'cards' && ![5, 7, 10].includes(room.settings.cardsPerPlayer)) {
        room.settings.cardsPerPlayer = 7;
      }
      if (patch.gameType === 'words' && ![7, 10, 12].includes(room.settings.cardsPerPlayer)) {
        room.settings.cardsPerPlayer = 10;
      }
    }
    if ([5, 7, 10, 12].includes(patch.cardsPerPlayer)) {
      room.settings.cardsPerPlayer = patch.cardsPerPlayer;
    }
    if ([10, 15, 20, 30].includes(patch.turnSeconds)) {
      room.settings.turnSeconds = patch.turnSeconds;
    }
    if (['buzzer', 'auto'].includes(patch.timerMode)) {
      room.settings.timerMode = patch.timerMode;
    }
    if (['classic', 'strict'].includes(patch.validationMode)) {
      room.settings.validationMode = patch.validationMode;
    }
    if (typeof patch.falseChallengePenalty === 'boolean') {
      room.settings.falseChallengePenalty = patch.falseChallengePenalty;
    }
    if (typeof patch.specialCards === 'boolean') {
      room.settings.specialCards = patch.specialCards;
    }
    if ([4, 6, 8].includes(patch.jokerCount)) {
      room.settings.jokerCount = patch.jokerCount;
    }
    if (['easy', 'normal', 'pro'].includes(patch.botDifficulty)) {
      room.settings.botDifficulty = patch.botDifficulty;
    }
    if (['ffa', 'ctf'].includes(patch.neonMode)) {
      room.settings.neonMode = patch.neonMode;
    }
    if (patch.neonArena !== undefined && ['random', '0', '1', '2', '3', '4'].includes(String(patch.neonArena))) {
      room.settings.neonArena = String(patch.neonArena);
    }

    this._broadcastState(room);
  }

  startRound(ws) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.id !== room.hostId) {
      this._sendError(ws, 'المضيف فقط يمكنه بدء الجولة', 'Host only');
      return;
    }
    if (room.players.length < MIN_PLAYERS) {
      this._sendError(ws, 'تحتاج لاعبين على الأقل للبدء (أو أضف بوت!)', 'Need at least 2 players');
      return;
    }
    if (room.phase !== 'lobby' && room.phase !== 'round_over') return;

    this._clearAllTimers(room);
    room.roundNumber += 1;
    room.stagedPlay = null;
    room.lastMove = null;
    room.challenge = null;
    room.pausedRemainingMs = null;
    room.roundSummary = null;
    room.fruitsState = null;
    room.cardsState = null;

    if (room.gameType === 'neon') {
      const isCtf = room.settings.neonMode === 'ctf';
      const usedNames = new Set(room.players.map(p => p.name));
      const spawnTankBot = (team) => {
        const botName = BOT_NAMES.find(n => !usedNames.has(n)) || `بوت ${room.players.length}`;
        usedNames.add(botName);
        room.players.push({
          id: 'bot_' + crypto.randomBytes(3).toString('hex'),
          token: null,
          name: botName,
          isBot: true,
          connected: true,
          ws: null,
          color: AVATAR_COLORS[room.players.length % AVATAR_COLORS.length],
          team,
          hand: [],
          roundsWon: 0,
          totalLeftover: 0,
          wordsPlayed: 0,
          penalties: 0
        });
      };

      if (isCtf) {
        // Ensure everyone has a team ('A' or 'B')
        for (const p of room.players) {
          if (p.team !== 'A' && p.team !== 'B') {
            const cA = room.players.filter(x => x.team === 'A').length;
            const cB = room.players.filter(x => x.team === 'B').length;
            p.team = cA <= cB ? 'A' : 'B';
          }
        }
        // Balance teams with bots up to even pairs (1v1, 2v2, 3v3, or 4v4)
        let cA = room.players.filter(x => x.team === 'A').length;
        let cB = room.players.filter(x => x.team === 'B').length;
        while (cA !== cB && room.players.length < 8) {
          if (cA < cB) { spawnTankBot('A'); cA++; }
          else { spawnTankBot('B'); cB++; }
        }
        // If someone stacked > 4 on one team, rebalance excess bots or last player
        while (cA > 4) {
          const mv = room.players.filter(x => x.team === 'A').pop();
          if (mv) { mv.team = 'B'; cA--; cB++; } else break;
        }
        while (cB > 4) {
          const mv = room.players.filter(x => x.team === 'B').pop();
          if (mv) { mv.team = 'A'; cB--; cA++; } else break;
        }
      } else {
        while (room.players.length < 2) {
          spawnTankBot(room.players.length % 2 === 0 ? 'A' : 'B');
        }
      }

      room.phase = 'playing';
      this._setEvent(
        room,
        'round_starting',
        isCtf ? 'الاستيلاء على العلم 3D — استعدوا للمعركة!' : 'معركة الدبابات 3D — ابدأ القتال!'
      );
      this._broadcastState(room);
      return;
    }

    if (room.gameType === 'fruits') {
      initFruitsRound(room);
      room.currentTurnIndex = (room.roundNumber - 1) % room.players.length;
      room.phase = 'countdown';
      room.countdownEndsAt = Date.now() + 1800;
      this._setEvent(room, 'round_starting', `الجولة ${room.roundNumber} — جمّع 4 فواكه متشابهة!`);
      this._broadcastState(room);
      room.countdownHandle = setTimeout(() => {
        room.countdownHandle = null;
        if (!this.rooms.has(room.code)) return;
        room.phase = 'playing';
        this._startFruitsTurn(room);
        this._broadcastState(room);
      }, 1800);
      return;
    }

    if (room.gameType === 'cards') {
      // Preserve chosen teams (default balancing for players without a team yet)
      for (const p of room.players) {
        if (p.team !== 'A' && p.team !== 'B') {
          const countA = room.players.filter(x => x.team === 'A').length;
          const countB = room.players.filter(x => x.team === 'B').length;
          p.team = countA <= countB ? 'A' : 'B';
        }
      }
      // Auto-fill up to 4 players with bots placed on whichever team has < 2 players
      const usedNames = new Set(room.players.map(p => p.name));
      while (room.players.length < 4) {
        const botName = BOT_NAMES.find(n => !usedNames.has(n)) || `بوت ${room.players.length}`;
        usedNames.add(botName);
        const countA = room.players.filter(x => x.team === 'A').length;
        const botTeam = countA < 2 ? 'A' : 'B';
        room.players.push({
          id: 'bot_' + crypto.randomBytes(3).toString('hex'),
          token: null,
          name: botName,
          isBot: true,
          connected: true,
          ws: null,
          color: AVATAR_COLORS[room.players.length % AVATAR_COLORS.length],
          team: botTeam,
          hand: [],
          roundsWon: 0,
          totalLeftover: 0,
          wordsPlayed: 0,
          penalties: 0
        });
      }
      // Interleave into alternating opposite seats: [A1, B1, A2, B2]
      const teamA = room.players.filter(p => p.team === 'A');
      const teamB = room.players.filter(p => p.team === 'B');
      while (teamA.length > 2) { const moved = teamA.pop(); moved.team = 'B'; teamB.push(moved); }
      while (teamB.length > 2) { const moved = teamB.pop(); moved.team = 'A'; teamA.push(moved); }
      const seated = [];
      for (let i = 0; i < 2; i++) {
        if (teamA[i]) seated.push(teamA[i]);
        if (teamB[i]) seated.push(teamB[i]);
      }
      if (seated.length === room.players.length) {
        room.players = seated;
      }
      initCardsRound(room);
      room.currentTurnIndex = (room.roundNumber - 1) % room.players.length;
      room.phase = 'countdown';
      room.countdownEndsAt = Date.now() + 1800;
      this._setEvent(room, 'round_starting', `الجولة ${room.roundNumber} — كوتشينة رباعية بالفرق (أ مقابل ب)!`);
      this._broadcastState(room);
      room.countdownHandle = setTimeout(() => {
        room.countdownHandle = null;
        if (!this.rooms.has(room.code)) return;
        room.phase = 'playing';
        this._startCardsTurn(room);
        this._broadcastState(room);
      }, 1800);
      return;
    }

    // Default: 'words' — تحدي المفردات
    const needed = room.players.length * room.settings.cardsPerPlayer + 45;
    const multiplier = needed > 125 ? 2 : 1;
    const deck = createDeck(room.settings.jokerCount, multiplier);

    for (const p of room.players) {
      p.hand = [];
      for (let i = 0; i < room.settings.cardsPerPlayer; i++) {
        p.hand.push(deck.pop());
      }
    }

    room.reservePile = deck;
    room.discardPile = [];

    const starter = pickStarterWord(room.starterHistory);
    room.starterHistory.add(starter);
    room.currentWord = starter;
    room.usedWords = [starter];
    room.usedWordsSet = new Set([starter]);
    room.history = [{
      word: starter,
      playerId: null,
      playerName: 'كلمة البداية',
      slot: null,
      letter: null,
      isJoker: false,
      inDictionary: true,
      timestamp: Date.now()
    }];

    room.currentTurnIndex = (room.roundNumber - 1) % room.players.length;
    room.phase = 'countdown';
    room.countdownEndsAt = Date.now() + 2400;

    this._setEvent(room, 'round_starting', `الجولة ${room.roundNumber} — استعدوا! كلمة البداية: ${starter}`);
    this._broadcastState(room);

    room.countdownHandle = setTimeout(() => {
      room.countdownHandle = null;
      if (!this.rooms.has(room.code)) return;
      room.phase = 'playing';
      this._startTurnTimer(room);
      this._broadcastState(room);
    }, 2400);
  }

  // --------------------------------------------------------------------------
  // FRUITS (4 فواكه) TURN-BASED 10s ACTIONS & BOT LOOP
  // --------------------------------------------------------------------------
  _startFruitsTurn(room) {
    this._clearTurnTimers(room);
    const ms = 10000;
    room.turnEndsAt = Date.now() + ms;

    room.turnTimerHandle = setTimeout(() => {
      room.turnTimerHandle = null;
      if (!this.rooms.has(room.code) || room.phase !== 'playing' || room.gameType !== 'fruits') return;
      const active = room.players[room.currentTurnIndex];
      if (!active) return;
      if (hasFourOfAKind(active.hand)) {
        this._finishFruitsRound(room, active);
        return;
      }
      if (active.hand.length >= 4) {
        const autoCard = active.hand[Math.floor(Math.random() * active.hand.length)];
        this._executeFruitsPass(room, active, autoCard.id, true);
      } else {
        this._setEvent(room, 'timeout', `انتهى وقت ${active.name} — انتقل الدور`);
        room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
        this._startFruitsTurn(room);
        this._broadcastState(room);
      }
    }, ms);

    const active = room.players[room.currentTurnIndex];
    if (active && active.isBot) {
      const diff = room.settings.botDifficulty;
      const delay = diff === 'pro' ? 1450 : diff === 'easy' ? 2600 : 2000;
      room.botTimerHandle = setTimeout(() => {
        room.botTimerHandle = null;
        if (!this.rooms.has(room.code) || room.phase !== 'playing' || room.gameType !== 'fruits') return;
        const curr = room.players[room.currentTurnIndex];
        if (!curr || curr.id !== active.id) return;
        if (hasFourOfAKind(curr.hand)) {
          this._finishFruitsRound(room, curr);
          return;
        }
        const toPass = chooseFruitsBotPass(curr.hand);
        if (toPass && curr.hand.length >= 4) {
          this._executeFruitsPass(room, curr, toPass.id, false);
        } else {
          room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
          this._startFruitsTurn(room);
          this._broadcastState(room);
        }
      }, delay);
    }
  }

  fruitsPass(ws, cardId) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.gameType !== 'fruits' || room.phase !== 'playing') return;
    const active = room.players[room.currentTurnIndex];
    if (!active || active.id !== player.id) {
      this._sendError(ws, 'ليس دورك الآن!', 'Not your turn');
      return;
    }
    this._executeFruitsPass(room, player, cardId, false);
  }

  _executeFruitsPass(room, player, cardId, isTimeout = false) {
    if (player.hand.length < 4) {
      room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
      this._startFruitsTurn(room);
      this._broadcastState(room);
      return;
    }
    const idx = player.hand.findIndex(c => c.id === cardId);
    if (idx === -1) return;
    const [card] = player.hand.splice(idx, 1);
    const pIdx = room.players.findIndex(p => p.id === player.id);
    const nextPlayer = room.players[(pIdx + 1) % room.players.length];
    if (!nextPlayer) return;

    const reserve = room.reservePile || [];
    let cardToGive = card;
    if (reserve.length > 0 && Math.random() < 0.5) {
      const rIdx = Math.floor(Math.random() * reserve.length);
      cardToGive = reserve[rIdx];
      reserve[rIdx] = card;
    }

    if (nextPlayer.hand.length < 5) {
      nextPlayer.hand.push(cardToGive);
    } else if (reserve.length > 0) {
      const rIdx = Math.floor(Math.random() * reserve.length);
      const drawn = reserve[rIdx];
      reserve[rIdx] = cardToGive;
      player.hand.push(drawn);
    } else {
      player.hand.push(cardToGive);
    }

    if (room.fruitsState) {
      room.fruitsState.passCount += 1;
      room.fruitsState.lastPassBy = player.id;
      room.fruitsState.reserveCount = reserve.length;
    }

    this._setEvent(
      room,
      isTimeout ? 'timeout' : 'word_locked',
      isTimeout ? `انتهى وقت ${player.name} — انتقل الدور تلقائياً` : `${player.name} مرّر بطاقة`
    );

    room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
    this._startFruitsTurn(room);
    this._broadcastState(room);
  }

  fruitsClaim(ws) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.gameType !== 'fruits' || room.phase !== 'playing') return;
    if (!hasFourOfAKind(player.hand)) {
      this._sendError(ws, 'تحتاج 4 بطاقات متشابهة من نفس الفاكهة!', 'Need 4 matching fruits');
      return;
    }
    this._finishFruitsRound(room, player);
  }

  _finishFruitsRound(room, winner) {
    this._clearAllTimers(room);
    room.phase = 'round_over';
    winner.roundsWon += 1;
    const rankings = room.players.map(p => ({
      id: p.id,
      name: p.name,
      color: p.color,
      isBot: p.isBot,
      cardsLeft: hasFourOfAKind(p.hand) ? 0 : p.hand.length,
      roundsWon: p.roundsWon,
      totalLeftover: p.totalLeftover,
      wordsPlayed: p.wordsPlayed,
      penalties: p.penalties
    })).sort((a, b) => a.cardsLeft - b.cardsLeft || b.roundsWon - a.roundsWon);
    const loser = rankings[rankings.length - 1];
    room.roundSummary = {
      gameType: 'fruits',
      roundNumber: room.roundNumber,
      winnerId: winner.id,
      winnerName: winner.name,
      loserId: loser.id,
      loserName: loser.name,
      totalWords: room.fruitsState?.passCount || 0,
      wordChain: [],
      rankings
    };
    this._setEvent(room, 'round_won', `🎉 ${winner.name} جمع 4 فواكه متشابهة وفاز!`);
    this._broadcastState(room);
  }

  // --------------------------------------------------------------------------
  // MATCHING CARDS (كوتشينة المطابقة) ACTIONS & TURN LOOP
  // --------------------------------------------------------------------------
  _startCardsTurn(room) {
    this._clearTurnTimers(room);
    if (!room.cardsState) return;
    room.cardsState.hasDrawnThisTurn = false;
    const ms = 10000;
    room.turnEndsAt = Date.now() + ms;

    const active = room.players[room.currentTurnIndex];

    room.turnTimerHandle = setTimeout(() => {
      room.turnTimerHandle = null;
      if (!this.rooms.has(room.code) || room.phase !== 'playing' || room.gameType !== 'cards') return;
      const curr = room.players[room.currentTurnIndex];
      if (!curr) return;
      drawFromCardsDeck(room, curr);
      this._setEvent(room, 'timeout', `انتهى وقت ${curr.name} — سحب ورقة تلقائياً وانتقل الدور`);
      this._advanceCardsTurn(room, 1);
      this._startCardsTurn(room);
      this._broadcastState(room);
    }, ms);

    if (active && active.isBot) {
      const diff = room.settings.botDifficulty;
      const delay = diff === 'pro' ? 1350 : diff === 'easy' ? 2400 : 1900;
      room.botTimerHandle = setTimeout(() => {
        room.botTimerHandle = null;
        if (!this.rooms.has(room.code) || room.phase !== 'playing' || room.gameType !== 'cards') return;
        const curr = room.players[room.currentTurnIndex];
        if (!curr || curr.id !== active.id) return;
        const move = chooseCardsBotMove(curr.hand, room.cardsState);
        if (move) {
          this._executeCardsPlay(room, curr, move.card.id, move.chosenSuit, null);
        } else {
          drawFromCardsDeck(room, curr);
          this._setEvent(room, 'turn_passed', `${curr.name} سحب ورقة وانتقل الدور`);
          this._advanceCardsTurn(room, 1);
          this._startCardsTurn(room);
          this._broadcastState(room);
        }
      }, delay);
    } else if (active) {
      // Human player: if no playable card exists, auto-draw & pass turn after a brief readable beat
      const hasPlayable = active.hand.some(c => canPlayCard(c, room.cardsState));
      if (!hasPlayable) {
        room.botTimerHandle = setTimeout(() => {
          room.botTimerHandle = null;
          if (!this.rooms.has(room.code) || room.phase !== 'playing' || room.gameType !== 'cards') return;
          const curr = room.players[room.currentTurnIndex];
          if (!curr || curr.id !== active.id) return;
          drawFromCardsDeck(room, curr);
          this._setEvent(room, 'turn_passed', `لا توجد ورقة مطابقة — ${curr.name} سحب تلقائياً وانتقل الدور`);
          this._advanceCardsTurn(room, 1);
          this._startCardsTurn(room);
          this._broadcastState(room);
        }, 950);
      }
    }
  }

  _advanceCardsTurn(room, steps = 1) {
    const n = room.players.length;
    const dir = room.cardsState?.direction || 1;
    room.currentTurnIndex = ((room.currentTurnIndex + dir * steps) % n + n) % n;
  }

  cardsPlay(ws, cardId, chosenSuit = null) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.gameType !== 'cards' || room.phase !== 'playing') return;
    this._executeCardsPlay(room, player, cardId, chosenSuit, ws);
  }

  _executeCardsPlay(room, player, cardId, chosenSuit, ws = null) {
    const active = room.players[room.currentTurnIndex];
    if (!active || active.id !== player.id) {
      if (ws) this._sendError(ws, 'ليس دورك الآن!', 'Not your turn');
      return false;
    }
    const idx = player.hand.findIndex(c => c.id === cardId);
    if (idx === -1) return false;
    const card = player.hand[idx];
    if (!canPlayCard(card, room.cardsState)) {
      if (ws) this._sendError(ws, 'طابق الرسم أو الرقم مع الورقة في الساحة!', 'Must match suit or rank');
      return false;
    }

    player.hand.splice(idx, 1);
    room.discardPile.push(card);
    room.cardsState.topCard = card;
    room.cardsState.activeRank = card.rank;

    let nextSuit = card.suit;
    if (card.rank === '8' && ['hearts', 'diamonds', 'spades', 'clubs'].includes(chosenSuit)) {
      nextSuit = chosenSuit;
    }
    room.cardsState.activeSuit = nextSuit;
    player.wordsPlayed += 1;

    if (player.hand.length === 0) {
      this._finishCardsRound(room, player);
      return true;
    }

    const suitMeta = getSuitMeta(nextSuit);
    const fx = room.cardsState.specialEffects;
    let skipSteps = 1;
    let msg = `${player.name} لعب ${card.rank}${card.symbol}`;

    if (fx && card.rank === '8') {
      msg = `${player.name} غيّر النوع إلى ${suitMeta.name} ${suitMeta.symbol}`;
    } else if (fx && card.rank === '4') {
      msg = `${player.name} لعب 4${card.symbol} — مرّر الدور للبعد التالي!`;
      skipSteps = 2;
    } else if (fx && card.rank === '2') {
      const nextIdx = ((room.currentTurnIndex + room.cardsState.direction) % room.players.length + room.players.length) % room.players.length;
      const victim = room.players[nextIdx];
      if (victim) {
        drawFromCardsDeck(room, victim);
        drawFromCardsDeck(room, victim);
        victim.penalties += 2;
        msg = `${player.name} لعب 2${card.symbol} — ${victim.name} سحب ورقتين!`;
      }
      skipSteps = 2;
    } else if (fx && card.rank === '3') {
      const nextIdx = ((room.currentTurnIndex + room.cardsState.direction) % room.players.length + room.players.length) % room.players.length;
      const victim = room.players[nextIdx];
      if (victim) {
        drawFromCardsDeck(room, victim);
        drawFromCardsDeck(room, victim);
        drawFromCardsDeck(room, victim);
        victim.penalties += 3;
        msg = `${player.name} لعب 3${card.symbol} — ${victim.name} سحب 3 أوراق!`;
      }
      skipSteps = 2;
    }

    this._setEvent(room, 'word_locked', msg);
    this._advanceCardsTurn(room, skipSteps);
    this._startCardsTurn(room);
    this._broadcastState(room);
    return true;
  }

  cardsDraw(ws) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.gameType !== 'cards' || room.phase !== 'playing') return;
    const active = room.players[room.currentTurnIndex];
    if (!active || active.id !== player.id) return;

    drawFromCardsDeck(room, player);
    // Drawing always passes the turn immediately to the next player
    this._setEvent(room, 'turn_passed', `${player.name} سحب ورقة وانتقل الدور`);
    this._advanceCardsTurn(room, 1);
    this._startCardsTurn(room);
    this._broadcastState(room);
  }

  _finishCardsRound(room, winner) {
    this._clearAllTimers(room);
    room.phase = 'round_over';
    const winTeam = winner.team || null;
    const teammates = winTeam ? room.players.filter(p => p.team === winTeam) : [winner];
    for (const tm of teammates) {
      tm.roundsWon += 1;
    }
    const rankings = room.players.map(p => {
      p.totalLeftover += p.hand.length;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
        team: p.team || null,
        cardsLeft: p.hand.length,
        roundsWon: p.roundsWon,
        totalLeftover: p.totalLeftover,
        wordsPlayed: p.wordsPlayed,
        penalties: p.penalties
      };
    }).sort((a, b) => a.cardsLeft - b.cardsLeft || b.roundsWon - a.roundsWon);
    const loser = rankings[rankings.length - 1];
    const teamLabel = winTeam === 'A' ? 'الفريق أ' : winTeam === 'B' ? 'الفريق ب' : '';
    const teamNames = teammates.map(t => t.name).join(' و ');
    room.roundSummary = {
      gameType: 'cards',
      roundNumber: room.roundNumber,
      winnerId: winner.id,
      winnerName: teamLabel ? `${teamLabel} (${teamNames})` : winner.name,
      winningTeam: winTeam,
      loserId: loser.id,
      loserName: loser.name,
      totalWords: room.discardPile.length,
      wordChain: [],
      rankings
    };
    this._setEvent(room, 'round_won', teamLabel ? `🏆 فاز ${teamLabel}! (${teamNames})` : `🏆 ${winner.name} خلّص كل أوراق الكوتشينة وفاز!`);
    this._broadcastState(room);
  }

  relayNeonMessage(ws, msg) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.gameType !== 'neon') return;
    if (msg.type === 'neon_state' && player.id === room.hostId) {
      for (const p of room.players) {
        if (!p.isBot && p.id !== player.id && p.ws) {
          this._send(p.ws, { type: 'neon_state', snapshot: msg.snapshot });
        }
      }
    } else if (msg.type === 'neon_input' || msg.type === 'neon_perk') {
      const host = room.players.find(p => p.id === room.hostId);
      if (host && host.ws && host.id !== player.id) {
        this._send(host.ws, { ...msg, playerId: player.id });
      }
    }
  }

  returnToLobby(ws) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.id !== room.hostId) return;

    this._clearAllTimers(room);
    room.phase = 'lobby';
    room.stagedPlay = null;
    room.lastMove = null;
    room.challenge = null;
    room.roundSummary = null;
    this._setEvent(room, 'back_to_lobby', 'العودة لإعدادات الغرفة');
    this._broadcastState(room);
  }

  stageCard(ws, payload) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    this._executeStageCard(room, player, payload, ws);
  }

  _executeStageCard(room, player, payload, ws = null) {
    if (room.phase !== 'playing' || room.challenge) return false;
    const active = room.players[room.currentTurnIndex];
    if (!active || active.id !== player.id) {
      if (ws) this._sendError(ws, 'ليس دورك الآن!', 'Not your turn');
      return false;
    }

    const { cardId, slot, jokerLetter } = payload || {};
    if (![0, 1, 2].includes(slot)) {
      if (ws) this._sendError(ws, 'اختر خانة حرف صالحة (1، 2، أو 3)', 'Invalid slot');
      return false;
    }

    const card = player.hand.find(c => c.id === cardId);
    if (!card) {
      if (ws) this._sendError(ws, 'الورقة غير موجودة في يدك', 'Card not in hand');
      return false;
    }

    let chosenLetter;
    if (card.isJoker) {
      const normJ = normalizeArabic(jokerLetter || '');
      if (normJ.length !== 1 || !ARABIC_LETTERS.includes(normJ)) {
        if (ws) this._sendError(ws, 'اختر حرفاً عربياً للجوكر ★', 'Pick a valid Arabic letter for Joker');
        return false;
      }
      chosenLetter = normJ;
    } else {
      chosenLetter = card.letter;
    }

    const chars = [...room.currentWord];
    if (chars[slot] === chosenLetter) {
      if (ws) this._send(ws, { type: 'error', code: 'CARD_RETURNED', cardId: card.id, slot, message: 'نفس الحرف! عاد الحرف لأوراقك', messageEn: 'Same letter — card returned' });
      return false;
    }

    const nextChars = [...chars];
    nextChars[slot] = chosenLetter;
    const nextWord = nextChars.join('');

    if (room.usedWordsSet.has(nextWord)) {
      if (ws) this._send(ws, { type: 'error', code: 'CARD_RETURNED', cardId: card.id, slot, rejectedWord: nextWord, message: `كلمة "${nextWord}" مكررة — عاد الحرف لأوراقك`, messageEn: `"${nextWord}" already used — card returned` });
      return false;
    }

    const inDict = isValidWord(nextWord, room.customWordsSet);

    if (room.settings.validationMode === 'strict' && !inDict) {
      if (ws) this._send(ws, { type: 'error', code: 'CARD_RETURNED', cardId: card.id, slot, rejectedWord: nextWord, message: `كلمة "${nextWord}" غير مقبولة — عاد الحرف لأوراقك`, messageEn: `"${nextWord}" not accepted — card returned` });
      return false;
    }

    room.stagedPlay = {
      playerId: player.id,
      playerName: player.name,
      cardId: card.id,
      slot,
      letter: chosenLetter,
      isJoker: card.isJoker,
      prevWord: room.currentWord,
      nextWord,
      inDictionary: inDict
    };

    if (room.settings.timerMode === 'auto') {
      return this._commitStagedPlay(room, player, ws);
    }

    // Classic Buzzer mode: card is placed on table, player must press the timer buzzer!
    this._setEvent(room, 'card_staged', `${player.name} وضع "${nextWord}" — اضغط المؤقت لتمرير الدور!`);
    this._broadcastState(room);
    return true;
  }

  unstageCard(ws) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.phase !== 'playing' || room.challenge) return;
    if (!room.stagedPlay || room.stagedPlay.playerId !== player.id) return;

    room.stagedPlay = null;
    this._setEvent(room, 'card_unstaged', `${player.name} تراجع عن الورقة`);
    this._broadcastState(room);
  }

  pressBuzzer(ws) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    this._commitStagedPlay(room, player, ws);
  }

  _commitStagedPlay(room, player, ws = null) {
    if (room.phase !== 'playing' || room.challenge) return false;
    const active = room.players[room.currentTurnIndex];
    if (!active || active.id !== player.id) return false;
    if (!room.stagedPlay || room.stagedPlay.playerId !== player.id) {
      if (ws) this._sendError(ws, 'ضع ورقة على أحد الحروف أولاً ثم اضغط المؤقت!', 'Place a card first before hitting buzzer');
      return false;
    }

    const staged = room.stagedPlay;
    const cardIdx = player.hand.findIndex(c => c.id === staged.cardId);
    if (cardIdx === -1) {
      room.stagedPlay = null;
      return false;
    }

    const [playedCard] = player.hand.splice(cardIdx, 1);
    room.discardPile.push(playedCard);
    room.currentWord = staged.nextWord;
    room.usedWords.push(staged.nextWord);
    room.usedWordsSet.add(staged.nextWord);
    player.wordsPlayed += 1;

    room.lastMove = {
      id: 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      playerId: player.id,
      playerName: player.name,
      card: playedCard,
      prevWord: staged.prevWord,
      word: staged.nextWord,
      slot: staged.slot,
      letter: staged.letter,
      isJoker: staged.isJoker,
      inDictionary: staged.inDictionary,
      challenged: false
    };

    room.history.push({
      word: staged.nextWord,
      playerId: player.id,
      playerName: player.name,
      slot: staged.slot,
      letter: staged.letter,
      isJoker: staged.isJoker,
      inDictionary: staged.inDictionary,
      timestamp: Date.now()
    });

    room.stagedPlay = null;

    // Did this player empty their hand?
    if (player.hand.length === 0) {
      // If word is unverified in classic mode and others exist, give them a quick win or immediate win if in dictionary
      this._finishRound(room, player);
      return true;
    }

    const statusNote = staged.inDictionary ? '' : ' (غير مسجلة بالقاموس — يمكن الاعتراض!)';
    this._setEvent(room, 'word_locked', `${player.name} لعب: ${staged.nextWord}${statusNote}`);

    // Advance turn clockwise
    room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
    this._startTurnTimer(room);
    this._broadcastState(room);

    // If an unknown word was played and there's a bot among other players, bot may challenge it!
    if (!staged.inDictionary && !player.isBot) {
      const otherBots = room.players.filter(p => p.isBot && p.id !== player.id);
      if (otherBots.length > 0 && Math.random() < 0.8) {
        const challengerBot = otherBots[Math.floor(Math.random() * otherBots.length)];
        const moveId = room.lastMove.id;
        setTimeout(() => {
          if (
            this.rooms.has(room.code) &&
            room.phase === 'playing' &&
            !room.challenge &&
            room.lastMove &&
            room.lastMove.id === moveId &&
            !room.lastMove.challenged
          ) {
            this._initiateChallenge(room, challengerBot);
          }
        }, 1200);
      }
    }

    return true;
  }

  passTurn(ws) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.phase !== 'playing' || room.challenge) return;
    const active = room.players[room.currentTurnIndex];
    if (!active || active.id !== player.id) return;

    this._applyTimeoutOrPass(room, player, 'pass');
  }

  startChallenge(ws) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    this._initiateChallenge(room, player, ws);
  }

  _initiateChallenge(room, challenger, ws = null) {
    if (room.phase !== 'playing' || room.challenge) return;
    if (!room.lastMove) {
      if (ws) this._sendError(ws, 'لا توجد كلمة سابقة للاعتراض عليها', 'No word to challenge');
      return;
    }
    if (room.lastMove.challenged) {
      if (ws) this._sendError(ws, 'تم التحكيم في هذه الكلمة مسبقاً', 'Already challenged');
      return;
    }
    if (room.lastMove.playerId === challenger.id) {
      if (ws) this._sendError(ws, 'لا يمكنك الاعتراض على كلمتك!', 'Cannot challenge your own word');
      return;
    }

    // Pause turn timer & clear bot timer
    const remainingMs = Math.max(2000, (room.turnEndsAt || Date.now()) - Date.now());
    this._clearTurnTimers(room);
    room.pausedRemainingMs = remainingMs;
    room.lastMove.challenged = true;

    const meaning = getWordMeaning(room.lastMove.word);
    const judgeSeconds = 45;

    room.challenge = {
      mode: 'meaning',
      challengerId: challenger.id,
      challengerName: challenger.name,
      accusedId: room.lastMove.playerId,
      accusedName: room.lastMove.playerName,
      word: room.lastMove.word,
      prevWord: room.lastMove.prevWord,
      inDictionary: room.lastMove.inDictionary,
      meaning,
      voters: [challenger.id],
      votes: {},
      endsAt: Date.now() + judgeSeconds * 1000
    };

    this._setEvent(room, 'challenge_started', `وقف الوقت! ${challenger.name} يسأل ${room.lastMove.playerName} عن معنى "${room.lastMove.word}"!`);
    this._broadcastState(room);

    // If a bot somehow challenged, auto-resolve quickly
    if (challenger.isBot) {
      setTimeout(() => {
        if (this.rooms.has(room.code) && room.challenge && room.challenge.challengerId === challenger.id) {
          this._resolveMeaningVerdict(room, room.challenge.inDictionary ? 'correct' : 'wrong');
        }
      }, 1800);
    }

    room.challengeTimerHandle = setTimeout(() => {
      room.challengeTimerHandle = null;
      if (this.rooms.has(room.code) && room.challenge) {
        // On timeout, assume accused answered correctly so the game resumes cleanly
        this._resolveMeaningVerdict(room, 'correct');
      }
    }, judgeSeconds * 1000);
  }

  judgeChallenge(ws, verdict) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (!room.challenge) return;
    if (room.challenge.challengerId !== player.id) {
      this._sendError(ws, 'المعترض فقط يحدد الحكم!', 'Only the challenger can judge');
      return;
    }
    if (verdict !== 'correct' && verdict !== 'wrong') return;
    this._resolveMeaningVerdict(room, verdict);
  }

  _resolveMeaningVerdict(room, verdict) {
    if (!room.challenge || !room.lastMove) return;
    if (room.challengeTimerHandle) {
      clearTimeout(room.challengeTimerHandle);
      room.challengeTimerHandle = null;
    }

    const move = room.lastMove;
    const ch = room.challenge;
    const accused = room.players.find(p => p.id === move.playerId);
    const challenger = room.players.find(p => p.id === ch.challengerId);
    const accusedIdx = room.players.findIndex(p => p.id === move.playerId);
    room.challenge = null;

    if (verdict === 'wrong') {
      // Challenge ACCEPTED: accused couldn't explain the word!
      // Revert word, return card, draw +1 penalty card, AND accused loses their turn!
      room.currentWord = move.prevWord;
      room.usedWordsSet.delete(move.word);
      const uIdx = room.usedWords.lastIndexOf(move.word);
      if (uIdx !== -1) room.usedWords.splice(uIdx, 1);
      if (room.history.length > 1 && room.history[room.history.length - 1].word === move.word) {
        room.history.pop();
      }
      room.stagedPlay = null;

      if (accused) {
        const dIdx = room.discardPile.findIndex(c => c.id === move.card.id);
        if (dIdx !== -1) room.discardPile.splice(dIdx, 1);
        accused.hand.push(move.card);
        accused.wordsPlayed = Math.max(0, accused.wordsPlayed - 1);
        this._drawCard(room, accused);
        accused.penalties += 1;
      }

      if (accusedIdx !== -1) {
        // Ensure turn skips the penalized accused player
        room.currentTurnIndex = (accusedIdx + 1) % room.players.length;
      }

      room.lastMove = null;
      this._setEvent(
        room,
        'challenge_rejected',
        `اعتراض مقبول! ${accused ? accused.name : 'اللاعب'} لم يعرف معنى "${move.word}" — ورقة عقوبة وخسارة الدور!`
      );
    } else {
      // Challenge REJECTED: accused answered correctly!
      // Permanently add the approved word to the dictionary!
      room.customWordsSet.add(move.word);
      const newlyAdded = addApprovedWord(move.word);
      if (challenger) {
        this._drawCard(room, challenger);
        challenger.penalties += 1;
      }
      const savedNote = newlyAdded ? ' (أُضيفت للقاموس دائماً!)' : '';
      this._setEvent(
        room,
        'challenge_accepted',
        `اعتراض مرفوض! إجابة صحيحة لـ "${move.word}"${savedNote} — ${challenger ? challenger.name : 'المعترض'} يسحب ورقة عقوبة!`
      );
    }

    const resumeMs = Math.max(5000, room.pausedRemainingMs || room.settings.turnSeconds * 1000);
    room.pausedRemainingMs = null;
    this._startTurnTimer(room, resumeMs);
    this._broadcastState(room);
  }

  voteChallenge(ws, vote) {
    const ctx = this._getContext(ws);
    if (!ctx) return;
    const { room, player } = ctx;
    if (!room.challenge) return;
    if (!['accept', 'reject'].includes(vote)) return;
    this._recordVote(room, player.id, vote);
  }

  _recordVote(room, playerId, vote) {
    if (!room.challenge) return;
    if (!room.challenge.voters.includes(playerId)) return;
    room.challenge.votes[playerId] = vote;

    const allVoted = room.challenge.voters.every(id => Boolean(room.challenge.votes[id]));
    if (allVoted) {
      if (room.challengeTimerHandle) {
        clearTimeout(room.challengeTimerHandle);
        room.challengeTimerHandle = null;
      }
      this._finalizeChallengeVotes(room);
    } else {
      this._broadcastState(room);
    }
  }

  _finalizeChallengeVotes(room) {
    const ch = room.challenge;
    if (!ch) return;

    let acceptCount = 0;
    let rejectCount = 0;
    for (const v of Object.values(ch.votes)) {
      if (v === 'accept') acceptCount++;
      else if (v === 'reject') rejectCount++;
    }

    const accepted = acceptCount >= rejectCount;
    const challengerId = ch.challengerId;
    room.challenge = null;

    this._resolveChallengeOutcome(room, accepted, challengerId);
  }

  _resolveChallengeOutcome(room, accepted, challengerId) {
    const move = room.lastMove;
    const accused = room.players.find(p => p.id === move.playerId);
    const challenger = room.players.find(p => p.id === challengerId);

    if (accepted) {
      room.customWordsSet.add(move.word);
      if (room.settings.falseChallengePenalty && challenger) {
        this._drawCard(room, challenger);
        challenger.penalties += 1;
        this._setEvent(room, 'challenge_accepted', `تم قبول "${move.word}"! ${challenger.name} يسحب ورقة عقوبة لاعتراض خاطئ`);
      } else {
        this._setEvent(room, 'challenge_accepted', `التصويت حسمها: كلمة "${move.word}" مقبولة ✓ — يكمل اللعب!`);
      }
    } else {
      room.currentWord = move.prevWord;
      room.usedWordsSet.delete(move.word);
      const uIdx = room.usedWords.lastIndexOf(move.word);
      if (uIdx !== -1) room.usedWords.splice(uIdx, 1);
      if (room.history.length > 1 && room.history[room.history.length - 1].word === move.word) {
        room.history.pop();
      }
      room.stagedPlay = null;

      if (accused) {
        const dIdx = room.discardPile.findIndex(c => c.id === move.card.id);
        if (dIdx !== -1) room.discardPile.splice(dIdx, 1);
        accused.hand.push(move.card);
        accused.wordsPlayed = Math.max(0, accused.wordsPlayed - 1);
        this._drawCard(room, accused);
        accused.penalties += 1;
      }

      room.lastMove = null;
      this._setEvent(
        room,
        'challenge_rejected',
        `مرفوضة ✗! عادت الكلمة إلى "${move.prevWord}" و${accused?.name || 'اللاعب'} استرجع ورقته وسحب ورقة عقوبة!`
      );
    }

    // Resume timer with saved remaining time (minimum 5s so active player isn't blindsided)
    const resumeMs = Math.max(5000, room.pausedRemainingMs || room.settings.turnSeconds * 1000);
    room.pausedRemainingMs = null;
    this._startTurnTimer(room, resumeMs);
    this._broadcastState(room);
  }

  _startTurnTimer(room, durationMs = null) {
    this._clearTurnTimers(room);
    const ms = durationMs ?? room.settings.turnSeconds * 1000;
    room.turnEndsAt = Date.now() + ms;

    const active = room.players[room.currentTurnIndex];

    room.turnTimerHandle = setTimeout(() => {
      room.turnTimerHandle = null;
      if (!this.rooms.has(room.code) || room.phase !== 'playing' || room.challenge) return;
      const current = room.players[room.currentTurnIndex];
      if (current) {
        this._applyTimeoutOrPass(room, current, 'timeout');
      }
    }, ms);

    if (active && active.isBot) {
      this._scheduleBotTurn(room, active, ms);
    }
  }

  _scheduleBotTurn(room, bot, remainingMs) {
    const diff = room.settings.botDifficulty || 'normal';
    const [minThink, randSpan, buzzerDelay, missChance] =
      diff === 'easy'
        ? [3200, 3400, 800, 0.18]
        : diff === 'pro'
          ? [1000, 1200, 360, 0]
          : [1800, 2300, 550, 0.04];

    const thinkMs = Math.min(remainingMs - 1300, minThink + Math.floor(Math.random() * randSpan));
    room.botTimerHandle = setTimeout(() => {
      room.botTimerHandle = null;
      if (!this.rooms.has(room.code) || room.phase !== 'playing' || room.challenge) return;
      const active = room.players[room.currentTurnIndex];
      if (!active || active.id !== bot.id) return;

      const moves = findValidMoves(room.currentWord, bot.hand, room.usedWordsSet, room.customWordsSet);
      if (moves.length === 0 || (missChance > 0 && Math.random() < missChance)) {
        // Bot passes after thinking
        this._applyTimeoutOrPass(room, bot, 'pass');
        return;
      }

      // Prefer common everyday words and save Star Joker unless near victory
      const commonMoves = moves.filter(m => m.isCommon);
      const basePool = commonMoves.length > 0 ? commonMoves : moves;
      const normalMoves = basePool.filter(m => !m.isJoker);
      const pool = (normalMoves.length > 0 && bot.hand.length > 2) ? normalMoves : basePool;
      const chosen = pool[Math.floor(Math.random() * pool.length)];

      const staged = this._executeStageCard(room, bot, {
        cardId: chosen.cardId,
        face: chosen.face,
        slot: chosen.slot,
        jokerLetter: chosen.jokerLetter
      });

      if (staged && room.settings.timerMode === 'buzzer' && room.phase === 'playing') {
        room.botTimerHandle = setTimeout(() => {
          room.botTimerHandle = null;
          if (!this.rooms.has(room.code) || room.phase !== 'playing' || room.challenge) return;
          this._commitStagedPlay(room, bot);
        }, buzzerDelay);
      }
    }, Math.max(650, thinkMs));
  }

  _applyTimeoutOrPass(room, player, reason) {
    this._clearTurnTimers(room);
    const hadStaged = Boolean(room.stagedPlay && room.stagedPlay.playerId === player.id);
    room.stagedPlay = null;

    this._drawCard(room, player);
    player.penalties += 1;

    if (reason === 'timeout') {
      const extra = hadStaged ? ' (نسي يضغط المؤقت!)' : '';
      this._setEvent(room, 'timeout', `طوط! انتهى وقت ${player.name}${extra} — سحب ورقة عقوبة من المستودع`);
    } else {
      this._setEvent(room, 'turn_passed', `${player.name} تجاوز دوره وسحب ورقة من المستودع`);
    }

    room.currentTurnIndex = (room.currentTurnIndex + 1) % room.players.length;
    this._startTurnTimer(room);
    this._broadcastState(room);
  }

  _drawCard(room, player) {
    if (room.reservePile.length === 0) {
      if (room.discardPile.length > 0) {
        room.reservePile = shuffle(room.discardPile.splice(0));
      } else {
        room.reservePile = createDeck(2, 1);
      }
    }
    const card = room.reservePile.pop();
    if (card) player.hand.push(card);
    return card;
  }

  _finishRound(room, winner) {
    this._clearAllTimers(room);
    room.phase = 'round_over';
    winner.roundsWon += 1;

    const rankings = room.players.map(p => {
      p.totalLeftover += p.hand.length;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
        cardsLeft: p.hand.length,
        roundsWon: p.roundsWon,
        totalLeftover: p.totalLeftover,
        wordsPlayed: p.wordsPlayed,
        penalties: p.penalties
      };
    }).sort((a, b) => a.cardsLeft - b.cardsLeft || b.roundsWon - a.roundsWon);

    const loser = rankings[rankings.length - 1];
    room.roundSummary = {
      roundNumber: room.roundNumber,
      winnerId: winner.id,
      winnerName: winner.name,
      loserId: loser.id,
      loserName: loser.name,
      totalWords: room.usedWords.length,
      wordChain: [...room.usedWords],
      rankings
    };

    this._setEvent(room, 'round_won', `🏆 ${winner.name} خلّص أوراقه وفاز بالجولة ${room.roundNumber}!`);
    this._broadcastState(room);
  }

  handleDisconnect(ws) {
    const info = this.clientToRoom.get(ws);
    if (!info) return;
    this.clientToRoom.delete(ws);

    const room = this.rooms.get(info.roomCode);
    if (!room) return;

    const player = room.players.find(p => p.id === info.playerId);
    if (!player) return;

    if (room.phase === 'lobby') {
      // Remove player from lobby
      room.players = room.players.filter(p => p.id !== player.id);
      const humanLeft = room.players.find(p => !p.isBot);
      if (!humanLeft) {
        this._destroyRoom(room);
        return;
      }
      if (room.hostId === player.id) {
        room.hostId = humanLeft.id;
      }
      this._setEvent(room, 'player_left', `غادر ${player.name} الغرفة`);
      this._broadcastState(room);
    } else {
      // Keep seat during active game so they can reconnect seamlessly
      player.connected = false;
      player.ws = null;
      const anyHumanConnected = room.players.some(p => !p.isBot && p.connected);
      if (!anyHumanConnected) {
        // Schedule cleanup if everyone leaves for 3 minutes
        const cleanupTimer = setTimeout(() => {
          const r = this.rooms.get(room.code);
          if (r && !r.players.some(p => !p.isBot && p.connected)) {
            this._destroyRoom(r);
          }
        }, 180000);
        if (cleanupTimer.unref) cleanupTimer.unref();
      }
      this._broadcastState(room);
    }
  }

  leaveRoom(ws) {
    const info = this.clientToRoom.get(ws);
    if (!info) return;
    const room = this.rooms.get(info.roomCode);
    if (!room) {
      this.clientToRoom.delete(ws);
      return;
    }

    const player = room.players.find(p => p.id === info.playerId);
    this.clientToRoom.delete(ws);
    if (!player) return;

    room.players = room.players.filter(p => p.id !== player.id);
    const humanLeft = room.players.find(p => !p.isBot);
    if (!humanLeft) {
      this._destroyRoom(room);
      return;
    }

    if (room.hostId === player.id) {
      room.hostId = humanLeft.id;
    }
    if (room.phase !== 'lobby' && room.players.length < MIN_PLAYERS) {
      this._clearAllTimers(room);
      room.phase = 'lobby';
      room.stagedPlay = null;
      room.challenge = null;
    } else if (room.phase === 'playing') {
      room.currentTurnIndex = room.currentTurnIndex % room.players.length;
    }

    this._setEvent(room, 'player_left', `غادر ${player.name}`);
    this._broadcastState(room);
  }

  _destroyRoom(room) {
    this._clearAllTimers(room);
    this.rooms.delete(room.code);
  }

  _clearTurnTimers(room) {
    if (room.turnTimerHandle) {
      clearTimeout(room.turnTimerHandle);
      room.turnTimerHandle = null;
    }
    if (room.botTimerHandle) {
      clearTimeout(room.botTimerHandle);
      room.botTimerHandle = null;
    }
  }

  _clearAllTimers(room) {
    this._clearTurnTimers(room);
    if (room.countdownHandle) {
      clearTimeout(room.countdownHandle);
      room.countdownHandle = null;
    }
    if (room.challengeTimerHandle) {
      clearTimeout(room.challengeTimerHandle);
      room.challengeTimerHandle = null;
    }
    if (room.fruitsBotTimer) {
      clearInterval(room.fruitsBotTimer);
      room.fruitsBotTimer = null;
    }
  }

  _attachClient(ws, roomCode, playerId) {
    this.clientToRoom.set(ws, { roomCode, playerId });
  }

  _getContext(ws) {
    const info = this.clientToRoom.get(ws);
    if (!info) return null;
    const room = this.rooms.get(info.roomCode);
    if (!room) return null;
    const player = room.players.find(p => p.id === info.playerId);
    if (!player) return null;
    return { room, player };
  }

  _sanitizeName(raw) {
    const trimmed = String(raw || '').trim().slice(0, 18);
    return trimmed || `لاعب ${Math.floor(10 + Math.random() * 89)}`;
  }

  _setEvent(room, kind, text) {
    room.lastEvent = {
      id: Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      kind,
      text,
      at: Date.now()
    };
  }

  _buildStateForPlayer(room, viewerId) {
    const viewer = room.players.find(p => p.id === viewerId);
    const activePlayer = room.players[room.currentTurnIndex] || null;

    return {
      type: 'state',
      serverNow: Date.now(),
      room: {
        code: room.code,
        gameType: room.gameType || 'words',
        hostId: room.hostId,
        phase: room.phase,
        roundNumber: room.roundNumber,
        settings: room.settings,
        currentWord: room.currentWord,
        reserveCount: room.reservePile.length,
        usedWordsCount: room.usedWords.length,
        recentHistory: room.history.slice(-14),
        currentTurnPlayerId: activePlayer ? activePlayer.id : null,
        turnEndsAt: room.turnEndsAt,
        countdownEndsAt: room.countdownEndsAt || null,
        stagedPlay: room.stagedPlay,
        fruitsState: room.fruitsState ? {
          passCount: room.fruitsState.passCount,
          activeFruits: room.fruitsState.activeFruits
        } : null,
        cardsState: room.cardsState ? {
          topCard: room.cardsState.topCard,
          activeSuit: room.cardsState.activeSuit,
          activeRank: room.cardsState.activeRank,
          direction: room.cardsState.direction,
          hasDrawnThisTurn: room.cardsState.hasDrawnThisTurn,
          specialEffects: room.cardsState.specialEffects
        } : null,
        lastMove: room.lastMove ? {
          id: room.lastMove.id,
          playerId: room.lastMove.playerId,
          playerName: room.lastMove.playerName,
          prevWord: room.lastMove.prevWord,
          word: room.lastMove.word,
          inDictionary: room.lastMove.inDictionary,
          challenged: room.lastMove.challenged
        } : null,
        challenge: room.challenge ? {
          mode: room.challenge.mode || 'meaning',
          challengerId: room.challenge.challengerId,
          challengerName: room.challenge.challengerName,
          accusedId: room.challenge.accusedId,
          accusedName: room.challenge.accusedName,
          word: room.challenge.word,
          prevWord: room.challenge.prevWord,
          inDictionary: room.challenge.inDictionary,
          // Strictly private: only the player who pressed "اعتراض" sees the meaning!
          meaning: viewerId === room.challenge.challengerId ? (room.challenge.meaning || null) : null,
          voters: room.challenge.voters,
          votes: room.challenge.votes,
          endsAt: room.challenge.endsAt
        } : null,
        roundSummary: room.roundSummary,
        lastEvent: room.lastEvent,
        players: room.players.map(p => ({
          id: p.id,
          name: p.name,
          color: p.color,
          isBot: p.isBot,
          connected: p.connected,
          isHost: p.id === room.hostId,
          cardCount: p.hand.length,
          team: p.team || null,
          roundsWon: p.roundsWon,
          totalLeftover: p.totalLeftover,
          wordsPlayed: p.wordsPlayed,
          penalties: p.penalties
        }))
      },
      myHand: viewer ? viewer.hand : [],
      me: viewer ? { id: viewer.id, name: viewer.name, isHost: viewer.id === room.hostId } : null
    };
  }

  _broadcastState(room) {
    for (const p of room.players) {
      if (!p.isBot && p.ws && p.ws.readyState === 1) {
        this._send(p.ws, this._buildStateForPlayer(room, p.id));
      }
    }
  }

  _send(ws, obj) {
    if (ws && ws.readyState === 1) {
      ws.sendJSON(obj);
    }
  }

  _sendError(ws, ar, en) {
    this._send(ws, { type: 'error', message: ar, messageEn: en });
  }
}

module.exports = { GameManager };
