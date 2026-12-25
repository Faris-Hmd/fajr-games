'use strict';

(() => {
  const ARABIC_LETTERS = [
    'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ',
    'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
    'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق',
    'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'
  ];

  // Crisp inline SVG icons used in dynamically rendered rows
  const SVG_BOT = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4"/><circle cx="12" cy="3" r="1"/><path d="M9 14h.01"/><path d="M15 14h.01"/></svg>';
  const SVG_PENCIL = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const SVG_CLOCK = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

  const I18N = {
    ar: {
      heroTitle: 'فجر للألعاب',
      menuSoloTitle: 'اللعب الفردي',
      playNowCta: 'العب الآن',
      menuCreateTitle: 'إنشاء غرفة',
      menuCreateSub: 'العب مع الأصدقاء',
      menuJoinTitle: 'الانضمام لغرفة',
      menuJoinSub: 'ادخل برمز الغرفة',
      menuSettingsTitle: 'الإعدادات',
      backBtn: 'رجوع',
      leaveBtn: 'خروج',
      optBotsLabel: 'عدد البوتات',
      optDiffLabel: 'مستوى الذكاء',
      bots1: '1 بوت',
      bots2: '2 بوت',
      bots3: '3 بوتات',
      diffEasy: 'سهل',
      diffNormal: 'محنّك',
      diffPro: 'أسطوري',
      playSoloBtn: 'ابدأ اللعب',
      openLanRooms: 'الغرف القريبة',
      refreshBtn: 'تحديث',
      noRoomsYet: 'لا توجد غرف قريبة حالياً',
      manualJoinLabel: 'انضمام عبر الرمز',
      hostIpPlaceholder: 'IP المضيف (اختياري)',
      roomCodePlaceholder: 'رمز الغرفة',
      joinBtn: 'انضمام',
      yourName: 'اسم اللاعب',
      namePlaceholder: 'اكتب اسمك هنا...',
      prefsTitle: 'التفضيلات',
      soundSetting: 'المؤثرات الصوتية',
      hapticsSetting: 'الاهتزاز',
      langSetting: 'اللغة',
      rulesHeading: 'قوانين اللعبة',
      nameModalTitle: 'اسم اللاعب',
      saveNameBtn: 'حفظ',
      lobbyTabTable: 'الطاولة',
      lobbyTabSettings: 'الإعدادات',
      roomCodeLabel: 'رمز الغرفة',
      lobbyTitle: 'اللاعبون',
      addBotBtn: 'بوت',
      startGameBtn: 'ابدأ الجولة',
      waitingHost: 'بانتظار المضيف...',
      rulesSettingsTitle: 'إعدادات الجولة',
      settingCards: 'عدد الأوراق',
      settingTimer: 'مدة الدور',
      settingJokers: 'بطاقات جوكر ★',
      settingValidation: 'التحقق من الكلمات',
      yourTurnTimer: 'دورك',
      passBtn: 'تجاوز +1',
      handTip: 'اسحب الحرف أو اضغطه',
      getReady: 'استعدوا',
      colPlayer: 'اللاعب',
      colLeft: 'المتبقي',
      colWins: 'فوز',
      colTotal: 'المجموع',
      nextRoundBtn: 'جولة جديدة',
      backLobbyBtn: 'الغرفة',
      waitingHostNext: 'بانتظار المضيف...'
    },
    en: {
      heroTitle: 'Fajr Games',
      menuSoloTitle: 'Solo vs Bots',
      playNowCta: 'Play Now',
      menuCreateTitle: 'Create Room',
      menuCreateSub: 'Play with friends',
      menuJoinTitle: 'Join Room',
      menuJoinSub: 'Enter room code',
      menuSettingsTitle: 'Settings',
      backBtn: 'Back',
      leaveBtn: 'Leave',
      optBotsLabel: 'Bots',
      optDiffLabel: 'Difficulty',
      bots1: '1 Bot',
      bots2: '2 Bots',
      bots3: '3 Bots',
      diffEasy: 'Easy',
      diffNormal: 'Smart',
      diffPro: 'Legend',
      playSoloBtn: 'Play Now',
      openLanRooms: 'Nearby Rooms',
      refreshBtn: 'Refresh',
      noRoomsYet: 'No nearby rooms found',
      manualJoinLabel: 'Join by Code',
      hostIpPlaceholder: 'Host IP (optional)',
      roomCodePlaceholder: 'Room Code',
      joinBtn: 'Join',
      yourName: 'Player Name',
      namePlaceholder: 'Enter your name...',
      prefsTitle: 'Preferences',
      soundSetting: 'Sound Effects',
      hapticsSetting: 'Haptics',
      langSetting: 'Language',
      rulesHeading: 'How to Play',
      nameModalTitle: 'Player Name',
      saveNameBtn: 'Save',
      lobbyTabTable: 'Table',
      lobbyTabSettings: 'Settings',
      roomCodeLabel: 'ROOM CODE',
      lobbyTitle: 'Players',
      addBotBtn: 'Bot',
      startGameBtn: 'Start Round',
      waitingHost: 'Waiting for host...',
      rulesSettingsTitle: 'Round Settings',
      settingCards: 'Cards',
      settingTimer: 'Turn Time',
      settingJokers: 'Star Jokers ★',
      settingValidation: 'Word Check',
      yourTurnTimer: 'Your Turn',
      passBtn: 'Pass +1',
      handTip: 'Drag a letter or tap it',
      getReady: 'Get Ready',
      colPlayer: 'Player',
      colLeft: 'Left',
      colWins: 'Wins',
      colTotal: 'Total',
      nextRoundBtn: 'Next Round',
      backLobbyBtn: 'Lobby',
      waitingHostNext: 'Waiting for host...'
    }
  };

  function getLocalWsUrl() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}`;
  }


  const GAME_BANNERS = [
    { id: 'words', title: 'تحدي المفردات', desc: 'كوّن كلمات من الحروف قبل خصومك', tags: ['2–6 لاعبين', 'بوتات', 'شبكة محلية'], cls: 'gb-words',
      art: '' },
    { id: 'fruits', title: '4 فواكه', desc: 'اجمع 4 بطاقات فاكهة متطابقة بسرعة', tags: ['سريعة', 'حتى 6 لاعبين', 'بوتات'], cls: 'gb-fruits',
      art: '' },
    { id: 'cards', title: 'كوتشينة المطابقة', desc: 'طابق الأوراق وتخلّص من يدك أولاً', tags: ['أوراق خاصة', 'جوكر', 'بوتات'], cls: 'gb-cards',
      art: '' },
    { id: 'neon', title: 'دبابات 3D', desc: 'معارك ثلاثية الأبعاد · معركة حرة أو استيلاء على العلم', tags: ['2–8 لاعبين', 'بوتات', '3D'], cls: 'gb-neon',
      art: '' }
  ];

  function buildGameBanners(containerId, attr) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = GAME_BANNERS.map(g => `
      <button type="button" class="gb ${g.cls}" ${attr}="${g.id}" role="option" aria-selected="false">
        <span class="gb-art">${g.art}</span>
        <span class="gb-info">
          <span class="gb-title">${g.title}</span>
          <span class="gb-desc">${g.desc}</span>
          <span class="gb-tags">${g.tags.map(t => `<i>${t}</i>`).join('')}</span>
        </span>
        <span class="gb-go" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></span>
        <span class="gp-check" aria-hidden="true">✓</span>
      </button>`).join('');
  }

  function renderGameSummary(id, gameId, canChange) {
    const el = document.getElementById(id);
    if (!el) return;
    const g = GAME_BANNERS.find(x => x.id === gameId) || GAME_BANNERS[0];
    el.className = `game-summary ${g.cls}` + (id === 'soloGameSummary' ? ' solo-setup-only' : '');
    el.innerHTML = `<span class="gb-info">
        <span class="gb-title">${g.title}</span>
        <span class="gb-desc">${g.desc}</span>
        ${canChange ? '<button type="button" class="gs-change">⇄ تغيير اللعبة</button>' : ''}
      </span>`;
    const btn = el.querySelector('.gs-change');
    if (btn) btn.onclick = () => {
      if (id === 'soloGameSummary') setSoloStep('pick');
      else { state.lobbyStep = 'pick'; document.getElementById('viewLobby')?.setAttribute('data-lstep', 'pick'); }
    };
  }

  function setSoloStep(step) {
    state.soloStep = step;
    document.getElementById('tabPaneSolo')?.setAttribute('data-step', step);
    document.getElementById('viewHome')?.setAttribute('data-solo-step', step);
    const sub = document.getElementById('soloSelectedGameSub');
    if (sub) sub.textContent = step === 'setup' ? ((GAME_META[state.selectedGame] || GAME_META.words).full) : 'اختر لعبتك';
    document.querySelector('#tabPaneSolo .solo-scroll-body')?.scrollTo?.(0, 0);
  }

  const GAME_META = {
    words:  { label: 'المفردات',   full: 'تحدي المفردات',    sub: 'تحدّ نفسك وطوّر مفرداتك',   icon: 'أب' },
    fruits: { label: '4 فواكه',   full: '4 فواكه',          sub: 'جمّع 4 بطاقات فاكهة بسرعة',  icon: '🍉' },
    cards:  { label: 'الكوتشينة', full: 'كوتشينة المطابقة', sub: 'طابق الأوراق وتغلّب على الخصم', icon: '🃏' },
    neon:   { label: 'دبابات 3D', full: 'دبابات 3D',        sub: 'معارك دبابات ثلاثية الأبعاد', icon: '★' }
  };

  const TANK_PREVIEW_FILES = ['tank-blue.webp', 'tank-red.webp', 'tank-orange.webp', 'tank-green.webp', 'tank-purple.webp', 'tank-cyan.webp'];
  const TANK_PREVIEW_PALETTE = [
    { hull: '#3b82f6', turret: '#1d4ed8' },
    { hull: '#ef4444', turret: '#b91c1c' },
    { hull: '#f59e0b', turret: '#b45309' },
    { hull: '#22c55e', turret: '#15803d' },
    { hull: '#a855f7', turret: '#7e22ce' },
    { hull: '#06b6d4', turret: '#0e7490' }
  ];

  const DECOR_GEAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/></svg>';
  const DECOR_TANK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="14" width="18" height="5" rx="2.5"/><path d="M6 14l2-4h8l2 4"/><rect x="9" y="7" width="6" height="3" rx="1"/><path d="M15 8.5h6"/></svg>';
  const DECOR_AIM_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';

  const GAME_DECOR = {
    words:  ['س', 'م', '★', 'ق', 'ن', 'ع'],
    fruits: ['🍉', '🍊', '🍇', '🍓', '🍎', '🍍'],
    cards:  ['♠', '♥', '♦', '♣', '★', '8'],
    neon:   [DECOR_TANK_SVG, DECOR_GEAR_SVG, DECOR_AIM_SVG, DECOR_GEAR_SVG, DECOR_TANK_SVG, '★']
  };

  function loadSelectedGame() {
    try {
      const g = localStorage.getItem('tam_game');
      if (g === 'words' || g === 'fruits' || g === 'cards' || g === 'neon') return g;
    } catch (_) {}
    return 'words';
  }

  function loadTankColor() {
    try {
      const idx = Number(localStorage.getItem('tam_tank_color'));
      if (Number.isInteger(idx) && idx >= 0 && idx < TANK_PREVIEW_PALETTE.length) return idx;
    } catch (_) {}
    return 0;
  }

  function saveTankColor(idx) {
    const clean = (Number.isInteger(idx) && idx >= 0 && idx < TANK_PREVIEW_PALETTE.length) ? idx : 0;
    state.tankColorIdx = clean;
    try { localStorage.setItem('tam_tank_color', String(clean)); } catch (_) {}
    syncTankPreviewUI();
  }

  function loadProfileStats() {
    try {
      const xp = Math.max(0, Number(localStorage.getItem('tam_profile_xp')) || 120);
      const wins = Math.max(0, Number(localStorage.getItem('tam_profile_wins')) || 0);
      return { xp, wins };
    } catch (_) {
      return { xp: 120, wins: 0 };
    }
  }

  function addProfileProgress(xpGain, won = false) {
    const cur = loadProfileStats();
    const nextXp = cur.xp + Math.max(0, Number(xpGain) || 0);
    const nextWins = cur.wins + (won ? 1 : 0);
    try {
      localStorage.setItem('tam_profile_xp', String(nextXp));
      localStorage.setItem('tam_profile_wins', String(nextWins));
    } catch (_) {}
    syncProfileStatsUI();
  }

  function syncProfileStatsUI() {
    const { xp, wins } = loadProfileStats();
    const xpPerLevel = 150;
    const level = Math.floor(xp / xpPerLevel) + 1;
    const pct = Math.max(8, Math.min(100, Math.round(((xp % xpPerLevel) / xpPerLevel) * 100)));
    const lvlEl = $('profileLevelText');
    const fillEl = $('profileXpFill');
    const winsEl = $('profileWinsCount');
    if (lvlEl) lvlEl.textContent = state.lang === 'ar' ? `المستوى ${level}` : `LVL ${level}`;
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (winsEl) winsEl.textContent = String(wins);
  }

  function syncTankPreviewUI() {
    const pal = TANK_PREVIEW_PALETTE[state.tankColorIdx] || TANK_PREVIEW_PALETTE[0];
    const timg = $('tankPreviewImg');
    if (timg) { const f = TANK_PREVIEW_FILES[state.tankColorIdx] || TANK_PREVIEW_FILES[0]; if (!timg.src.endsWith(f)) timg.src = `img/${f}`; timg.style.filter = 'drop-shadow(0 6px 10px rgba(0,0,0,.48))'; }
    document.querySelectorAll('#soloTankColorGroup .tank-swatch').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.tcolor) === state.tankColorIdx);
    });
  }

  const state = {
    ws: null,
    wsTargetUrl: null,
    connected: false,
    lang: 'ar',
    hapticsEnabled: loadHapticsPref(),
    selectedGame: loadSelectedGame(),
    tankColorIdx: loadTankColor(),
    homePane: 'menu',
    lanInfo: null,
    discoveredRooms: [],
    session: loadSession(),
    serverOffsetMs: 0,
    room: null,
    me: null,
    myHand: [],
    selectedCardId: null,
    pendingJokerSlot: null,
    pendingWildCardId: null,
    lastEventId: null,
    lastTickSecond: null,
    timerRaf: null,
    pendingAction: null,
    afterNameCallback: null,
    qrCacheCode: null,
    drag: null,
    freezeHintDismissed: false
  };

  const $ = (id) => document.getElementById(id);
  const viewHome = $('viewHome');
  const viewLobby = $('viewLobby');
  const viewGame = $('viewGame');

  function loadSession() {
    try {
      const raw = sessionStorage.getItem('tam_session');
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(sess) {
    state.session = sess;
    try {
      if (sess) sessionStorage.setItem('tam_session', JSON.stringify(sess));
      else sessionStorage.removeItem('tam_session');
    } catch (_) {}
  }

  function loadHapticsPref() {
    try {
      const v = localStorage.getItem('tam_haptics');
      return v === null ? true : v === '1';
    } catch (_) {
      return true;
    }
  }

  function saveHapticsPref(enabled) {
    state.hapticsEnabled = Boolean(enabled);
    try { localStorage.setItem('tam_haptics', enabled ? '1' : '0'); } catch (_) {}
  }

  function saveNickname(name) {
    const clean = String(name || '').trim().slice(0, 18);
    try { localStorage.setItem('tam_nickname', clean); } catch (_) {}
    syncProfileNameUI(clean);
    return clean;
  }

  function loadNickname() {
    try { return (localStorage.getItem('tam_nickname') || '').trim(); } catch (_) { return ''; }
  }

  function syncProfileNameUI(name) {
    const clean = (name || '').trim();
    const initial = clean ? [...clean][0] : '؟';
    const pill = $('btnOpenNameEdit');
    const avatar = $('profileAvatar');
    const settingsAvatar = $('settingsAvatar');
    const display = $('profileNameDisplay');
    const settingsInput = $('inputPlayerName');

    if (display) {
      display.textContent = clean || (state.lang === 'ar' ? 'اكتب اسمك' : 'Set Name');
    }
    if (avatar && !avatar.classList.contains('has-img')) avatar.textContent = initial;
    if (settingsAvatar) settingsAvatar.textContent = initial;
    if (pill) pill.classList.toggle('needs-name', !clean);
    if (settingsInput && document.activeElement !== settingsInput) {
      settingsInput.value = clean;
    }
    syncProfileStatsUI();
  }

  function ensurePlayerName(onReady) {
    const current = loadNickname();
    if (current) {
      onReady(current);
      return;
    }
    openNameModal(onReady);
  }

  function openNameModal(onAfterSave = null) {
    state.afterNameCallback = onAfterSave;
    const inp = $('inputModalName');
    inp.value = loadNickname();
    $('nameModal').hidden = false;
    setTimeout(() => {
      inp.focus();
      inp.select();
    }, 60);
  }

  function closeNameModal() {
    $('nameModal').hidden = true;
    state.afterNameCallback = null;
  }

  function vibrate(pattern) {
    if (!state.hapticsEnabled) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (_) {}
  }

  function showToast(msg, isError = false) {
    const stack = $('toastStack');
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' error' : '');
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  let cardsAlertTimer = null;
  function showCardsAlert(msg, isDanger = false) {
    const el = $('cardsAlertPill');
    if (!el) { showToast(msg, isDanger); return; }
    el.textContent = msg;
    el.className = 'cards-alert-pill' + (isDanger ? ' danger' : '');
    el.hidden = false;
    if (cardsAlertTimer) clearTimeout(cardsAlertTimer);
    cardsAlertTimer = setTimeout(() => {
      el.hidden = true;
      cardsAlertTimer = null;
    }, 3200);
  }

  // ==========================================================================
  // SPLASH SCREEN (Skipped automatically inside Android APK via ?native=1)
  // ==========================================================================
  function initSplashScreen() {
    const splash = $('splashScreen');
    if (!splash) return;
    const params = new URLSearchParams(location.search);
    if (params.get('native') === '1') {
      splash.remove();
      return;
    }
    setTimeout(() => {
      splash.classList.add('is-hidden');
      setTimeout(() => splash.remove(), 480);
    }, 900);
  }

  // ==========================================================================
  // WEBSOCKET CONNECTION (Local Server + Cross-Phone Remote LAN Host)
  // ==========================================================================
  let reconnectTimer = null;

  function connectWS(targetUrl = null, onOpenAction = null) {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    const desiredUrl = targetUrl || state.wsTargetUrl || getLocalWsUrl();
    const isRemote = desiredUrl !== getLocalWsUrl();
    state.wsTargetUrl = isRemote ? desiredUrl : null;

    if (onOpenAction) {
      state.pendingAction = onOpenAction;
    }

    if (state.ws) {
      state.ws._intentionalClose = true;
      try { state.ws.close(); } catch (_) {}
      state.ws = null;
    }

    let ws;
    try {
      ws = new WebSocket(desiredUrl);
    } catch (_) {
      handleRemoteConnectFail(isRemote);
      return;
    }
    state.ws = ws;

    let remoteFailTimeout = null;
    if (isRemote) {
      remoteFailTimeout = setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          ws._intentionalClose = true;
          try { ws.close(); } catch (_) {}
          handleRemoteConnectFail(true);
        }
      }, 4500);
    }

    ws.addEventListener('open', () => {
      if (remoteFailTimeout) clearTimeout(remoteFailTimeout);
      if (state.ws !== ws) return;
      state.connected = true;

      if (state.pendingAction) {
        const act = state.pendingAction;
        state.pendingAction = null;
        send(act);
      } else if (state.session && state.session.roomCode && state.session.token && (state.session.wsUrl || null) === state.wsTargetUrl) {
        send({
          type: 'join_room',
          roomCode: state.session.roomCode,
          name: loadNickname(),
          token: state.session.token
        });
      } else {
        send({ type: 'list_rooms' });
      }
    });

    ws.addEventListener('message', (ev) => {
      if (state.ws !== ws) return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      handleServerMessage(msg);
    });

    ws.addEventListener('error', () => {
      if (remoteFailTimeout) clearTimeout(remoteFailTimeout);
    });

    ws.addEventListener('close', () => {
      if (remoteFailTimeout) clearTimeout(remoteFailTimeout);
      if (ws._intentionalClose) return;
      if (state.ws !== ws) return;
      state.connected = false;

      if (isRemote && !state.room) {
        handleRemoteConnectFail(true);
        return;
      }

      reconnectTimer = setTimeout(() => {
        connectWS(state.wsTargetUrl);
      }, 1500);
    });
  }

  function handleRemoteConnectFail(isRemote) {
    if (!isRemote) return;
    state.pendingAction = null;
    state.wsTargetUrl = null;
    showToast(
      state.lang === 'ar'
        ? 'تعذر الاتصال بهاتف المضيف — تأكد من نفس الشبكة'
        : 'Could not reach host phone',
      true
    );
    connectWS(null);
  }

  function connectToHostAndJoin(wsUrl, roomCode, name) {
    const localUrl = getLocalWsUrl();
    const target = wsUrl && wsUrl !== localUrl ? wsUrl : null;
    const joinPayload = { type: 'join_room', roomCode, name };

    if (target === state.wsTargetUrl && state.ws && state.ws.readyState === WebSocket.OPEN) {
      send(joinPayload);
    } else {
      connectWS(target, joinPayload);
    }
  }

  function parseHostToWsUrl(rawHost) {
    let clean = String(rawHost || '').trim();
    if (!clean) return null;
    clean = clean.replace(/^https?:\/\//i, '').replace(/^wss?:\/\//i, '').replace(/\/.*$/, '');
    if (!clean) return null;
    if (!clean.includes(':')) clean += ':3000';
    return `ws://${clean}`;
  }

  function send(obj) {
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(JSON.stringify(obj));
    } else {
      state.pendingAction = obj;
    }
  }

  function leaveCurrentRoom() {
    send({ type: 'leave_room' });
    saveSession(null);
    state.room = null;
    state.me = null;
    state.selectedCardId = null;
    cleanupDrag();
    if (state.wsTargetUrl) {
      state.wsTargetUrl = null;
      connectWS(null);
    }
    render();
    fetchLanInfo();
  }

  // ==========================================================================
  // HOME NAVIGATION
  // ==========================================================================
  function switchHomePane(paneName) {
    state.homePane = paneName;
    if (viewHome) viewHome.dataset.pane = paneName;
    document.querySelectorAll('.home-tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.dataset.tab === paneName);
    });
    if (paneName === 'join') {
      fetchLanInfo();
    }
  }

  // ==========================================================================
  // LAN DISCOVERY & ROOMS
  // ==========================================================================
  function updateLanInfoUI(data) {
    state.lanInfo = data;
    const primary = data.lanUrls && data.lanUrls.length > 0 ? data.lanUrls[0] : location.origin;
    const ipDisplay = $('lanIpDisplay');
    if (ipDisplay) {
      ipDisplay.textContent = primary.replace(/^https?:\/\//, '');
    }

    const gwBtn = $('btnUseHotspotIp');
    const gwLabel = $('hotspotBtnLabel');
    if (gwBtn && gwLabel) {
      if (data.gatewayIp) {
        gwBtn.hidden = false;
        gwBtn.dataset.gw = data.gatewayIp;
        gwLabel.textContent = data.gatewayIp;
      } else {
        gwBtn.hidden = true;
      }
    }

    const merged = [];
    const seen = new Set();
    const localRooms = Array.isArray(data.rooms) ? data.rooms : [];
    const remoteRooms = Array.isArray(data.remoteRooms) ? data.remoteRooms : [];

    for (const r of remoteRooms) {
      const key = `${r.code}@${r.hostIp || 'remote'}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push({ ...r, isRemote: true });
    }
    for (const r of localRooms) {
      const key = `${r.code}@local`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push({ ...r, isRemote: false });
    }

    state.discoveredRooms = merged;

    const badge = $('menuRoomsBadge');
    if (badge) {
      const openCount = merged.filter(r => r.phase === 'lobby').length;
      badge.hidden = openCount === 0;
      badge.textContent = String(openCount);
    }

    renderOpenRooms(merged);
  }

  function fetchLanInfo() {
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      send({ type: 'list_rooms' });
    } else if (state.lanInfo) {
      updateLanInfoUI(state.lanInfo);
    }
  }

  function renderOpenRooms(rooms) {
    const container = $('openRoomsList');
    if (!container) return;
    if (!rooms || rooms.length === 0) {
      container.innerHTML = `<div class="empty-rooms">${I18N[state.lang].noRoomsYet}</div>`;
      return;
    }
    container.innerHTML = '';
    for (const r of rooms) {
      const row = document.createElement('div');
      row.className = 'room-row' + (r.isRemote ? ' is-remote' : '');
      const inLobby = r.phase === 'lobby';
      const statusText = inLobby
        ? (state.lang === 'ar' ? 'مفتوحة' : 'Open')
        : (state.lang === 'ar' ? 'قيد اللعب' : 'Playing');
      const hostTag = r.isRemote && r.hostIp
        ? `<span class="remote-host-tag">${escapeHtml(r.hostIp)}</span>`
        : '';
      const gMeta = GAME_META[r.gameType || r.settings?.gameType || 'words'] || GAME_META.words;
      const gTag = `<span class="game-type-badge">${gMeta.icon} ${gMeta.label}</span>`;

      row.innerHTML = `
        <div class="room-row-info">
          <div class="room-row-title">
            <span class="room-code-chip">${escapeHtml(r.code)}</span>
            <span>${escapeHtml(r.hostName)}</span>
            ${gTag}
            ${hostTag}
          </div>
          <div class="room-row-meta">${r.playerCount}/${r.maxPlayers} • ${statusText}</div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" ${inLobby ? '' : 'disabled'}>
          ${state.lang === 'ar' ? 'انضمام' : 'Join'}
        </button>
      `;
      const btn = row.querySelector('button');
      if (inLobby) {
        btn.addEventListener('click', () => {
          ensurePlayerName((name) => {
            connectToHostAndJoin(r.isRemote ? r.wsUrl : null, r.code, name);
          });
        });
      }
      container.appendChild(row);
    }
  }

  // ==========================================================================
  // SERVER MESSAGE HANDLER
  // ==========================================================================
  function handleServerMessage(msg) {
    if (msg.type === 'lan_info') {
      updateLanInfoUI(msg);
      return;
    }

    if (msg.type === 'qr_svg') {
      state.qrCacheCode = msg.roomCode;
      $('lobbyQrBox').innerHTML = msg.svg;
      if (msg.joinUrl) $('lobbyShareUrl').textContent = msg.joinUrl;
      return;
    }

    if (msg.type === 'rooms_list') {
      renderOpenRooms(msg.rooms || []);
      return;
    }

    if (msg.type === 'neon_state') {
      if (window._neonInstance) window._neonInstance.applySnapshot(msg.snapshot);
      return;
    }
    if (msg.type === 'neon_input') {
      if (window._neonInstance) window._neonInstance.applyRemoteInput(msg.playerId, msg.input);
      return;
    }
    if (msg.type === 'neon_perk') {
      if (window._neonInstance) window._neonInstance.pickPerk(msg.playerId, msg.perkId);
      return;
    }

    if (msg.type === 'session') {
      saveSession({
        roomCode: msg.roomCode,
        playerId: msg.playerId,
        token: msg.token,
        wsUrl: state.wsTargetUrl || null
      });
      return;
    }

    if (msg.type === 'kicked') {
      saveSession(null);
      state.room = null;
      state.me = null;
      showToast(msg.message || 'تم إخراجك من الغرفة', true);
      if (state.wsTargetUrl) {
        state.wsTargetUrl = null;
        connectWS(null);
      }
      render();
      fetchLanInfo();
      return;
    }

    if (msg.type === 'error') {
      window.soundFX.errorShake();
      vibrate([25, 35, 25]);
      const text = state.lang === 'en' && msg.messageEn ? msg.messageEn : msg.message;
      showToast(text, true);

      if (msg.messageEn === 'Room not found' && state.session) {
        saveSession(null);
      }

      // Animate exact slot rejection + card bouncing back into player's hand!
      if (!viewGame.hidden) {
        if (typeof msg.slot === 'number') {
          const slotEl = $(`slot${msg.slot}`);
          if (slotEl) {
            slotEl.classList.remove('rejected-flash');
            void slotEl.offsetWidth;
            slotEl.classList.add('rejected-flash');
            setTimeout(() => slotEl.classList.remove('rejected-flash'), 420);
          }
        } else {
          const slotsEl = $('centerSlots');
          if (slotsEl) {
            slotsEl.classList.remove('shake');
            void slotsEl.offsetWidth;
            slotsEl.classList.add('shake');
          }
        }
        if (msg.cardId) {
          const cardEl = document.querySelector(`.letter-card[data-card-id="${CSS.escape(msg.cardId)}"]`);
          if (cardEl) {
            cardEl.classList.remove('card-returned');
            void cardEl.offsetWidth;
            cardEl.classList.add('card-returned');
            setTimeout(() => cardEl.classList.remove('card-returned'), 500);
          }
        }
      }
      return;
    }

    if (msg.type === 'state') {
      state.serverOffsetMs = msg.serverNow - Date.now();
      const prevPhase = state.room?.phase;
      state.room = msg.room;
      state.me = msg.me;
      state.myHand = msg.myHand || [];

      if (state.selectedCardId && !state.myHand.some(c => c.id === state.selectedCardId)) {
        state.selectedCardId = null;
      }

      const prevTurnId = state.lastTurnPlayerId;
      const newTurnId = state.room.currentTurnPlayerId;
      state.lastTurnPlayerId = newTurnId;

      const ev = state.room.lastEvent;
      if (ev && ev.id !== state.lastEventId) {
        state.lastEventId = ev.id;
        const gType = state.room.gameType || state.room.settings?.gameType || 'words';
        const txt = ev.text || '';
        if (state.room.phase === 'playing' && gType === 'cards' && txt) {
          if (txt.includes('ورقتين')) {
            window.soundFX?.drawPenalty?.();
            showCardsAlert(txt, true);
          } else if (txt.includes('مرّر الدور') || txt.includes('تخطي')) {
            window.soundFX?.skipPass?.();
            showCardsAlert(txt, false);
          } else if (txt.includes('غيّر النوع')) {
            window.soundFX?.wildSuit?.();
            showCardsAlert(txt, false);
          } else if (ev.kind === 'timeout') {
            window.soundFX?.timeoutBuzzer?.();
            showCardsAlert(txt, true);
          } else if (txt.includes('تلقائياً')) {
            window.soundFX?.autoDraw?.();
            showCardsAlert(txt, false);
          } else {
            triggerEventSound(ev.kind);
          }
        } else if (state.room.phase === 'playing' && gType === 'fruits' && txt) {
          if (ev.kind === 'timeout') {
            window.soundFX?.timeoutBuzzer?.();
            showToast(txt, true);
          } else {
            triggerEventSound(ev.kind);
          }
        } else {
          triggerEventSound(ev.kind);
        }
      }

      if (
        state.room.phase === 'playing' &&
        newTurnId === state.me?.id &&
        prevTurnId !== newTurnId &&
        prevTurnId !== undefined
      ) {
        window.soundFX?.yourTurn?.();
        vibrate(18);
      }

      if (state.room.challenge || state.room.currentTurnPlayerId !== state.me?.id) {
        closeJokerModal();
        cleanupDrag();
      }

      if (prevPhase !== 'playing' && state.room.phase === 'playing') {
        state.lastTickSecond = null;
      }

      render();
    }
  }

  function triggerEventSound(kind) {
    switch (kind) {
      case 'card_staged': window.soundFX.cardPlace(); break;
      case 'word_locked': window.soundFX.buzzerSlap(); break;
      case 'timeout': window.soundFX.timeoutBuzzer(); break;
      case 'challenge_started':
      case 'challenge_instant': window.soundFX.challengeWhistle(); break;
      case 'challenge_rejected': window.soundFX.errorShake(); break;
      case 'round_won': {
        window.soundFX.winFanfare();
        const winnerId = state.room?.roundResult?.winnerId;
        const won = Boolean(winnerId && state.me?.id && winnerId === state.me.id);
        addProfileProgress(won ? 65 : 25, won);
        break;
      }
      default: break;
    }
  }

  // ==========================================================================
  // MAIN RENDER ROUTER (Frameless — Zero Navbar, Zero Bottom Bar)
  // ==========================================================================
  let neonBannerTimer = null;

  function setNeonFullscreen(enabled) {
    document.body.classList.toggle('neon-fullscreen', Boolean(enabled));
    try {
      if (window.AndroidApp && typeof window.AndroidApp.setFullscreenLandscape === 'function') {
        window.AndroidApp.setFullscreenLandscape(Boolean(enabled));
      } else if (enabled) {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
      } else {
        if (screen.orientation && screen.orientation.unlock) {
          try { screen.orientation.unlock(); } catch (_) {}
        }
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      }
    } catch (_) {}

    if (enabled) {
      [120, 340, 680].forEach(ms => {
        setTimeout(() => { window._neonInstance?.resize?.(); }, ms);
      });
    }
  }

  function stopNeonIfRunning() {
    if (window._neonInstance) {
      window._neonInstance.destroy();
      window._neonInstance = null;
    }
    setNeonFullscreen(false);
    const pm = $('perkDraftModal');
    if (pm) pm.hidden = true;
    const pauseM = $('neonPauseModal');
    if (pauseM) pauseM.hidden = true;
    const bn = $('neonPickupBanner');
    if (bn) bn.hidden = true;
    const rp = $('neonRespawnPill');
    if (rp) rp.hidden = true;
  }

  function render() {
    if (!state.room) {
      stopNeonIfRunning();
      viewHome.hidden = false;
      viewLobby.hidden = true;
      viewGame.hidden = true;
      $('challengeModal').hidden = true;
      $('roundOverModal').hidden = true;
      stopTimerLoop();
      return;
    }

    if (state.room.phase === 'lobby') {
      stopNeonIfRunning();
      viewHome.hidden = true;
      viewLobby.hidden = false;
      viewGame.hidden = true;
      $('challengeModal').hidden = true;
      $('roundOverModal').hidden = true;
      stopTimerLoop();
      renderLobby();
    } else {
      viewHome.hidden = true;
      viewLobby.hidden = true;
      viewGame.hidden = false;
      renderGameTable();
      startTimerLoop();
    }
  }

  // ==========================================================================
  // RENDER LOBBY
  // ==========================================================================
  function renderLobby() {
    const room = state.room;
    const isHost = state.me?.isHost;
    const s = room.settings || {};
    const gType = room.gameType || s.gameType || 'words';
    const maxCap = (gType === 'cards' || gType === 'fruits') ? 4 : gType === 'neon' ? 8 : 6;
    const isNeonCtf = gType === 'neon' && s.neonMode === 'ctf';
    const isCardsLobby = gType === 'cards';
    const showTeams = isCardsLobby || isNeonCtf;

    $('lobbyRoomCode').textContent = room.code;
    $('lobbyCountPill').textContent = `${room.players.length}/${maxCap}`;

    const primaryBase = location.protocol === 'https:'
      ? location.origin
      : ((state.lanInfo?.lanUrls && state.lanInfo.lanUrls[0]) || location.origin);
    const shareUrl = `${primaryBase}/?room=${room.code}`;
    $('lobbyShareUrl').textContent = shareUrl;
    if (state.qrCacheCode !== room.code) {
      state.qrCacheCode = room.code;
      send({ type: 'get_qr', roomCode: room.code });
    }

    // Lobby step: host picks game first, then settings; guests go straight to the table
    if (state.lobbyStepRoom !== room.code) {
      state.lobbyStepRoom = room.code;
      state.lobbyStep = isHost ? 'pick' : 'setup';
    }
    if (!isHost) state.lobbyStep = 'setup';
    $('viewLobby')?.setAttribute('data-lstep', state.lobbyStep);
    renderGameSummary('lobbyGameSummary', gType, isHost);
    // 4-Game switcher directly inside Room Lobby
    $('lobbyGameSeg')?.querySelectorAll('.gb').forEach(b => {
      b.classList.toggle('active', b.dataset.lgame === gType);
      b.disabled = !isHost;
    });

    // Quick Mode + Arena + Difficulty bar for Mini-Tanks 3D directly inside lobby!
    const quickBar = $('lobbyNeonQuickBar');
    if (quickBar) {
      quickBar.hidden = gType !== 'neon';
      if (gType === 'neon') {
        const modeVal = s.neonMode === 'ctf' ? 'ctf' : 'ffa';
        const diffVal = s.botDifficulty || 'normal';
        const arenaVal = s.neonArena !== undefined ? String(s.neonArena) : 'random';
        $('lobbyNeonModeSeg')?.querySelectorAll('.seg-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.lnmode === modeVal);
          b.disabled = !isHost;
        });
        $('lobbyNeonArenaSeg')?.querySelectorAll('.seg-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.lnarena === arenaVal);
          b.disabled = !isHost;
        });
        $('lobbyNeonDiffSeg')?.querySelectorAll('.seg-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.lndiff === diffVal);
          b.disabled = !isHost;
        });
      }
    }

    const list = $('lobbyPlayersList');
    list.innerHTML = '';
    room.players.forEach((p, idx) => {
      const card = document.createElement('div');
      card.className = 'seat-card';
      const avatarHtml = p.isBot ? SVG_BOT : escapeHtml([...p.name][0] || '؟');
      const isMe = p.id === state.me?.id;
      const badge = p.isHost
        ? (state.lang === 'ar' ? 'المضيف' : 'Host')
        : p.isBot
          ? (state.lang === 'ar' ? 'بوت' : 'Bot')
          : (isMe ? (state.lang === 'ar' ? 'أنت' : 'You') : '');

      const pTeam = p.team === 'B' ? 'B' : p.team === 'A' ? 'A' : (idx % 2 === 0 ? 'A' : 'B');
      const canEditTeam = showTeams && (isHost || isMe);
      const teamClass = isNeonCtf
        ? (pTeam === 'A' ? 'team-blue' : 'team-red')
        : (pTeam === 'A' ? 'team-a' : 'team-b');
      const teamLabel = isNeonCtf
        ? (pTeam === 'A' ? 'فريق أزرق' : 'فريق أحمر')
        : (pTeam === 'A' ? 'فريق أ' : 'فريق ب');
      const teamBtnHtml = showTeams
        ? `<button type="button" class="seat-team-btn ${teamClass}" ${canEditTeam ? '' : 'disabled'}>${teamLabel}</button>`
        : '';

      const rightAction = isMe
        ? `<button type="button" class="seat-edit-btn" title="${state.lang === 'ar' ? 'تعديل الاسم' : 'Rename'}">${SVG_PENCIL}</button>`
        : (isHost && !p.isHost ? `<button type="button" class="seat-remove" title="إزالة">×</button>` : '');

      card.innerHTML = `
        <div class="seat-left">
          <div class="avatar-dot" style="background:${p.color}">${avatarHtml}</div>
          <div style="min-width:0">
            <div class="seat-name">${escapeHtml(p.name)}</div>
            ${badge ? `<span class="seat-badge">${badge}</span>` : ''}
          </div>
        </div>
        <div class="seat-actions-group">
          ${teamBtnHtml}
          ${rightAction}
        </div>
      `;

      const teamBtn = card.querySelector('.seat-team-btn');
      if (teamBtn && canEditTeam) {
        teamBtn.addEventListener('click', () => {
          const nextTeam = pTeam === 'A' ? 'B' : 'A';
          send({ type: 'set_player_team', playerId: p.id, team: nextTeam });
        });
      }

      const editBtn = card.querySelector('.seat-edit-btn');
      if (editBtn) {
        editBtn.addEventListener('click', () => {
          openNameModal((newName) => {
            send({ type: 'rename_player', name: newName });
          });
        });
      }
      const rm = card.querySelector('.seat-remove');
      if (rm) {
        rm.addEventListener('click', () => send({ type: 'remove_player', playerId: p.id }));
      }
      list.appendChild(card);
    });

    $('lobbyHostControls').hidden = !isHost;
    $('waitingHostNote').hidden = isHost;
    $('btnAddBot').disabled = room.players.length >= maxCap;
    $('btnStartRound').disabled = room.players.length < 2;

    $('setGameType').value = gType;
    if ($('setNeonMode')) $('setNeonMode').value = s.neonMode === 'ctf' ? 'ctf' : 'ffa';
    if ($('setNeonArena')) $('setNeonArena').value = s.neonArena !== undefined ? String(s.neonArena) : 'random';
    if ($('setBotDifficulty')) $('setBotDifficulty').value = s.botDifficulty || 'normal';
    $('setCardsPerPlayer').value = String(s.cardsPerPlayer);
    $('setTurnSeconds').value = String(s.turnSeconds);
    $('setJokerCount').value = String(s.jokerCount);
    $('setValidationMode').value = s.validationMode || 'classic';
    $('setSpecialCards').value = s.specialCards !== false ? 'true' : 'false';

    if ($('settingNeonModeRow')) $('settingNeonModeRow').hidden = gType !== 'neon';
    if ($('settingNeonArenaRow')) $('settingNeonArenaRow').hidden = gType !== 'neon';
    if ($('settingBotDifficultyRow')) $('settingBotDifficultyRow').hidden = gType !== 'neon';
    $('settingCardsRow').hidden = gType === 'fruits' || gType === 'neon';
    $('settingTimerRow').hidden = gType === 'fruits' || gType === 'neon';
    $('settingJokersRow').hidden = gType !== 'words';
    $('settingValidationRow').hidden = gType !== 'words';
    $('settingSpecialRow').hidden = gType !== 'cards';

    for (const el of $('settingsControls').querySelectorAll('select, input')) {
      el.disabled = !isHost;
    }
  }

  // ==========================================================================
  // RENDER ACTIVE GAME TABLE (Words • 4 Fruits • Matching Cards)
  // ==========================================================================
  function renderGameTable() {
    const room = state.room;
    const gType = room.gameType || room.settings?.gameType || 'words';
    const isMyTurn = room.phase === 'playing' && room.currentTurnPlayerId === state.me?.id && !room.challenge;

    // Toggle active game arena
    $('wordsArena').hidden = gType !== 'words';
    $('fruitsArena').hidden = gType !== 'fruits';
    $('cardsArena').hidden = gType !== 'cards';
    const neonArenaEl = $('neonArena');
    if (neonArenaEl) neonArenaEl.hidden = gType !== 'neon';

    if (gType !== 'neon') {
      stopNeonIfRunning();
    }

    if (gType === 'neon') {
      const cdOverlay = $('countdownOverlay');
      if (cdOverlay) cdOverlay.hidden = true;
      startNeonGame(room);
      return;
    }

    // 1. Players Strip (Timer appears directly on the Active Turn Player!)
    const bar = $('tablePlayersBar');
    bar.innerHTML = '';
    for (const p of room.players) {
      const pill = document.createElement('div');
      const active = room.currentTurnPlayerId === p.id && room.phase === 'playing';
      pill.className = 'player-pill' + (active ? ' is-active' : '') + (!p.connected ? ' is-disconnected' : '');
      const avatarHtml = p.isBot ? SVG_BOT : escapeHtml([...p.name][0] || '؟');
      const youTag = p.id === state.me?.id ? (state.lang === 'ar' ? ' (أنت)' : ' (You)') : '';
      const teamTag = p.team
        ? `<span class="team-badge ${p.team === 'A' ? 'team-a' : 'team-b'}">${p.team === 'A' ? 'أ' : 'ب'}</span>`
        : '';

      const subHtml = active
        ? `<div class="pill-timer" id="activePlayerTimer">${SVG_CLOCK}<span id="activePlayerTimerText">${gType === 'fruits' ? 10 : room.settings.turnSeconds}s</span></div>`
        : '';

      pill.innerHTML = `
        <div class="avatar-dot" style="background:${p.color}">${avatarHtml}</div>
        <div class="pill-info">
          <div class="pill-name">${escapeHtml(p.name)}${youTag}${teamTag}</div>
          ${subHtml}
        </div>
        <div class="pill-cards-count ${p.cardCount <= 2 ? 'low' : ''}">${p.cardCount}</div>
      `;
      bar.appendChild(pill);
    }

    // 2. Event ticker & Reserve count
    const ticker = $('eventTicker');
    const ev = room.lastEvent;
    ticker.textContent = ev ? ev.text : '';
    ticker.className = 'event-ticker';
    if (ev && ['timeout', 'challenge_rejected', 'challenge_started'].includes(ev.kind)) {
      ticker.classList.add('danger');
    } else if (ev && ['word_locked', 'round_won', 'challenge_accepted'].includes(ev.kind)) {
      ticker.classList.add('highlight');
    }
    $('reserveCount').textContent = String(gType === 'fruits' ? (room.fruitsState?.reserveCount ?? room.reserveCount ?? 0) : room.reserveCount);

    // Dispatch mini-games
    if (gType === 'fruits') {
      renderFruitsTable(room, isMyTurn);
      const cdOverlay = $('countdownOverlay');
      if (room.phase === 'countdown') {
        cdOverlay.hidden = false;
        $('countdownWord').textContent = '🍉 4 فواكه';
      } else {
        cdOverlay.hidden = true;
      }
      renderRoundOverModal();
      return;
    }

    if (gType === 'cards') {
      renderCardsTable(room, isMyTurn);
      const cdOverlay = $('countdownOverlay');
      if (room.phase === 'countdown') {
        cdOverlay.hidden = false;
        $('countdownWord').textContent = '🃏 كوتشينة';
      } else {
        cdOverlay.hidden = true;
      }
      renderRoundOverModal();
      return;
    }

    // 3. Center Active-Turn Timer Pill (Always reserved in layout so letters NEVER jump!)
    $('myTurnTimerPill').classList.toggle('is-hidden-turn', !isMyTurn);

    // 4. Center 3-Letter Word & Slots
    const displayedWord = room.currentWord;
    const chars = [...(displayedWord || '   ')];
    $('connectedWordRibbon').textContent = displayedWord;

    const selectedCard = getSelectedCard();
    const canDrop = isMyTurn && Boolean(selectedCard);

    for (let i = 0; i < 3; i++) {
      const slotBtn = $(`slot${i}`);
      const letterSpan = $(`slotLetter${i}`);
      letterSpan.textContent = chars[i] || '';
      slotBtn.classList.toggle('can-drop', canDrop);
      slotBtn.disabled = !canDrop;
    }

    updatePreviewHint(null);

    // 5. Pass Turn (+1) & Challenge button (always available for any unchallenged opponent word!)
    $('btnPassTurn').hidden = !isMyTurn;

    const lm = room.lastMove;
    const canChallenge =
      room.phase === 'playing' &&
      !room.challenge &&
      Boolean(lm) &&
      !lm.challenged &&
      lm.playerId !== state.me?.id;
    $('btnChallenge').hidden = !canChallenge;
    if (canChallenge) {
      $('challengeBtnText').textContent =
        state.lang === 'ar'
          ? `اعتراض "${lm.word}"`
          : `Challenge "${lm.word}"`;
    }

    // 6. Compact Horizontal History Strip
    const histEl = $('wordHistoryList');
    histEl.innerHTML = '';
    const revHistory = [...(room.recentHistory || [])].reverse();
    revHistory.forEach((h, idx) => {
      const li = document.createElement('li');
      li.className = 'history-item' + (idx === 0 ? ' latest' : '');
      const star = h.isJoker ? `<span class="history-flag">★</span>` : '';
      li.innerHTML = `
        <span class="history-word">${escapeHtml(h.word)}${star}</span>
        <span class="history-player">${escapeHtml(h.playerName)}</span>
      `;
      histEl.appendChild(li);
    });

    // 7. Player Hand Tray (Single-Letter Cards + Pointer Drag & Drop)
    const handTray = $('handTray');
    handTray.classList.toggle('my-turn', isMyTurn);
    $('handCountTitle').textContent =
      state.lang === 'ar'
        ? `أوراقك (${state.myHand.length})`
        : `Your Hand (${state.myHand.length})`;

    renderHandCards(isMyTurn);

    // 8. Countdown overlay
    const cdOverlay = $('countdownOverlay');
    if (room.phase === 'countdown') {
      cdOverlay.hidden = false;
      $('countdownWord').textContent = room.currentWord;
    } else {
      cdOverlay.hidden = true;
    }

    renderChallengeModal();
    renderRoundOverModal();
  }

  // ==========================================================================
  // RENDER 4 FRUITS ARENA (4 فواكه)
  // ==========================================================================
  function renderFruitsTable(room, isMyTurn) {
    const hand = state.myHand || [];
    const counts = {};
    let bestFruit = null;
    let bestCount = 0;
    for (const c of hand) {
      counts[c.fruitId] = (counts[c.fruitId] || 0) + 1;
      if (counts[c.fruitId] > bestCount) {
        bestCount = counts[c.fruitId];
        bestFruit = c;
      }
    }

    // Fixed-position 10s turn timer pill
    $('fruitsTurnTimerPill').classList.toggle('is-hidden-turn', !isMyTurn);

    $('fruitsBestEmoji').textContent = bestFruit ? bestFruit.emoji : '🍉';
    $('fruitsBestCount').textContent = `${bestCount} / 4`;
    $('fruitsHandTitle').textContent = `فواكهك (${hand.length})`;

    const claimBtn = $('btnFruitsClaim');
    const canClaim = room.phase === 'playing' && bestCount >= 4;
    claimBtn.disabled = !canClaim;
    claimBtn.classList.toggle('ready', canClaim);

    // Hide meaningless meta stats (types / hidden / pass count)
    const metaEl = $('fruitsPassMeta');
    if (canClaim) {
      metaEl.hidden = false;
      metaEl.textContent = '🎉 اضغط زر "تم! 4 متشابهة" فوراً!';
    } else {
      metaEl.hidden = true;
      metaEl.textContent = '';
    }

    const grid = $('fruitsHandGrid');
    grid.innerHTML = '';
    for (const card of hand) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isPair = (counts[card.fruitId] || 0) >= 2;
      btn.className = 'fruit-card' + (isPair ? ' is-pair' : '');
      btn.style.background = card.bg || '#fffdf7';
      btn.style.color = card.color || '#1b2421';
      btn.disabled = !isMyTurn;
      btn.innerHTML = `
        <span class="fc-emoji">${card.emoji}</span>
        <span class="fc-name">${escapeHtml(card.name)}</span>
        <span class="fc-pass-tag">${isMyTurn ? 'مرّر ←' : ''}</span>
      `;
      btn.addEventListener('click', () => {
        if (!isMyTurn) return;
        vibrate(14);
        window.soundFX?.cardTap?.();
        send({ type: 'fruits_pass', cardId: card.id });
      });
      grid.appendChild(btn);
    }
  }

  // ==========================================================================
  // RENDER MATCHING CARDS ARENA (كوتشينة المطابقة)
  // ==========================================================================
  const JOKER_CARD_SVG = '<svg class="joker-svg" viewBox="0 0 64 64" width="38" height="38" aria-label="جوكر"><path d="M12 34c2-14 10-20 20-12 10-8 18-2 20 12-6-4-12-2-14 2h-12c-2-4-8-6-14-2z" fill="#7c3aed" stroke="#fbbf24" stroke-width="2.2" stroke-linejoin="round"/><path d="M32 22c-2-8-6-13-13-14 1 6 3 11 7 15" fill="#dc2626" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/><path d="M32 22c2-8 6-13 13-14-1 6-3 11-7 15" fill="#0d9488" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/><circle cx="17" cy="9" r="3.6" fill="#fde047" stroke="#92400e" stroke-width="1.2"/><circle cx="47" cy="9" r="3.6" fill="#fde047" stroke="#92400e" stroke-width="1.2"/><circle cx="32" cy="11" r="3.4" fill="#fde047" stroke="#92400e" stroke-width="1.2"/><circle cx="32" cy="39" r="11" fill="#fef3c7" stroke="#b45309" stroke-width="2"/><circle cx="28" cy="37" r="1.8" fill="#1e293b"/><circle cx="36" cy="37" r="1.8" fill="#1e293b"/><path d="M27 43c2.5 3.2 7.5 3.2 10 0" fill="none" stroke="#dc2626" stroke-width="2.2" stroke-linecap="round"/><path d="M18 51l7-4 7 6 7-6 7 4-4 8H22z" fill="#f59e0b" stroke="#78350f" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  const SUIT_META = {
    hearts:   { symbol: '♥', name: 'قلب',    isRed: true },
    diamonds: { symbol: '♦', name: 'ديناري', isRed: true },
    spades:   { symbol: '♠', name: 'بستوني', isRed: false },
    clubs:    { symbol: '♣', name: 'سباتي',  isRed: false }
  };

  function renderCardsTable(room, isMyTurn) {
    const cs = room.cardsState || {};
    const top = cs.topCard;
    const activeSuit = cs.activeSuit || (top && top.suit) || 'hearts';
    const activeRank = cs.activeRank || (top && top.rank) || '';
    const suitInfo = SUIT_META[activeSuit] || SUIT_META.hearts;

    // Render other players around the 4-sided card table relative to ME:
    // Bottom = Me, Right = next (+1), Top = opposite teammate (+2), Left = prev (+3)
    const players = room.players || [];
    const n = players.length;
    const myIdx = Math.max(0, players.findIndex(p => p.id === state.me?.id));

    const buildOppHtml = (p) => {
      if (!p) return '';
      const isTurn = room.phase === 'playing' && room.currentTurnPlayerId === p.id;
      const tBadge = p.team
        ? `<span class="team-badge ${p.team === 'A' ? 'team-a' : 'team-b'}">${p.team === 'A' ? 'أ' : 'ب'}</span>`
        : '';
      const cnt = Math.max(0, p.cardCount || 0);
      const backs = cnt >= 3
        ? '<span class="opp-card-back b1"></span><span class="opp-card-back b2"></span><span class="opp-card-back b3"></span>'
        : cnt === 2
          ? '<span class="opp-card-back b1"></span><span class="opp-card-back b3"></span>'
          : cnt === 1
            ? '<span class="opp-card-back b3"></span>'
            : '';
      return `
        <div class="opp-hand-slot${isTurn ? ' is-turn-glow' : ''}">
          <div class="opp-cards-stack">
            ${backs}
            <span class="opp-count-pill">${cnt}</span>
          </div>
          <div class="opp-name-line">${escapeHtml(p.name)}${tBadge}</div>
        </div>
      `;
    };

    const slotRight = $('oppSlotRight');
    const slotTop = $('oppSlotTop');
    const slotLeft = $('oppSlotLeft');
    if (slotRight) slotRight.innerHTML = n >= 2 ? buildOppHtml(players[(myIdx + 1) % n]) : '';
    if (slotTop)   slotTop.innerHTML   = n >= 3 ? buildOppHtml(players[(myIdx + 2) % n]) : '';
    if (slotLeft)  slotLeft.innerHTML  = n >= 4 ? buildOppHtml(players[(myIdx + 3) % n]) : '';

    // Highlight own hand tray softly with golden glow when it's your turn
    const cTray = document.querySelector('.cards-hand-tray');
    if (cTray) cTray.classList.toggle('my-turn', isMyTurn);

    // Timer pill (fixed position, zero jump)
    $('cardsTurnTimerPill').classList.toggle('is-hidden-turn', !isMyTurn);

    // Top card (for Wild 8, display the CHOSEN active suit so players are never tricked by the old suit!)
    const topEl = $('cardsTopCard');
    if (top) {
      const displayMeta = top.rank === '8' ? suitInfo : (SUIT_META[top.suit] || SUIT_META.hearts);
      topEl.className = 'playing-card playing-card-lg '
        + (displayMeta.isRed ? 'suit-red' : 'suit-dark')
        + (top.rank === '8' ? ' is-wild-top' : '');
      if (top.rank === '8') {
        $('topCardRank').innerHTML = JOKER_CARD_SVG;
      } else {
        $('topCardRank').textContent = top.rank;
      }
      $('topCardSuit').textContent = top.rank === '8' ? displayMeta.symbol : (top.symbol || displayMeta.symbol);
    }

    const suitPill = $('activeSuitPill');
    if (suitPill) {
      suitPill.className = 'active-suit-pill' + (suitInfo.isRed ? ' suit-red' : '');
      $('activeSuitSymbol').textContent = suitInfo.symbol;
      $('activeSuitName').textContent = suitInfo.name;
      $('cardsDirBadge').textContent = cs.direction === -1 ? '↺' : '↻';
    }

    // Draw deck
    const drawBtn = $('btnCardsDraw');
    drawBtn.disabled = !isMyTurn;
    $('cardsReserveBadge').textContent = String(room.reserveCount || 0);

    // Hand (no per-card playable highlight/dimming — players read & match cards themselves!)
    const hand = state.myHand || [];
    $('cardsHandTitle').textContent = `أوراقك (${hand.length})`;
    $('cardsHandTip').textContent = isMyTurn ? 'العب ورقة مطابقة أو اسحب' : 'انتظر دورك...';

    const grid = $('cardsHandGrid');
    grid.innerHTML = '';
    for (const card of hand) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const meta = SUIT_META[card.suit] || SUIT_META.hearts;
      btn.className = 'playing-card playing-card-sm '
        + (meta.isRed ? 'suit-red' : 'suit-dark')
        + (card.rank === '8' ? ' is-wild' : '');
      btn.disabled = !isMyTurn;

      let badge = '';
      if (card.rank === '8') badge = '<span class="pc-badge">جوكر</span>';
      else if (card.rank === '2') badge = '<span class="pc-badge">+2</span>';
      else if (card.rank === '3') badge = '<span class="pc-badge">+3</span>';
      else if (card.rank === '4') badge = '<span class="pc-badge">تمرير</span>';

      if (card.rank === '8') {
        btn.innerHTML = `
          <span class="pc-joker-art">${JOKER_CARD_SVG}</span>
          ${badge}
        `;
      } else {
        btn.innerHTML = `
          <span class="pc-rank">${escapeHtml(card.rank)}</span>
          <span class="pc-suit">${escapeHtml(card.symbol || meta.symbol)}</span>
          ${badge}
        `;
      }
      btn.addEventListener('click', () => {
        if (!isMyTurn) return;
        vibrate(14);
        window.soundFX?.cardTap?.();
        if (card.rank === '8') {
          state.pendingWildCardId = card.id;
          $('suitPickerModal').hidden = false;
        } else {
          send({ type: 'cards_play', cardId: card.id, chosenSuit: null });
        }
      });
      grid.appendChild(btn);
    }
  }

  // ==========================================================================
  // UNIFIED TOUCH + MOUSE POINTER DRAG & DROP
  // ==========================================================================
  function hitTestSlot(clientX, clientY) {
    const pad = 16;
    for (let i = 0; i < 3; i++) {
      const el = $(`slot${i}`);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (
        clientX >= rect.left - pad &&
        clientX <= rect.right + pad &&
        clientY >= rect.top - pad &&
        clientY <= rect.bottom + pad
      ) {
        return i;
      }
    }
    return null;
  }

  function cleanupDrag() {
    if (!state.drag) return;
    const d = state.drag;
    if (d.ghost) d.ghost.remove();
    if (d.sourceEl) d.sourceEl.classList.remove('is-dragging-source');
    for (let i = 0; i < 3; i++) {
      const s = $(`slot${i}`);
      if (s) s.classList.remove('drag-over');
    }
    state.drag = null;
    updatePreviewHint(null);
  }

  function beginCardPointer(e, card, sourceEl, isMyTurn) {
    if (e.button !== undefined && e.button !== 0) return;
    cleanupDrag();

    const canDragNow = isMyTurn && !state.room?.challenge;

    state.drag = {
      pointerId: e.pointerId,
      pointerType: e.pointerType || 'touch',
      card,
      sourceEl,
      canDrag: canDragNow,
      startX: e.clientX,
      startY: e.clientY,
      dragging: false,
      ghost: null,
      hoverSlot: null
    };

    try { sourceEl.setPointerCapture(e.pointerId); } catch (_) {}
  }

  function moveCardPointer(e) {
    const d = state.drag;
    if (!d || d.pointerId !== e.pointerId) return;

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const dist = Math.hypot(dx, dy);

    if (!d.dragging) {
      if (!d.canDrag || dist < 9) return;
      d.dragging = true;
      state.selectedCardId = d.card.id;
      d.sourceEl.classList.add('is-dragging-source');

      for (let i = 0; i < 3; i++) {
        const s = $(`slot${i}`);
        if (s) {
          s.classList.add('can-drop');
          s.disabled = false;
        }
      }

      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost' + (d.card.isJoker ? ' is-joker' : '');
      const letter = d.card.isJoker ? '★' : (d.card.letter || d.card.front || '');
      ghost.innerHTML = d.card.isJoker
        ? `<span class="card-main-letter">★</span><span class="card-joker-tag">${state.lang === 'ar' ? 'جوكر' : 'JOKER'}</span>`
        : `<span class="card-main-letter">${escapeHtml(letter)}</span>`;
      document.body.appendChild(ghost);
      d.ghost = ghost;
      window.soundFX.cardFlip();
      vibrate(10);
    }

    const liftY = d.pointerType === 'touch' ? 42 : 10;
    const gx = e.clientX - 35;
    const gy = e.clientY - 39 - liftY;
    if (d.ghost) {
      d.ghost.style.transform = `translate3d(${gx}px, ${gy}px, 0) scale(1.08) rotate(-3deg)`;
    }

    let hit = hitTestSlot(e.clientX, e.clientY - (d.pointerType === 'touch' ? 28 : 0));
    if (hit === null) hit = hitTestSlot(e.clientX, e.clientY);

    if (hit !== d.hoverSlot) {
      d.hoverSlot = hit;
      for (let i = 0; i < 3; i++) {
        const s = $(`slot${i}`);
        if (s) s.classList.toggle('drag-over', hit === i);
      }
      updatePreviewHint(hit, d.card);
      if (hit !== null) vibrate(8);
    }
  }

  function endCardPointer(e, canceled = false) {
    const d = state.drag;
    if (!d || d.pointerId !== e.pointerId) return;

    const wasDragging = d.dragging;
    const dropSlot = canceled ? null : d.hoverSlot;
    const card = d.card;

    try { d.sourceEl.releasePointerCapture(e.pointerId); } catch (_) {}
    cleanupDrag();

    if (canceled) {
      renderGameTable();
      return;
    }

    if (wasDragging) {
      if (dropSlot !== null) {
        state.selectedCardId = card.id;
        vibrate(16);
        playSelectedCardOnSlot(dropSlot);
      } else {
        renderGameTable();
      }
    } else {
      if (state.selectedCardId === card.id) {
        state.selectedCardId = null;
      } else {
        state.selectedCardId = card.id;
        window.soundFX.cardFlip();
      }
      renderGameTable();
    }
  }

  function renderHandCards(isMyTurn) {
    const container = $('handCards');
    container.innerHTML = '';

    for (const card of state.myHand) {
      const activeLetter = card.isJoker ? '★' : (card.letter || card.front || '');
      const isSelected = state.selectedCardId === card.id;

      const el = document.createElement('div');
      el.className = 'letter-card'
        + (card.isJoker ? ' is-joker' : '')
        + (isSelected ? ' is-selected' : '');
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.dataset.cardId = card.id;

      if (card.isJoker) {
        el.innerHTML = `
          <span class="card-main-letter">★</span>
          <span class="card-joker-tag">${state.lang === 'ar' ? 'جوكر' : 'JOKER'}</span>
        `;
      } else {
        el.innerHTML = `<span class="card-main-letter">${escapeHtml(activeLetter)}</span>`;
      }

      el.addEventListener('pointerdown', (e) => beginCardPointer(e, card, el, isMyTurn));
      el.addEventListener('pointermove', moveCardPointer);
      el.addEventListener('pointerup', (e) => endCardPointer(e, false));
      el.addEventListener('pointercancel', (e) => endCardPointer(e, true));

      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          state.selectedCardId = state.selectedCardId === card.id ? null : card.id;
          window.soundFX.cardFlip();
          renderGameTable();
        }
      });

      container.appendChild(el);
    }
  }

  function getSelectedCard() {
    if (!state.selectedCardId) return null;
    return state.myHand.find(c => c.id === state.selectedCardId) || null;
  }

  function updatePreviewHint(hoverSlot, explicitCard = null) {
    const hint = $('wordPreviewHint');
    const room = state.room;
    const card = explicitCard || getSelectedCard();

    if (!room || room.phase !== 'playing' || !card || hoverSlot === null) {
      hint.hidden = true;
      return;
    }

    const letter = card.isJoker ? '★' : (card.letter || card.front || '');
    if (card.isJoker) {
      hint.hidden = false;
      hint.className = 'word-preview-hint';
      hint.textContent = state.lang === 'ar' ? `★ اختر حرف الجوكر للخانة ${hoverSlot + 1}` : `★ Pick Joker letter`;
      return;
    }

    const chars = [...room.currentWord];
    if (chars[hoverSlot] === letter) {
      hint.hidden = false;
      hint.className = 'word-preview-hint invalid';
      hint.textContent = state.lang === 'ar' ? 'نفس الحرف' : 'Same letter';
      return;
    }

    chars[hoverSlot] = letter;
    const previewWord = chars.join('');
    hint.hidden = false;
    hint.className = 'word-preview-hint';
    hint.textContent = `${room.currentWord}  ←  ${previewWord}`;
  }

  function playSelectedCardOnSlot(slot) {
    const room = state.room;
    if (!room || room.phase !== 'playing' || room.challenge) return;
    if (room.currentTurnPlayerId !== state.me?.id) return;

    const card = getSelectedCard();
    if (!card) return;

    if (card.isJoker) {
      openJokerModal(slot);
      return;
    }

    send({
      type: 'stage_card',
      cardId: card.id,
      slot
    });
    state.selectedCardId = null;
  }

  // ==========================================================================
  // JOKER PICKER MODAL
  // ==========================================================================
  function openJokerModal(slot) {
    state.pendingJokerSlot = slot;
    const currentChars = [...(state.room?.currentWord || '   ')];
    const blockedLetter = currentChars[slot];

    $('jokerPreviewSub').textContent =
      state.lang === 'ar'
        ? `تبديل "${blockedLetter}" في كلمة "${state.room.currentWord}"`
        : `Replace "${blockedLetter}" in "${state.room.currentWord}"`;

    const grid = $('jokerLettersGrid');
    grid.innerHTML = '';
    for (const ch of ARABIC_LETTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'joker-key';
      btn.textContent = ch;
      btn.disabled = ch === blockedLetter;
      btn.addEventListener('click', () => {
        const card = getSelectedCard();
        if (!card) return;
        send({
          type: 'stage_card',
          cardId: card.id,
          slot,
          jokerLetter: ch
        });
        state.selectedCardId = null;
        closeJokerModal();
      });
      grid.appendChild(btn);
    }

    $('jokerModal').hidden = false;
  }

  function closeJokerModal() {
    state.pendingJokerSlot = null;
    $('jokerModal').hidden = true;
  }

  // ==========================================================================
  // MEANING CHALLENGE MODAL (محكمة المعنى — المعنى يظهر للمعترض فقط)
  // ==========================================================================
  function renderChallengeModal() {
    const ch = state.room?.challenge;
    const modal = $('challengeModal');
    if (!ch) {
      modal.hidden = true;
      return;
    }

    modal.hidden = false;
    $('chPrevWord').textContent = ch.prevWord;
    $('chTargetWord').textContent = ch.word;

    const myId = state.me?.id;
    const isChallenger = myId === ch.challengerId;
    const isAccused = myId === ch.accusedId;

    const meaningBox = $('chMeaningBox');
    const waitHint = $('chWaitHint');
    const voteBtns = $('chVoteButtons');
    const penaltyNote = $('chPenaltyNote');
    const votersEl = $('chVotersList');

    votersEl.hidden = true;

    if (isChallenger) {
      $('chMetaText').textContent =
        state.lang === 'ar'
          ? `اسأل «${ch.accusedName}» عن معنى الكلمة!`
          : `Ask "${ch.accusedName}" for the meaning!`;
      meaningBox.hidden = false;
      $('chMeaningText').textContent = ch.meaning || (state.lang === 'ar' ? 'تحقّق من معناها شفهياً!' : 'Judge orally!');
      waitHint.hidden = false;
      waitHint.className = 'dict-verdict ' + (ch.inDictionary ? 'known' : 'unknown');
      waitHint.textContent = ch.inDictionary
        ? (state.lang === 'ar' ? '✓ مسجّلة في القاموس' : '✓ In Dictionary')
        : (state.lang === 'ar' ? '⚠ غير مسجّلة في القاموس (قد تكون خدعة!)' : '⚠ Not in dictionary');
      voteBtns.hidden = false;
      penaltyNote.hidden = false;
      $('lblJudgeCorrect').textContent = state.lang === 'ar' ? '✓ أجاب صح' : '✓ Correct';
      $('lblJudgeWrong').textContent = state.lang === 'ar' ? '✗ لم يجب / خطأ' : '✗ Wrong / No Answer';
    } else if (isAccused) {
      $('chMetaText').textContent =
        state.lang === 'ar'
          ? `${ch.challengerName} يتحدّاك في معنى كلمة «${ch.word}»`
          : `${ch.challengerName} challenges your word "${ch.word}"`;
      meaningBox.hidden = true;
      waitHint.hidden = false;
      waitHint.className = 'dict-verdict unknown';
      waitHint.textContent =
        state.lang === 'ar'
          ? 'اشرح معنى الكلمة بصوت واضح للجميع!'
          : 'Explain the meaning out loud!';
      voteBtns.hidden = true;
      penaltyNote.hidden = false;
    } else {
      $('chMetaText').textContent =
        state.lang === 'ar'
          ? `${ch.challengerName} يسأل ${ch.accusedName} عن معنى «${ch.word}»`
          : `${ch.challengerName} asks ${ch.accusedName} about "${ch.word}"`;
      meaningBox.hidden = true;
      waitHint.hidden = false;
      waitHint.className = 'dict-verdict known';
      waitHint.textContent =
        state.lang === 'ar'
          ? `بانتظار حكم ${ch.challengerName}...`
          : `Waiting for ${ch.challengerName}'s verdict...`;
      voteBtns.hidden = true;
      penaltyNote.hidden = true;
    }
  }

  // ==========================================================================
  // ROUND OVER SCOREBOARD MODAL
  // ==========================================================================
  function renderRoundOverModal() {
    const sum = state.room?.roundSummary;
    const modal = $('roundOverModal');
    if (state.room?.phase !== 'round_over' || !sum) {
      modal.hidden = true;
      return;
    }

    modal.hidden = false;
    $('roundOverTitle').textContent =
      state.lang === 'ar' ? `انتهت الجولة ${sum.roundNumber}` : `Round ${sum.roundNumber} Complete`;
    $('roundWinnerBanner').textContent =
      state.lang === 'ar'
        ? `الفائز: ${sum.winnerName}`
        : `Winner: ${sum.winnerName}`;

    $('roundLoserBanter').textContent =
      sum.loserId !== sum.winnerId
        ? (state.lang === 'ar'
          ? `أكثر أوراق متبقية: ${sum.loserName} (${sum.rankings[sum.rankings.length - 1].cardsLeft})`
          : `Most cards left: ${sum.loserName} (${sum.rankings[sum.rankings.length - 1].cardsLeft})`)
        : '';

    const tbody = $('scoreboardBody');
    tbody.innerHTML = '';
    sum.rankings.forEach((r) => {
      const tr = document.createElement('tr');
      if (r.id === sum.winnerId || (sum.winningTeam && r.team === sum.winningTeam)) tr.className = 'winner-row';
      const tBadge = r.team
        ? ` <span class="team-badge ${r.team === 'A' ? 'team-a' : 'team-b'}">${r.team === 'A' ? 'أ' : 'ب'}</span>`
        : '';
      tr.innerHTML = `
        <td><strong>${escapeHtml(r.name)}</strong>${tBadge}</td>
        <td>${r.cardsLeft}</td>
        <td>${r.roundsWon}</td>
        <td>${r.totalLeftover}</td>
      `;
      tbody.appendChild(tr);
    });

    const gType = sum.gameType || state.room?.gameType || 'words';
    const chainWrap = $('chainRecapPills').parentElement;
    if (gType === 'words') {
      if (chainWrap) chainWrap.hidden = false;
      $('chainRecapLabel').textContent =
        state.lang === 'ar'
          ? `سلسلة الكلمات (${sum.totalWords}):`
          : `Word Chain (${sum.totalWords}):`;

      const pills = $('chainRecapPills');
      pills.innerHTML = '';
      for (const w of (sum.wordChain || [])) {
        const span = document.createElement('span');
        span.className = 'chain-pill';
        span.textContent = w;
        pills.appendChild(span);
      }
    } else if (chainWrap) {
      chainWrap.hidden = true;
    }

    const isHost = state.me?.isHost;
    $('roundOverHostActions').hidden = !isHost;
    $('roundOverWaitNote').hidden = isHost;
  }

  // ==========================================================================
  // LIVE TIMER LOOP (Active Player Pill Timer + My-Turn Progress Banner)
  // ==========================================================================
  function startTimerLoop() {
    if (state.timerRaf) return;
    const tick = () => {
      updateTimers();
      state.timerRaf = requestAnimationFrame(tick);
    };
    state.timerRaf = requestAnimationFrame(tick);
  }

  function stopTimerLoop() {
    if (state.timerRaf) {
      cancelAnimationFrame(state.timerRaf);
      state.timerRaf = null;
    }
  }

  function updateTimers() {
    const room = state.room;
    if (!room) return;
    const nowServer = Date.now() + state.serverOffsetMs;

    if (room.phase === 'countdown' && room.countdownEndsAt) {
      const rem = Math.max(0, room.countdownEndsAt - nowServer);
      const sec = Math.max(1, Math.ceil(rem / 800));
      $('countdownNum').textContent = String(sec);
      return;
    }

    if (room.challenge && room.challenge.endsAt) {
      const remSec = Math.max(0, Math.ceil((room.challenge.endsAt - nowServer) / 1000));
      $('chCountdownText').textContent =
        state.lang === 'ar' ? `متبقي ${remSec} ث` : `${remSec}s left`;
      return;
    }

    if (room.phase === 'playing' && room.turnEndsAt) {
      const gType = room.gameType || room.settings?.gameType || 'words';
      const totalMs = (gType === 'fruits' || gType === 'cards' ? 10 : room.settings.turnSeconds) * 1000;
      const remMs = Math.max(0, room.turnEndsAt - nowServer);
      const ratio = Math.min(1, remMs / totalMs);
      const secCeil = Math.ceil(remMs / 1000);
      const formatted = remMs <= 3000 ? (remMs / 1000).toFixed(1) : String(secCeil);
      const isWarn = remMs <= 5000 && remMs > 3000;
      const isUrgent = remMs <= 3000;

      // Update active player pill timer badge
      const pillTimer = $('activePlayerTimer');
      const pillTimerText = $('activePlayerTimerText');
      if (pillTimer && pillTimerText) {
        pillTimerText.textContent = `${formatted}s`;
        pillTimer.classList.toggle('warn', isWarn);
        pillTimer.classList.toggle('urgent', isUrgent);
      }

      // Update active-turn player's dedicated center countdown bar
      const myPill = $('myTurnTimerPill');
      if (myPill && !myPill.classList.contains('is-hidden-turn') && !$('wordsArena').hidden) {
        $('myTurnSeconds').textContent = formatted;
        myPill.classList.toggle('warn', isWarn);
        myPill.classList.toggle('urgent', isUrgent);
        const fill = $('myTurnProgressFill');
        if (fill) fill.style.transform = `scaleX(${ratio})`;

        if (secCeil <= 3 && secCeil >= 1 && secCeil !== state.lastTickSecond) {
          state.lastTickSecond = secCeil;
          window.soundFX.tick(secCeil === 1);
        } else if (secCeil > 3) {
          state.lastTickSecond = null;
        }
      }

      const fruitsPill = $('fruitsTurnTimerPill');
      if (fruitsPill && !fruitsPill.classList.contains('is-hidden-turn') && !$('fruitsArena').hidden) {
        $('fruitsTurnSeconds').textContent = formatted;
        fruitsPill.classList.toggle('warn', isWarn);
        fruitsPill.classList.toggle('urgent', isUrgent);
        const fFill = $('fruitsTurnProgressFill');
        if (fFill) fFill.style.transform = `scaleX(${ratio})`;
      }

      const cardsPill = $('cardsTurnTimerPill');
      if (cardsPill && !cardsPill.classList.contains('is-hidden-turn') && !$('cardsArena').hidden) {
        $('cardsTurnSeconds').textContent = formatted;
        cardsPill.classList.toggle('warn', isWarn);
        cardsPill.classList.toggle('urgent', isUrgent);
        const cFill = $('cardsTurnProgressFill');
        if (cFill) cFill.style.transform = `scaleX(${ratio})`;
      }
    }
  }

  // ==========================================================================
  // LANGUAGE SWITCH
  // ==========================================================================
  function applyLanguage(lang) {
    state.lang = lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

    $('btnLangAr').classList.toggle('active', lang === 'ar');
    $('btnLangEn').classList.toggle('active', lang === 'en');

    const dict = I18N[lang];
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key]) el.setAttribute('placeholder', dict[key]);
    });

    syncProfileNameUI(loadNickname());
    if (state.lanInfo) updateLanInfoUI(state.lanInfo);
    render();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==========================================================================
  // EVENT BINDINGS
  // ==========================================================================
  function bindEvents() {
    syncProfileNameUI(loadNickname());

    // Settings inputs & native switches
    $('inputPlayerName').addEventListener('input', (e) => {
      saveNickname(e.target.value);
    });

    const toggleSoundEl = $('toggleSound');
    const toggleHapticsEl = $('toggleHaptics');
    const syncAudioHapticsUI = () => {
      const soundOn = !window.soundFX.muted;
      if (toggleSoundEl) toggleSoundEl.checked = soundOn;
      if (toggleHapticsEl) toggleHapticsEl.checked = state.hapticsEnabled;
      const qSound = $('btnQuickSound');
      const qHaptics = $('btnQuickHaptics');
      if (qSound) qSound.classList.toggle('is-off', !soundOn);
      if (qHaptics) qHaptics.classList.toggle('is-off', !state.hapticsEnabled);
      const pSound = $('btnPauseSoundToggle');
      const pHaptics = $('btnPauseHapticsToggle');
      if (pSound) pSound.textContent = soundOn ? 'الصوت: مفعل' : 'الصوت: مكتوم';
      if (pHaptics) pHaptics.textContent = state.hapticsEnabled ? 'الاهتزاز: مفعل' : 'الاهتزاز: متوقف';
    };
    syncAudioHapticsUI();

    toggleSoundEl.addEventListener('change', () => {
      window.soundFX.muted = !toggleSoundEl.checked;
      syncAudioHapticsUI();
    });

    toggleHapticsEl.addEventListener('change', () => {
      saveHapticsPref(toggleHapticsEl.checked);
      if (toggleHapticsEl.checked) vibrate(15);
      syncAudioHapticsUI();
    });

    $('btnQuickSound')?.addEventListener('click', () => {
      window.soundFX.muted = !window.soundFX.muted;
      syncAudioHapticsUI();
      vibrate(10);
    });

    $('btnQuickHaptics')?.addEventListener('click', () => {
      saveHapticsPref(!state.hapticsEnabled);
      if (state.hapticsEnabled) vibrate(15);
      syncAudioHapticsUI();
    });

    $('btnLangAr').addEventListener('click', () => applyLanguage('ar'));
    $('btnLangEn').addEventListener('click', () => applyLanguage('en'));
    $('btnSettingsRules').addEventListener('click', () => { $('rulesModal').hidden = false; });

    $('btnCopyMyIp').addEventListener('click', async () => {
      const ip = $('lanIpDisplay').textContent;
      if (!ip || ip === '---') return;
      try {
        await navigator.clipboard.writeText(ip);
        showToast(state.lang === 'ar' ? 'تم النسخ' : 'Copied');
      } catch (_) {
        showToast(ip);
      }
    });

    // Quick Name Modal
    $('btnOpenNameEdit').addEventListener('click', () => openNameModal(null));
    $('btnCloseNameModal').addEventListener('click', closeNameModal);
    $('nameModal').addEventListener('click', (e) => {
      if (e.target === $('nameModal')) closeNameModal();
    });

    const submitModalName = () => {
      const val = $('inputModalName').value.trim();
      if (!val) {
        $('inputModalName').focus();
        return;
      }
      const saved = saveNickname(val);
      const cb = state.afterNameCallback;
      closeNameModal();
      if (cb) cb(saved);
    };

    $('btnSaveModalName').addEventListener('click', submitModalName);
    $('inputModalName').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitModalName();
    });

    // Dynamic Background Decor & Multi-Game Hub Picker
    const syncGamePickerUI = () => {
      const meta = GAME_META[state.selectedGame] || GAME_META.words;
      if (viewHome) viewHome.dataset.game = state.selectedGame;
      const soloSub = $('soloSelectedGameSub');
      if (soloSub) soloSub.textContent = state.soloStep === 'setup' ? meta.full : 'اختر لعبتك';

      const decorWrap = $('bgFloatingDecor');
      if (decorWrap) {
        const items = GAME_DECOR[state.selectedGame] || GAME_DECOR.words;
        decorWrap.querySelectorAll('.ftile').forEach((el, idx) => {
          const item = items[idx % items.length];
          if (typeof item === 'string' && item.startsWith('<svg')) el.innerHTML = item;
          else el.textContent = item;
        });
      }

      document.querySelectorAll('#gamePickerStrip .gb').forEach(ch => {
        const active = ch.dataset.game === state.selectedGame;
        ch.classList.toggle('active', active);
        ch.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      renderGameSummary('soloGameSummary', state.selectedGame, true);
      const isNeon = state.selectedGame === 'neon';
      const botBlock = $('soloBotCountBlock');
      if (botBlock) {
        botBlock.hidden = state.selectedGame === 'cards' || state.selectedGame === 'fruits' || isNeon;
      }
      if ($('soloNeonModeBlock')) $('soloNeonModeBlock').hidden = !isNeon;
      if ($('soloNeonSizeBlock')) $('soloNeonSizeBlock').hidden = !isNeon;
      if ($('soloNeonArenaBlock')) $('soloNeonArenaBlock').hidden = !isNeon;
      if ($('soloTankPreviewBlock')) $('soloTankPreviewBlock').hidden = !isNeon;
      syncTankPreviewUI();
    };
    buildGameBanners('gamePickerStrip', 'data-game');
    buildGameBanners('lobbyGameSeg', 'data-lgame');
    setSoloStep('pick');
    syncGamePickerUI();
    document.querySelectorAll('#gamePickerStrip .gb').forEach(ch => {
      ch.addEventListener('click', () => {
        const g = ch.dataset.game;
        if (g !== 'words' && g !== 'fruits' && g !== 'cards' && g !== 'neon') return;
        state.selectedGame = g;
        try { localStorage.setItem('tam_game', g); } catch (_) {}
        syncGamePickerUI();
        setSoloStep('setup');
        vibrate(10);
      });
    });
    $('soloBackBtn')?.addEventListener('click', () => {
      if (state.soloStep === 'setup') setSoloStep('pick'); else switchHomePane('menu');
    });

    // Tank Color Garage Swatches
    document.querySelectorAll('#soloTankColorGroup .tank-swatch').forEach(btn => {
      btn.addEventListener('click', () => {
        saveTankColor(Number(btn.dataset.tcolor));
        vibrate(10);
      });
    });

    // Main Menu 4 Buttons
    $('menuBtnSolo').addEventListener('click', () => {
      setSoloStep('pick');
      syncGamePickerUI();
      switchHomePane('solo');
    });
    $('menuBtnCreate').addEventListener('click', () => {
      ensurePlayerName((name) => {
        const payload = { type: 'create_room', name, gameType: state.selectedGame };
        if (state.wsTargetUrl) {
          connectWS(null, payload);
        } else {
          send(payload);
        }
      });
    });
    $('menuBtnJoin').addEventListener('click', () => switchHomePane('join'));
    $('menuBtnSettings').addEventListener('click', () => switchHomePane('settings'));

    document.querySelectorAll('[data-back-menu]').forEach(btn => {
      btn.addEventListener('click', () => switchHomePane('menu'));
    });

    // Lobby Sub-Tabs
    document.querySelectorAll('.lobby-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.ltab;
        document.querySelectorAll('.lobby-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
        $('lobbyPaneTable').classList.toggle('active', target === 'table');
        $('lobbyPaneSettings').classList.toggle('active', target === 'settings');
      });
    });

    // URL ?room=XXXX quick join
    const params = new URLSearchParams(location.search);
    const urlRoom = params.get('room');
    if (urlRoom) {
      $('inputRoomCode').value = urlRoom.toUpperCase();
      switchHomePane('join');
    }

    // Solo Setup
    let soloBotCount = 1;
    let soloBotDifficulty = 'normal';
    let soloNeonMode = 'ffa';
    let soloNeonBotCount = 3;
    let soloNeonArena = 'random';

    $('soloBotCountGroup').querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        soloBotCount = Number(btn.dataset.bots) || 1;
        $('soloBotCountGroup').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    $('soloNeonModeGroup')?.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        soloNeonMode = btn.dataset.nmode === 'ctf' ? 'ctf' : 'ffa';
        $('soloNeonModeGroup').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    $('soloNeonSizeGroup')?.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        soloNeonBotCount = Number(btn.dataset.nbots) || 3;
        $('soloNeonSizeGroup').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    $('soloNeonArenaGroup')?.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        soloNeonArena = btn.dataset.narena || 'random';
        $('soloNeonArenaGroup').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    $('soloDifficultyGroup').querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        soloBotDifficulty = btn.dataset.diff || 'normal';
        $('soloDifficultyGroup').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    $('btnPlaySolo').addEventListener('click', () => {
      ensurePlayerName((name) => {
        const isNeon = state.selectedGame === 'neon';
        const payload = {
          type: 'start_solo',
          name,
          gameType: state.selectedGame,
          botCount: isNeon ? soloNeonBotCount : soloBotCount,
          botDifficulty: soloBotDifficulty,
          settings: isNeon ? { neonMode: soloNeonMode, neonArena: soloNeonArena } : {}
        };
        if (state.wsTargetUrl) connectWS(null, payload);
        else send(payload);
      });
    });

    // Join Room Controls
    $('btnUseHotspotIp').addEventListener('click', () => {
      const gw = $('btnUseHotspotIp').dataset.gw;
      if (!gw) return;
      $('inputHostIp').value = gw;
      send({ type: 'probe_host', host: gw });
    });

    $('btnScanHost').addEventListener('click', () => {
      const host = $('inputHostIp').value.trim();
      if (!host) { fetchLanInfo(); return; }
      send({ type: 'probe_host', host });
    });

    $('btnJoinCode').addEventListener('click', () => {
      const code = $('inputRoomCode').value.trim().toUpperCase();
      if (!code) {
        showToast(state.lang === 'ar' ? 'اكتب رمز الغرفة' : 'Enter room code', true);
        return;
      }
      ensurePlayerName((name) => {
        const manualHost = $('inputHostIp').value.trim();
        let targetWs = parseHostToWsUrl(manualHost);
        if (!targetWs) {
          const foundRemote = state.discoveredRooms.find(r => r.isRemote && r.code === code);
          if (foundRemote && foundRemote.wsUrl) targetWs = foundRemote.wsUrl;
        }
        connectToHostAndJoin(targetWs, code, name);
      });
    });

    $('inputRoomCode').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('btnJoinCode').click();
    });

    $('btnRefreshRooms').addEventListener('click', () => {
      fetchLanInfo();
      const host = $('inputHostIp').value.trim();
      if (host) send({ type: 'probe_host', host });
    });

    // Pause Modal Controls for Tank Battle (Prevents Accidental Exit!)
    const closeNeonPauseModal = () => {
      const pm = $('neonPauseModal');
      if (pm) pm.hidden = true;
      window._neonInstance?.setPaused?.(false);
    };

    const openNeonPauseModal = () => {
      syncAudioHapticsUI();
      const pm = $('neonPauseModal');
      if (pm) pm.hidden = false;
      // Pause physics only when solo (all other players are bots) so LAN never desyncs
      const humans = (state.room?.players || []).filter(p => !p.isBot).length;
      if (humans <= 1) window._neonInstance?.setPaused?.(true);
    };

    $('btnPauseResume')?.addEventListener('click', closeNeonPauseModal);
    $('btnPauseResumeX')?.addEventListener('click', closeNeonPauseModal);
    $('neonPauseModal')?.addEventListener('click', (e) => {
      if (e.target === $('neonPauseModal')) closeNeonPauseModal();
    });
    $('btnPauseSoundToggle')?.addEventListener('click', () => {
      window.soundFX.muted = !window.soundFX.muted;
      syncAudioHapticsUI();
    });
    $('btnPauseHapticsToggle')?.addEventListener('click', () => {
      saveHapticsPref(!state.hapticsEnabled);
      if (state.hapticsEnabled) vibrate(15);
      syncAudioHapticsUI();
    });
    $('btnPauseConfirmLeave')?.addEventListener('click', () => {
      closeNeonPauseModal();
      leaveCurrentRoom();
    });

    // Lobby & Game Leave controls
    $('btnLobbyLeave').addEventListener('click', leaveCurrentRoom);
    $('btnGameLeave').addEventListener('click', () => {
      if (document.body.classList.contains('neon-fullscreen')) {
        openNeonPauseModal();
      } else {
        leaveCurrentRoom();
      }
    });
    $('btnGameRules').addEventListener('click', () => { $('rulesModal').hidden = false; });

    $('btnAddBot').addEventListener('click', () => send({ type: 'add_bot' }));
    $('btnStartRound').addEventListener('click', () => send({ type: 'start_round' }));

    $('btnCopyLanUrl').addEventListener('click', async () => {
      const url = $('lobbyShareUrl').textContent;
      try {
        await navigator.clipboard.writeText(url);
        showToast(state.lang === 'ar' ? 'تم النسخ' : 'Copied');
      } catch (_) {
        showToast(url);
      }
    });

    const sendSettingsPatch = (overrides = {}) => {
      send({
        type: 'update_settings',
        settings: {
          gameType: $('setGameType').value,
          neonMode: $('setNeonMode') ? $('setNeonMode').value : 'ffa',
          neonArena: $('setNeonArena') ? $('setNeonArena').value : 'random',
          botDifficulty: $('setBotDifficulty') ? $('setBotDifficulty').value : 'normal',
          cardsPerPlayer: Number($('setCardsPerPlayer').value),
          turnSeconds: Number($('setTurnSeconds').value),
          jokerCount: Number($('setJokerCount').value),
          validationMode: $('setValidationMode').value,
          specialCards: $('setSpecialCards').value === 'true',
          timerMode: 'auto',
          ...overrides
        }
      });
    };
    ['setGameType', 'setNeonMode', 'setNeonArena', 'setBotDifficulty', 'setCardsPerPlayer', 'setTurnSeconds', 'setJokerCount', 'setValidationMode', 'setSpecialCards']
      .forEach(id => $(id)?.addEventListener('change', () => sendSettingsPatch()));

    $('lobbyGameSeg')?.querySelectorAll('.gb').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state.me?.isHost) return;
        const g = btn.dataset.lgame;
        if (g !== 'words' && g !== 'fruits' && g !== 'cards' && g !== 'neon') return;
        state.selectedGame = g;
        try { localStorage.setItem('tam_game', g); } catch (_) {}
        if ($('setGameType')) $('setGameType').value = g;
        sendSettingsPatch({ gameType: g });
        state.lobbyStep = 'setup';
        $('viewLobby')?.setAttribute('data-lstep', 'setup');
        vibrate(10);
      });
    });

    $('lobbyNeonModeSeg')?.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state.me?.isHost) return;
        const m = btn.dataset.lnmode === 'ctf' ? 'ctf' : 'ffa';
        if ($('setNeonMode')) $('setNeonMode').value = m;
        sendSettingsPatch({ neonMode: m });
      });
    });

    $('lobbyNeonArenaSeg')?.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state.me?.isHost) return;
        const a = btn.dataset.lnarena || 'random';
        if ($('setNeonArena')) $('setNeonArena').value = a;
        sendSettingsPatch({ neonArena: a });
      });
    });

    $('lobbyNeonDiffSeg')?.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state.me?.isHost) return;
        const d = btn.dataset.lndiff || 'normal';
        if ($('setBotDifficulty')) $('setBotDifficulty').value = d;
        sendSettingsPatch({ botDifficulty: d });
      });
    });

    // Fruits & Matching Cards actions
    $('btnFruitsClaim').addEventListener('click', () => {
      vibrate(25);
      send({ type: 'fruits_claim' });
    });

    $('btnCardsDraw').addEventListener('click', () => {
      vibrate(14);
      window.soundFX?.cardTap?.();
      send({ type: 'cards_draw' });
    });

    $('btnCloseSuitPicker').addEventListener('click', () => {
      state.pendingWildCardId = null;
      $('suitPickerModal').hidden = true;
    });

    document.querySelectorAll('#suitPickerModal [data-suit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const suit = btn.dataset.suit;
        const cardId = state.pendingWildCardId;
        state.pendingWildCardId = null;
        $('suitPickerModal').hidden = true;
        if (cardId && suit) {
          vibrate(16);
          send({ type: 'cards_play', cardId, chosenSuit: suit });
        }
      });
    });

    // Center 3 letter slots
    for (let i = 0; i < 3; i++) {
      const slotEl = $(`slot${i}`);
      slotEl.addEventListener('click', () => playSelectedCardOnSlot(i));
      slotEl.addEventListener('mouseenter', () => updatePreviewHint(i));
      slotEl.addEventListener('mouseleave', () => updatePreviewHint(null));
    }

    // Active game actions
    $('btnPassTurn').addEventListener('click', () => send({ type: 'pass_turn' }));
    $('btnChallenge').addEventListener('click', () => send({ type: 'start_challenge' }));
    $('btnVoteAccept').addEventListener('click', () => send({ type: 'judge_challenge', verdict: 'correct' }));
    $('btnVoteReject').addEventListener('click', () => send({ type: 'judge_challenge', verdict: 'wrong' }));

    $('btnNextRound').addEventListener('click', () => send({ type: 'start_round' }));
    $('btnBackToLobby').addEventListener('click', () => send({ type: 'return_to_lobby' }));

    // Modals
    $('btnCloseJoker').addEventListener('click', closeJokerModal);
    $('btnCloseRules').addEventListener('click', () => { $('rulesModal').hidden = true; });
    $('rulesModal').addEventListener('click', (e) => {
      if (e.target === $('rulesModal')) $('rulesModal').hidden = true;
    });

    // Desktop keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'Escape' && document.body.classList.contains('neon-fullscreen')) {
        const pm = $('neonPauseModal');
        if (pm && pm.hidden) openNeonPauseModal();
        else if (pm) closeNeonPauseModal();
        return;
      }
      if (!state.room || state.room.phase !== 'playing' || state.room.challenge) return;
      const isMyTurn = state.room.currentTurnPlayerId === state.me?.id;
      if (['1', '2', '3'].includes(e.key) && isMyTurn && state.selectedCardId) {
        playSelectedCardOnSlot(Number(e.key) - 1);
      } else if (e.key === 'Escape' && !$('jokerModal').hidden) {
        closeJokerModal();
      }
    });
  }

  // Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }

  // ==========================================================================
  // NEON JAM 3D (Fullscreen Landscape Arena + Minimap + Radial Cooldowns + Drag-to-Aim)
  // ==========================================================================
  const CD_RING_CIRC = 125.66;

  function setRadialCooldown(arcId, btnId, cd, maxCd) {
    const arc = $(arcId);
    const btn = $(btnId);
    const ratio = maxCd > 0 ? Math.max(0, Math.min(1, (cd || 0) / maxCd)) : 0;
    if (arc) {
      arc.style.strokeDashoffset = String(CD_RING_CIRC * (1 - ratio));
    }
    if (btn) {
      btn.classList.toggle('on-cooldown', ratio > 0.02);
    }
  }

  function renderNeonMinimap(hud) {
    // Dynamic Team HUD Theme (Blue #3B82F6 vs Red #EF4444)
    const viewN = $('viewNeon');
    if (viewN) {
      if (hud.myTeam === 'A' || hud.myTeam === 'B') viewN.dataset.team = hud.myTeam;
      else viewN.dataset.team = 'A';
    }

    const canvas = $('neonMinimapCanvas');
    const nameEl = $('neonMinimapName');
    if (nameEl && hud.arenaName) nameEl.textContent = hud.arenaName;
    if (!canvas || !hud.minimap) return;
    const mm = hud.minimap;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const S = Math.min(canvas.width, canvas.height);
    const R = S * 0.5;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Find player for radar center & rotation (UP = camera forward direction!)
    const me = (mm.tanks || []).find(t => t.isMe) || { x: 0, z: 0 };
    const camYaw = typeof hud.camYaw === 'number' ? hud.camYaw : 0;
    const range = 34;
    const scale = (R - 5) / range;

    ctx.save();
    ctx.beginPath();
    ctx.arc(R, R, R - 1, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = mm.arena === 1 ? 'rgba(66, 44, 22, 0.78)'
      : mm.arena === 2 ? 'rgba(28, 34, 42, 0.80)'
      : mm.arena === 3 ? 'rgba(24, 46, 66, 0.80)'
      : mm.arena === 4 ? 'rgba(42, 22, 18, 0.82)'
      : 'rgba(18, 42, 24, 0.78)';
    ctx.fillRect(0, 0, S, S);

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(R, R, R * 0.5, 0, Math.PI * 2); ctx.stroke();

    const cos = Math.cos(camYaw);
    const sin = Math.sin(camYaw);
    const toRadar = (wx, wz) => {
      const dx = wx - me.x;
      const dz = wz - me.z;
      const right = -dx * cos + dz * sin;
      const fwd   =  dx * sin + dz * cos;
      return [R + right * scale, R - fwd * scale];
    };

    // Obstacles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
    for (const o of mm.obs || []) {
      const [rx, ry] = toRadar(o.x, o.z);
      const rad = Math.max(2, (o.r || Math.max(o.hw || 1, o.hd || 1)) * scale * 0.85);
      ctx.beginPath(); ctx.arc(rx, ry, rad, 0, Math.PI * 2); ctx.fill();
    }

    // Flags
    if (mm.flags) {
      for (const teamKey of ['A', 'B']) {
        const fl = mm.flags[teamKey];
        if (!fl) continue;
        const [fx, fy] = toRadar(fl.x, fl.z);
        ctx.fillStyle = fl.status === 'home' ? (teamKey === 'A' ? '#3B82F6' : '#EF4444') : '#fef08a';
        ctx.beginPath();
        ctx.moveTo(fx, fy - 4.5); ctx.lineTo(fx + 4.5, fy); ctx.lineTo(fx, fy + 4.5); ctx.lineTo(fx - 4.5, fy);
        ctx.closePath(); ctx.fill();
      }
    }

    // Other tanks (allies & enemies)
    for (const tk of mm.tanks || []) {
      if (tk.isMe || !tk.alive) continue;
      const [tx, ty] = toRadar(tk.x, tk.z);
      ctx.fillStyle = tk.team === 'A' ? '#3B82F6' : tk.team === 'B' ? '#EF4444' : (tk.cssColor || '#f59e0b');
      ctx.beginPath(); ctx.arc(tx, ty, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    }

    // Player chevron pointing UP in center
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(R, R - 5.5); ctx.lineTo(R + 4, R + 4); ctx.lineTo(R, R + 1.8); ctx.lineTo(R - 4, R + 4);
    ctx.closePath(); ctx.fill();

    ctx.restore();

    const accent = hud.myTeam === 'B' ? '#EF4444' : '#3B82F6';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(R, R, R - 1.5, 0, Math.PI * 2); ctx.stroke();
  }

  function showNeonBanner(text, borderColor) {
    const bn = $('neonPickupBanner');
    if (!bn) return;
    bn.textContent = text;
    bn.style.borderColor = borderColor || '#ffd23f';
    bn.hidden = false;
    clearTimeout(neonBannerTimer);
    neonBannerTimer = setTimeout(() => { bn.hidden = true; }, 2200);
  }

  function startNeonGame(room) {
    if (window._neonInstance) return;
    if (typeof window.NeonJam3D === 'undefined') {
      showToast('جاري تحميل محرك 3D...', true);
      return;
    }
    const mount = $('neonCanvasMount');
    const hudLayer = $('neonHudLayer');
    if (!mount || !hudLayer) return;

    setNeonFullscreen(true);
    const pm = $('neonPauseModal');
    if (pm) pm.hidden = true;

    const isHost = Boolean(state.me?.isHost);
    const tankMode = room.settings?.neonMode === 'ctf' ? 'ctf' : 'ffa';
    const engine = new window.NeonJam3D({
      container: mount,
      hudLayer,
      onBanner: (text, color) => showNeonBanner(text, color),
      onHudUpdate: (hud) => {
        const tVal = $('neonTimerVal');
        if (tVal) tVal.textContent = hud.timeText || '05:00';

        const resp = $('neonRespawnPill');
        if (resp) {
          if (!hud.myAlive && hud.myRespawn > 0) {
            resp.textContent = `إعادة الإنزال خلال ${hud.myRespawn}...`;
            resp.hidden = false;
          } else {
            resp.hidden = true;
          }
        }

        if (hud.myWeapon) {
          const wIcon = $('neonWeaponIcon');
          const wName = $('neonWeaponName');
          const wAmmo = $('neonWeaponAmmo');
          const wPill = $('neonWeaponPill');
          const btnIcon = $('btnNeonWeaponIcon');
          const btnAmmo = $('btnNeonWeaponAmmo');
          if (wIcon && hud.myWeapon.svg) wIcon.innerHTML = hud.myWeapon.svg;
          if (wName) wName.textContent = hud.myWeapon.name;
          if (wAmmo) wAmmo.textContent = String(hud.myWeapon.ammo);
          if (wPill) wPill.style.borderColor = hud.myWeapon.color || '#60a5fa';
          if (btnIcon && hud.myWeapon.svg) btnIcon.innerHTML = hud.myWeapon.svg;
          if (btnAmmo) btnAmmo.textContent = String(hud.myWeapon.ammo);
        }

        const mineBtn = $('btnNeonMine');
        const mineCnt = $('btnNeonMineCount');
        if (mineBtn && mineCnt) {
          const mc = typeof hud.myMines === 'number' ? hud.myMines : 0;
          mineCnt.textContent = String(mc);
          mineBtn.classList.toggle('is-empty', mc <= 0);
        }

        const freezeBtn = $('btnNeonFreeze');
        const freezeCnt = $('btnNeonFreezeCount');
        if (freezeBtn && freezeCnt) {
          const fc = typeof hud.myFreezes === 'number' ? hud.myFreezes : 0;
          freezeCnt.textContent = String(fc);
          freezeBtn.classList.toggle('is-empty', fc <= 0);
        }

        const repBtn = $('btnNeonRepair');
        const repCnt = $('btnNeonRepairCount');
        if (repBtn && repCnt) {
          const rc = typeof hud.myRepairs === 'number' ? hud.myRepairs : 0;
          repCnt.textContent = String(rc);
          repBtn.classList.toggle('is-empty', rc <= 0);
        }

        // Radial Cooldown Rings for Dash, Freeze, Mine, and Repair
        const cds = hud.myCooldowns || {};
        setRadialCooldown('cdArcDash', 'btnNeonDash', cds.dash || 0, 1.6);
        setRadialCooldown('cdArcFreeze', 'btnNeonFreeze', cds.freeze || 0, 1.2);
        setRadialCooldown('cdArcMine', 'btnNeonMine', cds.mine || 0, 0.8);
        setRadialCooldown('cdArcRepair', 'btnNeonRepair', cds.repair || 0, 1.2);

        // Update Tactical Minimap
        renderNeonMinimap(hud);

        const buffsEl = $('neonBuffPills');
        if (buffsEl && hud.myBuffs) {
          let html = '';
          if (hud.myBuffs.carryingFlag) html += `<span class="neon-buff-chip" style="border-color:#fef08a;color:#fef08a;background:rgba(180,83,9,0.85)">تحمل العلم! عُد للقاعدة</span>`;
          if (hud.myBuffs.frozen > 0) html += `<span class="neon-buff-chip" style="border-color:#67e8f9;color:#cffafe;background:rgba(14,116,144,0.86)">مجمّد ${hud.myBuffs.frozen}ث</span>`;
          if (hud.myBuffs.invuln > 0) html += `<span class="neon-buff-chip" style="border-color:#ffffff;color:#ffffff">حماية ${hud.myBuffs.invuln}ث</span>`;
          if (hud.myBuffs.water) html += `<span class="neon-buff-chip" style="border-color:#38bdf8;color:#bae6fd">ماء (بطيء)</span>`;
          if (hud.myBuffs.shield > 0) html += `<span class="neon-buff-chip">درع ${hud.myBuffs.shield}ث</span>`;
          if (hud.myBuffs.turbo > 0) html += `<span class="neon-buff-chip" style="border-color:#eab308;color:#fef08a">تيربو ${hud.myBuffs.turbo}ث</span>`;
          buffsEl.innerHTML = html;
        }

        const mini = $('neonMiniScores');
        if (mini) {
          if (hud.mode === 'ctf' && hud.ctf) {
            const flagSvg = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M5 3v18h2v-7h10l-2-4 2-4H7V3z"/></svg>';
            const aStatus = hud.ctf.flags?.A?.status || 'home';
            const bStatus = hud.ctf.flags?.B?.status || 'home';
            const aTaken = aStatus !== 'home';
            const bTaken = bStatus !== 'home';
            mini.innerHTML = `
              <span class="tmb-ctf-wrap">
                <span class="tmb-ctf-side is-blue ${aTaken ? 'flag-alert' : ''}">
                  <i class="tmb-flag-dot ${aTaken ? 'is-taken' : ''}" style="background:#3b82f6"></i>
                  ${flagSvg}
                  <span>${hud.ctf.scores?.A || 0}/${hud.ctf.winScore || 3}</span>
                  ${aTaken ? `<span class="tmb-flag-state">${aStatus === 'carried' ? 'مسروق' : 'ساقط'}</span>` : ''}
                </span>
                <span style="opacity:0.45">:</span>
                <span class="tmb-ctf-side is-red ${bTaken ? 'flag-alert' : ''}">
                  ${bTaken ? `<span class="tmb-flag-state">${bStatus === 'carried' ? 'مسروق' : 'ساقط'}</span>` : ''}
                  <span>${hud.ctf.scores?.B || 0}/${hud.ctf.winScore || 3}</span>
                  ${flagSvg}
                  <i class="tmb-flag-dot ${bTaken ? 'is-taken' : ''}" style="background:#ef4444"></i>
                </span>
              </span>
            `;
          } else {
            const sorted = [...hud.fighters].sort((a, b) => (b.kills || 0) - (a.kills || 0));
            mini.innerHTML = sorted.slice(0, 6).map(f => `
              <span class="tmb-dot-chip ${f.isMe ? 'is-me' : ''} ${f.alive ? '' : 'is-dead'}">
                <i class="tmb-dot" style="background:${f.color}"></i>
                <span>${f.kills || 0}</span>
              </span>
            `).join('');
          }
        }
      },
      onMatchOver: (winner, ranked, ctfResult) => {
        const myTank = (ranked || []).find(f => f.id === state.me?.id);
        if (ctfResult) {
          const won = Boolean(myTank && myTank.team && myTank.team === ctfResult.winnerTeam);
          addProfileProgress(won ? 90 : 40, won);
          const teamName = ctfResult.winnerTeam === 'A' ? 'الفريق الأزرق' : ctfResult.winnerTeam === 'B' ? 'الفريق الأحمر' : 'تعادل';
          showNeonBanner(`انتهت المعركة — فاز ${teamName}! (${ctfResult.scores.A} - ${ctfResult.scores.B})`, '#fef08a');
        } else {
          const won = Boolean(winner && winner.id === state.me?.id);
          addProfileProgress(won ? 85 : 35, won);
          showNeonBanner(`فاز ${winner ? winner.name : ''} بمعركة الدبابات (${winner ? winner.kills : 0})`, '#fef08a');
        }
        setTimeout(() => {
          if (state.me?.isHost) send({ type: 'return_to_lobby' });
        }, 3600);
      },
      onNetBroadcast: isHost
        ? (snapshot) => send({ type: 'neon_state', snapshot })
        : null
    });

    window._neonInstance = engine;
    engine.init(
      room.players || [],
      state.me?.id || 'local',
      isHost,
      room.settings?.botDifficulty || 'normal',
      tankMode,
      room.settings?.neonArena ?? 'random',
      state.tankColorIdx
    );
  }

  function renderPerkDraft(draft, engine) {
    const modal = $('perkDraftModal');
    if (!modal) return;
    if (!draft) { modal.hidden = true; return; }
    modal.hidden = false;
  }

  function bindNeonTouchControls() {
    const zone = $('neonJoyZone');
    const base = $('neonJoyBase');
    const knob = $('neonJoyKnob');
    if (!zone || !base || !knob) return;

    let activePtr = null;
    let originX = 0;
    let originY = 0;
    const maxR = 36;

    let _lastJoyNetAt = 0;
    let _lastJoyDx = 0;
    let _lastJoyDz = 0;
    const sendRemoteInput = (patch) => {
      if (!window._neonInstance) return;
      if (state.me?.isHost) {
        window._neonInstance.setInput(patch);
        return;
      }
      const isMoveOnly = Object.keys(patch).every(k => k === 'dx' || k === 'dz');
      if (isMoveOnly) {
        const now = performance.now();
        const isZero = Math.abs(patch.dx || 0) < 0.01 && Math.abs(patch.dz || 0) < 0.01;
        if (!isZero) {
          if (now - _lastJoyNetAt < 45) return; // ~22Hz max LAN/WebSocket input rate
          if (Math.abs((patch.dx || 0) - _lastJoyDx) < 0.03 && Math.abs((patch.dz || 0) - _lastJoyDz) < 0.03) return;
        }
        _lastJoyNetAt = now;
        _lastJoyDx = patch.dx || 0;
        _lastJoyDz = patch.dz || 0;
      }
      send({ type: 'neon_input', input: patch });
    };

    const resetJoy = () => {
      activePtr = null;
      base.classList.remove('is-active');
      base.style.left = '';
      base.style.bottom = '';
      base.style.top = '';
      knob.style.transform = 'translate3d(0, 0, 0)';
      sendRemoteInput({ dx: 0, dz: 0 });
    };

    // High-Contrast Floating Joystick: snaps directly under your left thumb anywhere in the left zone!
    zone.addEventListener('pointerdown', (e) => {
      if (activePtr !== null) return;
      activePtr = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      const zr = zone.getBoundingClientRect();
      const half = 50;
      const localX = Math.max(half + 4, Math.min(zr.width - half - 4, e.clientX - zr.left));
      const localY = Math.max(half + 4, Math.min(zr.height - half - 4, e.clientY - zr.top));
      originX = zr.left + localX;
      originY = zr.top + localY;
      base.style.left = `${localX - half}px`;
      base.style.top = `${localY - half}px`;
      base.style.bottom = 'auto';
      base.classList.add('is-active');
      knob.style.transform = 'translate3d(0, 0, 0)';
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePtr) return;
      let dx = e.clientX - originX;
      let dz = e.clientY - originY;
      const dist = Math.hypot(dx, dz);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dz = (dz / dist) * maxR;
      }
      knob.style.transform = `translate3d(${dx}px, ${dz}px, 0)`;
      sendRemoteInput({ dx: dx / maxR, dz: dz / maxR });
    });
    zone.addEventListener('pointerup', resetJoy);
    zone.addEventListener('pointercancel', resetJoy);

    // Fire Button with Drag-to-Aim + Tap Auto-Fire!
    const fireBtn = $('btnNeonRocket');
    if (fireBtn) {
      let firePtr = null;
      let fireStartX = 0;
      let fireStartY = 0;
      let fireHoldTimer = null;
      let isManualAiming = false;

      const stopFire = () => {
        if (fireHoldTimer) { clearInterval(fireHoldTimer); fireHoldTimer = null; }
        firePtr = null;
        isManualAiming = false;
        fireBtn.classList.remove('is-aiming');
        sendRemoteInput({ aiming: false });
      };

      fireBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (firePtr !== null) return;
        firePtr = e.pointerId;
        fireStartX = e.clientX;
        fireStartY = e.clientY;
        isManualAiming = false;
        try { fireBtn.setPointerCapture(e.pointerId); } catch (_) {}
        vibrate(12);
        sendRemoteInput({ rocket: true });
        if (fireHoldTimer) clearInterval(fireHoldTimer);
        fireHoldTimer = setInterval(() => {
          sendRemoteInput({ rocket: true });
        }, 145);
      });

      fireBtn.addEventListener('pointermove', (e) => {
        if (e.pointerId !== firePtr) return;
        const ax = e.clientX - fireStartX;
        const az = e.clientY - fireStartY;
        const dist = Math.hypot(ax, az);
        if (dist > 14) {
          isManualAiming = true;
          fireBtn.classList.add('is-aiming');
          sendRemoteInput({ aimX: ax / dist, aimZ: az / dist, aiming: true });
        } else if (isManualAiming) {
          isManualAiming = false;
          fireBtn.classList.remove('is-aiming');
          sendRemoteInput({ aiming: false });
        }
      });

      fireBtn.addEventListener('pointerup', stopFire);
      fireBtn.addEventListener('pointercancel', stopFire);
    }

    const bindAction = (id, key, onTrigger) => {
      const btn = $(id);
      if (!btn) return;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        vibrate(12);
        sendRemoteInput({ [key]: true });
        if (onTrigger) onTrigger();
      });
    };

    bindAction('btnNeonDash', 'dash');
    bindAction('btnNeonMine', 'mine');
    bindAction('btnNeonFreeze', 'freeze', () => {
      if (!state.freezeHintDismissed) {
        state.freezeHintDismissed = true;
        $('freezeFirstHint')?.classList.add('is-used');
      }
    });
    bindAction('btnNeonRepair', 'repair');
  }

  // Boot
  initSplashScreen();
  bindEvents();
  bindNeonTouchControls();
  connectWS(state.session?.wsUrl || null);
  setInterval(() => {
    if (!state.room) fetchLanInfo();
  }, 3000);
})();
