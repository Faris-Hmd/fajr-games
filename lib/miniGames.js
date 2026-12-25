'use strict';

/**
 * Engines for the two new LAN & Bots party card games:
 * 1) 'fruits' — 4 فواكه (Fast-paced 4-of-a-kind passing game)
 * 2) 'cards'  — كوتشينة المطابقة (Crazy Eights / Mau-Mau suit-or-rank match)
 */

const { shuffle } = require('./dictionary');

// ----------------------------------------------------------------------------
// 1. FRUITS (4 فواكه)
// ----------------------------------------------------------------------------
const FRUITS = [
  { id: 'apple',      name: 'تفاح',    emoji: '🍎', color: '#d94141', bg: '#fff0ee' },
  { id: 'mango',      name: 'مانجو',   emoji: '🥭', color: '#d98a10', bg: '#fff7e6' },
  { id: 'banana',     name: 'موز',     emoji: '🍌', color: '#b5920e', bg: '#fffbe2' },
  { id: 'grape',      name: 'عنب',     emoji: '🍇', color: '#7640b0', bg: '#f5edff' },
  { id: 'orange',     name: 'برتقال',  emoji: '🍊', color: '#de6214', bg: '#fff3e8' },
  { id: 'melon',      name: 'بطيخ',    emoji: '🍉', color: '#1f9460', bg: '#e8fbf2' },
  { id: 'strawberry', name: 'فراولة',  emoji: '🍓', color: '#d62d5a', bg: '#ffedf2' },
  { id: 'pineapple',  name: 'أناناس',  emoji: '🍍', color: '#c48d0a', bg: '#fff9de' },
  { id: 'kiwi',       name: 'كيوي',    emoji: '🥝', color: '#588a24', bg: '#f1fbe6' },
  { id: 'cherry',     name: 'كرز',     emoji: '🍒', color: '#b81f3f', bg: '#ffeaee' },
  { id: 'peach',      name: 'خوخ',     emoji: '🍑', color: '#d9694a', bg: '#fff1ec' },
  { id: 'pear',       name: 'كمثرى',   emoji: '🍐', color: '#6b9420', bg: '#f3f9e6' }
];

function getMaxMatchCount(hand) {
  const counts = {};
  let max = 0;
  for (const c of (hand || [])) {
    const next = (counts[c.fruitId] || 0) + 1;
    counts[c.fruitId] = next;
    if (next > max) max = next;
  }
  return max;
}

function initFruitsRound(room) {
  const playerCount = room.players.length;
  // Always use a random subset larger than playerCount (min 4 distinct fruits)
  const fruitTypeCount = Math.min(FRUITS.length, Math.max(4, playerCount + 2));
  const pool = [...FRUITS];
  shuffle(pool);
  const activeFruits = pool.slice(0, fruitTypeCount);

  const deck = [];
  let idCounter = 1;
  for (const fruit of activeFruits) {
    for (let i = 0; i < 4; i++) {
      deck.push({
        id: `fr_${idCounter++}_${Math.random().toString(36).slice(2, 5)}`,
        fruitId: fruit.id,
        name: fruit.name,
        emoji: fruit.emoji,
        color: fruit.color,
        bg: fruit.bg
      });
    }
  }
  shuffle(deck);

  for (const p of room.players) {
    p.hand = [];
    for (let i = 0; i < 4 && deck.length > 0; i++) {
      p.hand.push(deck.pop());
    }
  }

  // Re-mix starting hands so nobody starts with 3 or 4 identical fruits (no instant 1-tap wins)
  for (let attempt = 0; attempt < 25; attempt++) {
    let badPlayer = null;
    for (const p of room.players) {
      if (getMaxMatchCount(p.hand) >= 3) {
        badPlayer = p;
        break;
      }
    }
    if (!badPlayer || deck.length === 0) break;
    // Swap one of the duplicated fruit cards with a random reserve card
    const { fruitId } = getBestFruitMatch(badPlayer.hand);
    const idx = badPlayer.hand.findIndex(c => c.fruitId === fruitId);
    const rIdx = Math.floor(Math.random() * deck.length);
    if (idx !== -1) {
      const tmp = badPlayer.hand[idx];
      badPlayer.hand[idx] = deck[rIdx];
      deck[rIdx] = tmp;
    }
  }

  room.fruitsState = {
    startedAt: Date.now(),
    passCount: 0,
    lastPassBy: null,
    activeFruits: activeFruits.map(f => ({ id: f.id, name: f.name, emoji: f.emoji })),
    reserveCount: deck.length,
    botHandles: []
  };
  room.currentWord = '';
  room.reservePile = deck;
  room.discardPile = [];
  room.stagedPlay = null;
  room.lastMove = null;
  room.challenge = null;
  room.turnEndsAt = null;
}

function hasFourOfAKind(hand) {
  if (!hand || hand.length < 4) return false;
  const counts = {};
  for (const c of hand) {
    counts[c.fruitId] = (counts[c.fruitId] || 0) + 1;
    if (counts[c.fruitId] >= 4) return true;
  }
  return false;
}

function getBestFruitMatch(hand) {
  const counts = {};
  for (const c of hand) {
    counts[c.fruitId] = (counts[c.fruitId] || 0) + 1;
  }
  let bestFruit = null;
  let bestCount = 0;
  for (const [fid, cnt] of Object.entries(counts)) {
    if (cnt > bestCount) {
      bestCount = cnt;
      bestFruit = fid;
    }
  }
  return { fruitId: bestFruit, count: bestCount, counts };
}

function chooseFruitsBotPass(hand) {
  if (!hand || hand.length === 0) return null;
  const { counts } = getBestFruitMatch(hand);
  // Pass one of the least-frequent fruits so the bot collects 4 of the most-frequent fruit!
  let minCount = Infinity;
  let candidates = [];
  for (const c of hand) {
    const cnt = counts[c.fruitId] || 0;
    if (cnt < minCount) {
      minCount = cnt;
      candidates = [c];
    } else if (cnt === minCount) {
      candidates.push(c);
    }
  }
  return candidates[Math.floor(Math.random() * candidates.length)];
}

// ----------------------------------------------------------------------------
// 2. MATCHING CARDS (كوتشينة المطابقة — Crazy Eights / Mau-Mau)
// ----------------------------------------------------------------------------
const SUITS = [
  { id: 'hearts',   symbol: '♥', name: 'قلب',    color: '#d63638' },
  { id: 'diamonds', symbol: '♦', name: 'ديناري', color: '#d63638' },
  { id: 'spades',   symbol: '♠', name: 'بستوني', color: '#1b2421' },
  { id: 'clubs',    symbol: '♣', name: 'سباتي',  color: '#1b2421' }
];

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function createCardsDeck() {
  const deck = [];
  let idCounter = 1;
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `k_${idCounter++}_${suit.id[0]}${rank}`,
        suit: suit.id,
        symbol: suit.symbol,
        suitName: suit.name,
        color: suit.color,
        rank,
        isWild: rank === '8',
        action: rank === '8' ? 'wild' : rank === '2' ? 'draw2' : rank === '4' ? 'pass2' : null
      });
    }
  }
  shuffle(deck);
  return deck;
}

function initCardsRound(room) {
  const deck = createCardsDeck();
  const handSize = [5, 7, 10].includes(room.settings.cardsPerPlayer)
    ? room.settings.cardsPerPlayer
    : 7;

  for (const p of room.players) {
    p.hand = [];
    for (let i = 0; i < handSize && deck.length > 0; i++) {
      p.hand.push(deck.pop());
    }
  }

  // Flip a non-action starter card onto the center pile if possible
  let starter = deck.pop();
  let guard = 0;
  while (starter && starter.action && guard < 20) {
    deck.unshift(starter);
    starter = deck.pop();
    guard++;
  }

  room.reservePile = deck;
  room.discardPile = starter ? [starter] : [];
  room.cardsState = {
    topCard: starter,
    activeSuit: starter ? starter.suit : 'hearts',
    activeRank: starter ? starter.rank : '3',
    direction: 1, // 1 = clockwise, -1 = counter-clockwise
    hasDrawnThisTurn: false,
    specialEffects: room.settings.specialCards !== false
  };
  room.currentWord = '';
  room.stagedPlay = null;
  room.lastMove = null;
  room.challenge = null;
}

function canPlayCard(card, cardsState) {
  if (!card || !cardsState) return false;
  if (card.rank === '8') return true; // Wild 8 can always be played!
  return card.suit === cardsState.activeSuit || card.rank === cardsState.activeRank;
}

function drawFromCardsDeck(room, player) {
  if (room.reservePile.length === 0) {
    if (room.discardPile.length <= 1) return null;
    const top = room.discardPile.pop();
    room.reservePile = shuffle(room.discardPile);
    room.discardPile = [top];
  }
  const card = room.reservePile.pop();
  if (card) player.hand.push(card);
  return card;
}

function chooseCardsBotMove(hand, cardsState) {
  const playable = hand.filter(c => canPlayCard(c, cardsState));
  if (playable.length === 0) return null;

  // Prefer non-wild cards first so the bot saves its Wild 8s!
  const nonWild = playable.filter(c => c.rank !== '8');
  const pool = nonWild.length > 0 ? nonWild : playable;

  // Prefer action cards (2, A, K) when available
  const actionCards = pool.filter(c => c.action === 'draw2' || c.action === 'skip');
  const chosen = actionCards.length > 0
    ? actionCards[Math.floor(Math.random() * actionCards.length)]
    : pool[Math.floor(Math.random() * pool.length)];

  let chosenSuit = null;
  if (chosen.rank === '8') {
    const suitCounts = {};
    for (const c of hand) {
      if (c.id === chosen.id) continue;
      suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
    }
    let bestSuit = 'hearts';
    let bestCnt = -1;
    for (const s of SUITS) {
      const cnt = suitCounts[s.id] || 0;
      if (cnt > bestCnt) {
        bestCnt = cnt;
        bestSuit = s.id;
      }
    }
    chosenSuit = bestSuit;
  }

  return { card: chosen, chosenSuit };
}

function getSuitMeta(suitId) {
  return SUITS.find(s => s.id === suitId) || SUITS[0];
}

module.exports = {
  FRUITS,
  SUITS,
  RANKS,
  initFruitsRound,
  hasFourOfAKind,
  getBestFruitMatch,
  chooseFruitsBotPass,
  initCardsRound,
  canPlayCard,
  drawFromCardsDeck,
  chooseCardsBotMove,
  getSuitMeta
};
