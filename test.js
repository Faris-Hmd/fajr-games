'use strict';

process.env.DISABLE_LAN_BEACON = '1';

const assert = require('assert');
const http = require('http');
const { createServer } = require('./server');
const {
  ARABIC_LETTERS,
  JOKER_SYMBOL,
  DICTIONARY_SET,
  COMMON_WORDS_SET,
  normalizeArabic,
  isValidWord,
  isCommonWord,
  createDeck
} = require('./lib/dictionary');
const { generateQRSVG } = require('./lib/qr');

function httpGet(port, path) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: '127.0.0.1', port, path }, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    }).on('error', reject);
  });
}

class TestClient {
  constructor(port) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}`);
    this.messages = [];
    this.waiters = [];
    this.latestState = null;
    this.session = null;

    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });

    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'session') this.session = msg;
      if (msg.type === 'state') this.latestState = msg;
      this.messages.push(msg);

      for (let i = this.waiters.length - 1; i >= 0; i--) {
        if (this.waiters[i].pred(msg)) {
          const w = this.waiters.splice(i, 1)[0];
          clearTimeout(w.timer);
          w.resolve(msg);
        }
      }
    });
  }

  send(obj) {
    this.ws.send(JSON.stringify(obj));
  }

  waitFor(pred, timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.indexOf(entry);
        if (idx !== -1) this.waiters.splice(idx, 1);
        reject(new Error('Timeout waiting for WS message'));
      }, timeoutMs);
      const entry = { pred, resolve, timer };
      this.waiters.push(entry);
    });
  }

  close() {
    this.ws.close();
  }
}

async function runTests() {
  console.log('1. Testing open-source Arramooz Arabic nouns & مصادر dictionary & single-letter deck...');
  assert(DICTIONARY_SET.size >= 2300, `Expected >= 2300 clean Arramooz words, got ${DICTIONARY_SET.size}`);
  assert(COMMON_WORDS_SET.size >= 200, `Expected >= 200 common words, got ${COMMON_WORDS_SET.size}`);
  const showWords = [
    'فجر', 'غجر', 'ضجر', 'ظهر', 'ظفر', 'سفر', 'شفر', 'سطر',
    'سعر', 'ذعر', 'قعر', 'قمر', 'قطر', 'شطر', 'مطر',
    'أهل', 'نهل', 'سهل', 'جهل', 'جهر', 'مهر', 'مقر', 'نقر', 'صقر', 'صقل', 'حقل',
    'كرة', 'لغة', 'مدن', 'شمس', 'صبر', 'فرح', 'حزن', 'عمل', 'علم', 'لعب',
    'سلع', 'بيض'
  ];
  for (const w of showWords) {
    assert(isValidWord(w), `Expected word "${w}" to be valid`);
  }
  assert(isCommonWord('قمر'), 'Expected قمر to be in common words tier');
  assert(!isValidWord('اقم'), 'Imperative verb should be excluded');
  assert(!isValidWord('هذا'), 'Demonstrative pronoun should be excluded');
  assert(!isValidWord('ثثث'), 'Gibberish should be excluded');
  assert.strictEqual(normalizeArabic('أَهْل'), 'اهل');

  const deck = createDeck(6, 1);
  const jokers = deck.filter(c => c.isJoker);
  assert.strictEqual(jokers.length, 6, 'Deck must have 6 Star Jokers');
  for (const c of deck) {
    if (!c.isJoker) {
      assert(ARABIC_LETTERS.includes(c.letter), `Invalid card letter ${c.letter}`);
    }
  }

  console.log('2. Testing pure-JS QR SVG generator...');
  const svg = generateQRSVG('http://192.168.1.42:3000/?room=K7M4');
  assert(svg.startsWith('<svg') && svg.includes('</svg>') && svg.includes('<path d="M'));

  console.log('3. Booting LAN HTTP + WebSocket server on ephemeral port...');
  const { httpServer, wss, game } = createServer(0, '127.0.0.1');
  await new Promise(resolve => httpServer.listen(0, '127.0.0.1', resolve));
  const port = httpServer.address().port;

  try {
    const infoRes = await httpGet(port, '/api/info');
    assert.strictEqual(infoRes.status, 200);
    assert.strictEqual(infoRes.headers['access-control-allow-origin'], '*');
    const infoJson = JSON.parse(infoRes.body);
    assert(infoJson.dictionarySize >= 2300);
    assert(Array.isArray(infoJson.remoteRooms));

    const qrRes = await httpGet(port, '/api/qr?room=TEST');
    assert.strictEqual(qrRes.status, 200);
    assert(qrRes.headers['content-type'].includes('image/svg+xml'));

    const indexRes = await httpGet(port, '/');
    assert.strictEqual(indexRes.status, 200);
    assert(indexRes.body.includes('تحدي المفردات'));

    console.log('4. Testing 3-player LAN room creation, joining, live renaming & settings...');
    const p1 = new TestClient(port);
    const p2 = new TestClient(port);
    const p3 = new TestClient(port);
    await Promise.all([p1.ready, p2.ready, p3.ready]);

    const p1Created = p1.waitFor(m => m.type === 'state' && m.room.phase === 'lobby');
    p1.send({ type: 'create_room', name: 'صالح' });
    const s1 = await p1Created;
    const code = s1.room.code;
    assert.strictEqual(code.length, 4);

    const p2Joined = p2.waitFor(m => m.type === 'state' && m.room.players.length === 2);
    p2.send({ type: 'join_room', roomCode: code, name: 'لاعب مؤقت' });
    await p2Joined;

    // Test live rename_player inside lobby
    const p1SawRename = p1.waitFor(m => m.type === 'state' && m.room.players.some(pl => pl.name === 'أودن'));
    p2.send({ type: 'rename_player', name: 'أودن' });
    await p1SawRename;

    const p3Joined = p3.waitFor(m => m.type === 'state' && m.room.players.length === 3);
    p3.send({ type: 'join_room', roomCode: code, name: 'دربحة' });
    await p3Joined;

    // Verify room appears in /api/info open LAN rooms
    const infoAfter = JSON.parse((await httpGet(port, '/api/info')).body);
    assert(infoAfter.rooms.some(r => r.code === code && r.playerCount === 3));

    console.log('5. Testing default open+court mode, strict auto-return, auto-turn pass & Meaning Challenge...');
    const room = game.rooms.get(code);
    assert.strictEqual(room.settings.timerMode, 'auto');
    assert.strictEqual(room.settings.validationMode, 'classic');

    const startP = p1.waitFor(m => m.type === 'state' && m.room.phase === 'playing', 6000);
    p1.send({ type: 'start_round' });
    const playingState = await startP;

    assert.strictEqual(playingState.myHand.length, 10, 'Each player receives 10 letter cards');
    assert.strictEqual(playingState.room.currentWord.length, 3);
    assert.strictEqual(playingState.room.currentTurnPlayerId, p1.session.playerId);

    // Deterministic setup for exact rule testing
    room.currentWord = 'فجر';
    room.usedWords = ['فجر'];
    room.usedWordsSet = new Set(['فجر']);
    room.players[0].hand = [
      { id: 'c_test_bad', letter: 'ظ', isJoker: false }, // ظجر (unlisted word)
      { id: 'c_test_1', letter: 'غ', isJoker: false },   // غجر (valid -> auto passes turn!)
      { id: 'c_joker', letter: JOKER_SYMBOL, isJoker: true }
    ];
    room.players[1].hand = [
      { id: 'c_p2_ok', letter: 'ض', isJoker: false },    // ضجر
      { id: 'c_p2_2', letter: 'س', isJoker: false }
    ];

    // 5a. Same letter swap -> CARD_RETURNED always
    const errSame = p1.waitFor(m => m.type === 'error' && m.code === 'CARD_RETURNED');
    p1.send({ type: 'stage_card', cardId: 'c_joker', slot: 0, jokerLetter: 'ف' });
    await errSame;

    // 5b. In strict mode, unlisted word 'ظجر' -> CARD_RETURNED automatically
    room.settings.validationMode = 'strict';
    const errBad = p1.waitFor(m => m.type === 'error' && m.code === 'CARD_RETURNED' && m.cardId === 'c_test_bad');
    p1.send({ type: 'stage_card', cardId: 'c_test_bad', slot: 0 });
    await errBad;
    assert.strictEqual(room.players[0].hand.length, 3, 'Invalid word card must remain in hand in strict mode');
    assert.strictEqual(room.currentTurnIndex, 0, 'Turn must remain on P1 after rejected card');
    // Restore default open + court mode for the rest of the test
    room.settings.validationMode = 'classic';

    // 5c. Valid word 'غجر' -> commits immediately & auto-passes turn to P2 (no buzzer needed!)
    const lockedEv = p2.waitFor(m => m.type === 'state' && m.room.currentWord === 'غجر' && m.room.currentTurnPlayerId === p2.session.playerId);
    p1.send({ type: 'stage_card', cardId: 'c_test_1', slot: 0 });
    const afterLock = await lockedEv;
    assert.strictEqual(afterLock.room.players[0].cardCount, 2, 'P1 hand reduced by 1 automatically');

    // 5d. P2 plays valid word 'ضجر' -> auto-passes turn to P3
    const p2Locked = p3.waitFor(m => m.type === 'state' && m.room.currentWord === 'ضجر' && m.room.currentTurnPlayerId === p3.session.playerId);
    p2.send({ type: 'stage_card', cardId: 'c_p2_ok', slot: 0 });
    await p2Locked;

    // 5d-1. Meaning Challenge: P3 challenges P2's word 'ضجر'!
    // Only P3 (challenger) receives meaning; P2 (accused) & P1 receive null!
    const p3Ch = p3.waitFor(m => m.type === 'state' && Boolean(m.room.challenge));
    const p2Ch = p2.waitFor(m => m.type === 'state' && Boolean(m.room.challenge));
    p3.send({ type: 'start_challenge' });
    const [p3ChState, p2ChState] = await Promise.all([p3Ch, p2Ch]);
    assert(p3ChState.room.challenge.meaning && p3ChState.room.challenge.meaning.length > 5, 'Challenger must see meaning');
    assert.strictEqual(p2ChState.room.challenge.meaning, null, 'Accused must NOT see meaning');

    // P3 judges 'wrong' -> P2 loses word + gets card back + draws +1 penalty card + loses turn!
    const afterWrongP = p2.waitFor(m => m.type === 'state' && !m.room.challenge && m.room.currentWord === 'غجر');
    p3.send({ type: 'judge_challenge', verdict: 'wrong' });
    const afterWrong = await afterWrongP;
    assert.strictEqual(afterWrong.myHand.length, 3, 'Accused gets card back + 1 penalty card');
    assert.strictEqual(afterWrong.room.currentTurnPlayerId, p3.session.playerId, 'Turn skips penalized accused player');

    // 5d-2. Reverse case: P1 challenges P3's word -> judges 'correct' -> P1 (challenger) gets +1 penalty card!
    room.currentTurnIndex = 2;
    room.players[2].hand = [{ id: 'c_p3_ok', letter: 'ض', isJoker: false }, { id: 'c_p3_2', letter: 'س', isJoker: false }];
    const p3Moved = p1.waitFor(m => m.type === 'state' && m.room.currentWord === 'ضجر');
    p3.send({ type: 'stage_card', cardId: 'c_p3_ok', slot: 0 });
    await p3Moved;
    const p1BeforeCount = room.players[0].hand.length;
    const p1Ch = p1.waitFor(m => m.type === 'state' && Boolean(m.room.challenge));
    p1.send({ type: 'start_challenge' });
    await p1Ch;
    const afterCorrectP = p1.waitFor(m => m.type === 'state' && !m.room.challenge);
    p1.send({ type: 'judge_challenge', verdict: 'correct' });
    await afterCorrectP;
    assert.strictEqual(room.players[0].hand.length, p1BeforeCount + 1, 'Rejected challenge penalizes challenger +1 card');
    assert.strictEqual(room.currentWord, 'ضجر', 'Word stands when accused answers correctly');

    // 5e. Winning the round automatically on last card with Star Joker (no buzzer press!)
    room.currentTurnIndex = 0;
    room.players[0].hand = [{ id: 'c_last_joker', letter: JOKER_SYMBOL, isJoker: true }];
    const wonEv = p1.waitFor(m => m.type === 'state' && m.room.phase === 'round_over');
    p1.send({ type: 'stage_card', cardId: 'c_last_joker', slot: 0, jokerLetter: 'ح' }); // حجر
    const wonState = await wonEv;
    assert.strictEqual(wonState.room.roundSummary.winnerId, p1.session.playerId);
    assert.strictEqual(wonState.room.roundSummary.winnerName, 'صالح');

    console.log('6. Testing locally bundled Cairo font, background artwork & Solo vs Bot mode...');
    const fontCss = await httpGet(port, '/fonts/cairo.css');
    assert.strictEqual(fontCss.status, 200);
    assert(fontCss.body.includes("font-family: 'Cairo'"));
    const fontWoff = await httpGet(port, '/fonts/cairo-arabic.woff2');
    assert.strictEqual(fontWoff.status, 200);
    assert(fontWoff.headers['content-type'].includes('font/woff2'));

    const manifestRes = await httpGet(port, '/manifest.webmanifest');
    assert.strictEqual(manifestRes.status, 200);
    assert(manifestRes.headers['content-type'].includes('application/manifest+json'));
    const swRes = await httpGet(port, '/sw.js');
    assert.strictEqual(swRes.status, 200);
    const iconSvg = await httpGet(port, '/icons/icon.svg');
    assert.strictEqual(iconSvg.status, 200);
    const iconJpg = await httpGet(port, '/icons/icon-512.jpg');
    assert.strictEqual(iconJpg.status, 200);
    const homeBgRes = await httpGet(port, '/icons/home-bg.jpg');
    assert.strictEqual(homeBgRes.status, 200);

    const soloClient = new TestClient(port);
    await soloClient.ready;
    const soloStarted = soloClient.waitFor(m => m.type === 'state' && m.room.phase === 'countdown');
    soloClient.send({ type: 'start_solo', name: 'محنّك فردي', botCount: 3, botDifficulty: 'pro' });
    const soloState = await soloStarted;
    assert.strictEqual(soloState.room.players.length, 4, 'Solo game with 3 bots should have 4 seated players');
    assert.strictEqual(soloState.room.players.filter(p => p.isBot).length, 3);
    assert.strictEqual(soloState.room.settings.botDifficulty, 'pro');
    assert.strictEqual(soloState.myHand.length, 10);
    // Solo room must stay private from LAN open-rooms list
    const publicInfo = JSON.parse((await httpGet(port, '/api/info')).body);
    assert(!publicInfo.rooms.some(r => r.code === soloState.room.code), 'Solo room should not appear in public LAN rooms');

    console.log('7. Testing 4 فواكه (fruits) game mode...');
    const f1 = new TestClient(port);
    const f2 = new TestClient(port);
    await Promise.all([f1.ready, f2.ready]);
    const fCreated = f1.waitFor(m => m.type === 'state' && m.room.phase === 'lobby' && m.room.gameType === 'fruits');
    f1.send({ type: 'create_room', name: 'أحمد', gameType: 'fruits' });
    const fRoomState = await fCreated;
    const fCode = fRoomState.room.code;
    const f2Joined = f2.waitFor(m => m.type === 'state' && m.room.players.some(p => p.name === 'سالم'));
    f2.send({ type: 'join_room', roomCode: fCode, name: 'سالم' });
    await f2Joined;
    const fPlaying = f1.waitFor(m => m.type === 'state' && m.room.phase === 'playing', 4000);
    f1.send({ type: 'start_round' });
    await fPlaying;
    const fRoom = game.rooms.get(fCode);
    assert.strictEqual(fRoom.players.length, 4, 'Fruits lobby auto-fills to 4 players');
    assert.strictEqual(fRoom.players[0].hand.length, 4, 'Each fruits player gets 4 cards');
    assert(fRoom.fruitsState.activeFruits.length >= 4, 'Fruits must use at least 4 random fruit types');
    assert(fRoom.reservePile.length >= 8, 'Fruits must keep extra hidden reserve fruits');

    // Pass one card clockwise (note fRoom.players[1] is the next player after f1)
    const passedCardId = fRoom.players[0].hand[0].id;
    const fNextBefore = fRoom.players[1].hand.length;
    const fPassed = f1.waitFor(m => m.type === 'state' && m.room.players[1].cardCount === fNextBefore + 1);
    f1.send({ type: 'fruits_pass', cardId: passedCardId });
    await fPassed;
    assert.strictEqual(fRoom.players[0].hand.length, 3);

    // Reject premature claim
    fRoom.players[0].hand = [
      { id: 'x1', fruitId: 'apple', name: 'تفاح', emoji: '🍎', color: '#e04f4f', bg: '#fff0ee' },
      { id: 'x2', fruitId: 'apple', name: 'تفاح', emoji: '🍎', color: '#e04f4f', bg: '#fff0ee' },
      { id: 'x3', fruitId: 'mango', name: 'مانجو', emoji: '🥭', color: '#e6971c', bg: '#fff7e6' },
      { id: 'x4', fruitId: 'mango', name: 'مانجو', emoji: '🥭', color: '#e6971c', bg: '#fff7e6' }
    ];
    const fPrematureErr = f1.waitFor(m => m.type === 'error');
    f1.send({ type: 'fruits_claim' });
    await fPrematureErr;

    // Valid 4-of-a-kind claim wins the round
    fRoom.players[0].hand = [
      { id: 'w1', fruitId: 'mango', name: 'مانجو', emoji: '🥭', color: '#e6971c', bg: '#fff7e6' },
      { id: 'w2', fruitId: 'mango', name: 'مانجو', emoji: '🥭', color: '#e6971c', bg: '#fff7e6' },
      { id: 'w3', fruitId: 'mango', name: 'مانجو', emoji: '🥭', color: '#e6971c', bg: '#fff7e6' },
      { id: 'w4', fruitId: 'mango', name: 'مانجو', emoji: '🥭', color: '#e6971c', bg: '#fff7e6' }
    ];
    const fWon = f1.waitFor(m => m.type === 'state' && m.room.phase === 'round_over');
    f1.send({ type: 'fruits_claim' });
    const fWonState = await fWon;
    assert.strictEqual(fWonState.room.roundSummary.gameType, 'fruits');
    assert.strictEqual(fWonState.room.roundSummary.winnerName, 'أحمد');
    f1.close();
    f2.close();

    console.log('8. Testing كوتشينة المطابقة (cards) game mode...');
    const c1 = new TestClient(port);
    const c2 = new TestClient(port);
    await Promise.all([c1.ready, c2.ready]);
    const cCreated = c1.waitFor(m => m.type === 'state' && m.room.phase === 'lobby' && m.room.gameType === 'cards');
    c1.send({ type: 'create_room', name: 'عمر', gameType: 'cards' });
    const cRoomState = await cCreated;
    const cCode = cRoomState.room.code;
    const c2Joined = c2.waitFor(m => m.type === 'state' && m.room.players.some(p => p.name === 'خالد'));
    c2.send({ type: 'join_room', roomCode: cCode, name: 'خالد' });
    await c2Joined;
    // Choose teams explicitly: put both humans (c1 & c2) on Team A together!
    const cTeamSet = c1.waitFor(m => m.type === 'state' && m.room.players.find(p => p.id === c2.session.playerId)?.team === 'A');
    c1.send({ type: 'set_player_team', playerId: c2.session.playerId, team: 'A' });
    await cTeamSet;
    const cPlaying = c1.waitFor(m => m.type === 'state' && m.room.phase === 'playing', 4000);
    c1.send({ type: 'start_round' });
    await cPlaying;

    const cRoom = game.rooms.get(cCode);
    assert.strictEqual(cRoom.players.length, 4, 'Cards game must always auto-fill to 4 players');
    assert.strictEqual(cRoom.players[0].team, 'A');
    assert.strictEqual(cRoom.players[1].team, 'B');
    assert.strictEqual(cRoom.players[2].team, 'A');
    assert.strictEqual(cRoom.players[3].team, 'B');
    assert.strictEqual(cRoom.players[0].id, c1.session.playerId, 'P1 sits in Team A slot 0');
    assert.strictEqual(cRoom.players[2].id, c2.session.playerId, 'Chosen teammate P2 sits opposite in Team A slot 2');
    assert.strictEqual(cRoom.players[0].hand.length, 7, 'Default cards hand is 7 cards');

    cRoom.currentTurnIndex = 0;
    cRoom.cardsState.topCard = { id: 'top_h7', suit: 'hearts', symbol: '♥', suitName: 'قلب', color: '#d63638', rank: '7', isWild: false, action: null };
    cRoom.cardsState.activeSuit = 'hearts';
    cRoom.cardsState.activeRank = '7';
    cRoom.players[0].hand = [
      { id: 'bad_c', suit: 'spades', symbol: '♠', suitName: 'بستوني', color: '#1b2421', rank: '5', isWild: false, action: null },
      { id: 'pass_4', suit: 'hearts', symbol: '♥', suitName: 'قلب', color: '#d63638', rank: '4', isWild: false, action: 'pass2' },
      { id: 'wild_8', suit: 'clubs', symbol: '♣', suitName: 'سباتي', color: '#1b2421', rank: '8', isWild: true, action: 'wild' }
    ];
    cRoom.players[1].hand = [
      { id: 'bot_b1', suit: 'spades', symbol: '♠', suitName: 'بستوني', color: '#1b2421', rank: '9', isWild: false, action: null }
    ];
    cRoom.players[2].hand = [
      { id: 'p2_d5', suit: 'diamonds', symbol: '♦', suitName: 'ديناري', color: '#d63638', rank: '5', isWild: false, action: null }
    ];

    // Non-matching card rejected
    const cBadErr = c1.waitFor(m => m.type === 'error');
    c1.send({ type: 'cards_play', cardId: 'bad_c', chosenSuit: null });
    await cBadErr;

    // Playing 4♥ skips seat 1 (opponent bot) and passes turn directly to c2 (teammate, seat 2)!
    const cAfter4 = c1.waitFor(m => m.type === 'state' && m.room.currentTurnPlayerId === c2.session.playerId);
    c1.send({ type: 'cards_play', cardId: 'pass_4', chosenSuit: null });
    await cAfter4;

    // Reset turn to c1, play draw -> ALWAYS advances turn to seat 1 (next player) immediately
    cRoom.currentTurnIndex = 0;
    const p1BeforeDraw = cRoom.players[0].hand.length;
    const cAfterDraw = c1.waitFor(m => m.type === 'state' && m.room.currentTurnPlayerId === cRoom.players[1].id);
    c1.send({ type: 'cards_draw' });
    await cAfterDraw;
    assert.strictEqual(cRoom.players[0].hand.length, p1BeforeDraw + 1, 'Drawing adds 1 card and passes turn');

    // c2 (Team A, seat 2) plays matching diamonds -> 0 cards left -> BOTH Team A players (c1 & c2) win!
    cRoom.currentTurnIndex = 2;
    cRoom.cardsState.activeSuit = 'diamonds';
    const cWon = c1.waitFor(m => m.type === 'state' && m.room.phase === 'round_over');
    c2.send({ type: 'cards_play', cardId: 'p2_d5', chosenSuit: null });
    const cWonState = await cWon;
    assert.strictEqual(cWonState.room.roundSummary.gameType, 'cards');
    assert.strictEqual(cWonState.room.roundSummary.winningTeam, 'A');
    assert.strictEqual(cRoom.players[0].roundsWon, 1, 'Teammate c1 also gets round win');
    assert.strictEqual(cRoom.players[2].roundsWon, 1, 'Winner c2 gets round win');

    c1.close();
    c2.close();
    soloClient.close();
    p1.close();
    p2.close();
    p3.close();
    console.log('\n✅ ALL TESTS PASSED SUCCESSFULLY!');
  } finally {
    for (const r of [...game.rooms.values()]) {
      game._destroyRoom(r);
    }
    wss.close();
    httpServer.close();
  }
}

runTests().catch((err) => {
  console.error('❌ TEST FAILED:', err);
  process.exit(1);
});
