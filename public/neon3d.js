'use strict';

/**
 * معركة الدبابات 3D (Mini-Tanks 3D) — Stylized Daylight 3D Battlefield
 * v3.8.0:
 *  - Capture the Flag (CTF) 2-Team Mode (Blue vs Red, 1v1 up to 4v4 / 8 players!)
 *  - Larger Arenas (44x44 FFA, 64x42 CTF) with rich tactical obstacles & cover
 *  - Faster, snappier tank movement & upgraded difficulty-scaled smart AI bots
 *  - Sculpted 3D Projectiles per weapon (missiles with fins/flame/smoke, golden tracers,
 *    fiery shrapnel, pointed brass shells, spinning cryo crystals, dual-layer sniper beams)
 *  - Deployable Landmines (gadget button / E), Cryo Freeze Cannon, and AoE Freeze Nova!
 *  - Real bundled CC0 firearm/cannon/impact/water SFX & crisp edge-to-edge HUD
 */
(function () {
  const FFA_HALF_X = 34.0;
  const FFA_HALF_Z = 34.0;
  const CTF_HALF_X = 44.0;
  const CTF_HALF_Z = 28.0;
  const POND_RADIUS = 4.4;
  const TANK_COLLISION_R = 1.05;
  const TANK_HIT_R = 0.94;
  const BASE_MAX_HP = 120;
  const MATCH_DURATION = 300;
  const RESPAWN_DELAY = 2.5;
  const INVULN_DURATION = 3.0;
  const CTF_WIN_SCORE = 3;
  const FLAG_AUTO_RETURN = 15.0;

  const C = (x, z, r, kind) => (kind ? { x, z, r, kind } : { x, z, r });
  const B = (x, z, hw, hd, kind, rot) => {
    const o = { x, z, hw, hd };
    if (kind) o.kind = kind;
    if (rot !== undefined) o.rot = rot;
    return o;
  };
  const T = (x, z, style, r = 1.15) => ({ x, z, r, style });

  // 3 Distinct Larger Arenas — each with dense FFA layout AND symmetric CTF layout!
  const ARENAS = [
    {
      name: 'المرج',
      pond: POND_RADIUS,
      floor: 0xffffff,
      ground: 0x458936,
      wall: 0x8b95a2,
      obs: [
        // Inner ring trees
        T(-8.8,  -8.4, 'oak'),
        T( 8.8,  -8.4, 'pine'),
        T( 8.8,   8.4, 'oak'),
        T(-8.8,   8.4, 'pine'),
        // Outer tactical cover trees
        T(-15.2,  0.0, 'pine', 1.2),
        T( 15.2,  0.0, 'oak',  1.2),
        T(  0.0,-15.0, 'oak',  1.15),
        T(  0.0, 15.0, 'pine', 1.15),
        // Low stone cover bunkers for crossfire
        B(-9.5,   0.0, 0.65, 2.5),
        B( 9.5,   0.0, 0.65, 2.5),
        B( 0.0,  -9.5, 2.5, 0.65),
        B( 0.0,   9.5, 2.5, 0.65),
        B(-14.5,-13.5, 2.0, 0.65),
        B( 14.5, 13.5, 2.0, 0.65),
        B(-14.5, 13.5, 0.65, 2.0),
        B( 14.5,-13.5, 0.65, 2.0)
      ],
      ctfObs: [
        // Midfield flanking trees around central pond
        T(-9.0,  -8.2, 'oak'),
        T( 9.0,  -8.2, 'oak'),
        T(-9.0,   8.2, 'pine'),
        T( 9.0,   8.2, 'pine'),
        T( 0.0, -14.2, 'pine', 1.2),
        T( 0.0,  14.2, 'oak',  1.2),
        // Midfield stone barricades
        B(-8.5,   0.0, 0.65, 2.6),
        B( 8.5,   0.0, 0.65, 2.6),
        B(-15.0, -9.8, 2.6, 0.65),
        B( 15.0, -9.8, 2.6, 0.65),
        B(-15.0,  9.8, 2.6, 0.65),
        B( 15.0,  9.8, 2.6, 0.65),
        // Defensive base bunkers (keep x = ±26.5, z = 0 clear!)
        B(-20.5, -4.6, 0.7, 2.4),
        B(-20.5,  4.6, 0.7, 2.4),
        B( 20.5, -4.6, 0.7, 2.4),
        B( 20.5,  4.6, 0.7, 2.4),
        T(-24.2,-13.8, 'pine', 1.15),
        T(-24.2, 13.8, 'oak',  1.15),
        T( 24.2,-13.8, 'oak',  1.15),
        T( 24.2, 13.8, 'pine', 1.15)
      ]
    },
    {
      name: 'الصحراء',
      pond: 0,
      floor: 0xf4cf92,
      ground: 0xc99a5b,
      wall: 0xb08455,
      obs: [
        // 4 Tactical L-shaped corner bunkers framing the open central combat platform (0,0)
        B(-10.0, -10.0, 1.75, 1.55, 'bunker', 0),
        B( 10.0, -10.0, 1.75, 1.55, 'bunker', Math.PI / 2),
        B( 10.0,  10.0, 1.75, 1.55, 'bunker', Math.PI),
        B(-10.0,  10.0, 1.75, 1.55, 'bunker', -Math.PI / 2),
        // 4 Mid-range broken mudbrick walls guarding approaches along the main tank lanes
        B(  0.0, -14.0, 2.45, 0.55, 'mudbrick', 0),
        B(  0.0,  14.0, 2.45, 0.55, 'mudbrick', Math.PI),
        B(-14.0,   0.0, 0.55, 2.45, 'mudbrick', Math.PI / 2),
        B( 14.0,   0.0, 0.55, 2.45, 'mudbrick', -Math.PI / 2),
        // 4 Military concrete barriers creating angled lane cover
        B(-20.0,  -8.0, 0.55, 1.38, 'concrete', Math.PI / 2),
        B( 20.0,   8.0, 0.55, 1.38, 'concrete', Math.PI / 2),
        B( -8.0,  20.0, 1.38, 0.55, 'concrete', 0),
        B(  8.0, -20.0, 1.38, 0.55, 'concrete', 0),
        // 4 Tactical sandbag clusters on outer diagonals
        B(-18.5,  16.5, 1.4, 0.52, 'sandbag', 0),
        B( 18.5, -16.5, 1.4, 0.52, 'sandbag', Math.PI),
        B(-18.5, -16.5, 1.4, 0.52, 'sandbag', 0),
        B( 18.5,  16.5, 1.4, 0.52, 'sandbag', Math.PI),
        // 4 Natural desert rock outcrops breaking up outer flanks
        C(-22.0,   6.0, 1.25, 'rock'),
        C( 22.0,  -6.0, 1.25, 'rock'),
        C(  6.0,  22.0, 1.25, 'rock'),
        C( -6.0, -22.0, 1.25, 'rock')
      ],
      ctfObs: [
        // Flanking corner bunkers guarding midfield around the open central sandstone platform
        B(-10.0,  -9.5, 1.75, 1.55, 'bunker', 0),
        B( 10.0,  -9.5, 1.75, 1.55, 'bunker', Math.PI / 2),
        B( 10.0,   9.5, 1.75, 1.55, 'bunker', Math.PI),
        B(-10.0,   9.5, 1.75, 1.55, 'bunker', -Math.PI / 2),
        // Mid-lane broken mudbrick cover walls
        B(-16.0,   0.0, 0.55, 2.45, 'mudbrick', Math.PI / 2),
        B( 16.0,   0.0, 0.55, 2.45, 'mudbrick', -Math.PI / 2),
        B(  0.0, -14.0, 2.45, 0.55, 'mudbrick', 0),
        B(  0.0,  14.0, 2.45, 0.55, 'mudbrick', Math.PI),
        // Defensive concrete barriers protecting flag approaches
        B(-24.0,  -7.5, 0.55, 1.38, 'concrete', Math.PI / 2),
        B(-24.0,   7.5, 0.55, 1.38, 'concrete', Math.PI / 2),
        B( 24.0,  -7.5, 0.55, 1.38, 'concrete', Math.PI / 2),
        B( 24.0,   7.5, 0.55, 1.38, 'concrete', Math.PI / 2),
        // Outer sandbag nests
        B(-28.0, -16.0, 1.4, 0.52, 'sandbag', 0),
        B(-28.0,  16.0, 1.4, 0.52, 'sandbag', Math.PI),
        B( 28.0, -16.0, 1.4, 0.52, 'sandbag', 0),
        B( 28.0,  16.0, 1.4, 0.52, 'sandbag', Math.PI),
        // Rock outcrops along flanks
        C(-16.5, -16.5, 1.25, 'rock'),
        C( 16.5, -16.5, 1.25, 'rock'),
        C(-16.5,  16.5, 1.25, 'rock'),
        C( 16.5,  16.5, 1.25, 'rock')
      ]
    },
    {
      name: 'المدينة المهدمة',
      pond: 0,
      floor: 0x9aa0ad,
      ground: 0x55585f,
      wall: 0x7b7f8a,
      obs: [
        C(0, 0, 1.45),
        // 4 L-shaped ruined building corners
        B(-12.5, -11.5, 3.0, 0.65),
        B(-15.0,  -9.0, 0.65, 2.0),
        B( 12.5,  11.5, 3.0, 0.65),
        B( 15.0,   9.0, 0.65, 2.0),
        B(-12.5,  11.5, 3.0, 0.65),
        B(-15.0,   9.0, 0.65, 2.0),
        B( 12.5, -11.5, 3.0, 0.65),
        B( 15.0,  -9.0, 0.65, 2.0),
        // Inner street barricades
        B(-5.6,   4.0, 0.65, 2.5),
        B( 5.6,  -4.0, 0.65, 2.5),
        B(-5.6,  -4.0, 2.5, 0.65),
        B( 5.6,   4.0, 2.5, 0.65),
        B( 0.0, -14.8, 3.2, 0.65),
        B( 0.0,  14.8, 3.2, 0.65),
        B(-14.5,  0.0, 0.65, 2.4),
        B( 14.5,  0.0, 0.65, 2.4)
      ],
      ctfObs: [
        C(0, 0, 1.6),
        B(0, -12.2, 3.2, 0.65),
        B(0,  12.2, 3.2, 0.65),
        // Midfield ruined walls
        B(-7.5,  -4.5, 0.65, 2.6),
        B( 7.5,  -4.5, 0.65, 2.6),
        B(-7.5,   4.5, 0.65, 2.6),
        B( 7.5,   4.5, 0.65, 2.6),
        // Mid-lane L-bunkers
        B(-14.8, -10.5, 3.0, 0.65),
        B(-14.8,  10.5, 3.0, 0.65),
        B( 14.8, -10.5, 3.0, 0.65),
        B( 14.8,  10.5, 3.0, 0.65),
        C(-14.8,   0.0, 1.45),
        C( 14.8,   0.0, 1.45),
        // Base defensive walls
        B(-20.8,  -5.4, 0.65, 2.6),
        B(-20.8,   5.4, 0.65, 2.6),
        B( 20.8,  -5.4, 0.65, 2.6),
        B( 20.8,   5.4, 0.65, 2.6),
        B(-24.8, -12.5, 2.2, 0.65),
        B(-24.8,  12.5, 2.2, 0.65),
        B( 24.8, -12.5, 2.2, 0.65),
        B( 24.8,  12.5, 2.2, 0.65)
      ]
    },
    {
      name: 'القلعة الجليدية',
      pond: 0,
      floor: 0xdce8f2,
      ground: 0x7b98b4,
      wall: 0x9fb8cf,
      obs: [
        C(0, 0, 1.8),
        B(-10.5, -9.5, 3.0, 0.8), B(10.5, -9.5, 3.0, 0.8),
        B(-10.5,  9.5, 3.0, 0.8), B(10.5,  9.5, 3.0, 0.8),
        B(-19.0,  0.0, 0.85, 3.4), B(19.0,  0.0, 0.85, 3.4),
        B(0.0, -18.5, 3.6, 0.85), B(0.0,  18.5, 3.6, 0.85),
        C(-18.0, -16.0, 1.6), C(18.0, -16.0, 1.6),
        C(-18.0,  16.0, 1.6), C(18.0,  16.0, 1.6),
        T(-24.0, -10.0, 'pine'), T(24.0, -10.0, 'pine'),
        T(-24.0,  10.0, 'pine'), T(24.0,  10.0, 'pine'),
        B(-25.5, -22.0, 2.8, 0.8), B(25.5, -22.0, 2.8, 0.8),
        B(-25.5,  22.0, 2.8, 0.8), B(25.5,  22.0, 2.8, 0.8)
      ],
      ctfObs: [
        C(0, 0, 1.9),
        B(-11.0, -10.0, 3.2, 0.8), B(11.0, -10.0, 3.2, 0.8),
        B(-11.0,  10.0, 3.2, 0.8), B(11.0,  10.0, 3.2, 0.8),
        B(-20.0, 0.0, 0.85, 3.5), B(20.0, 0.0, 0.85, 3.5),
        C(-20.0, -16.0, 1.7), C(20.0, -16.0, 1.7),
        C(-20.0,  16.0, 1.7), C(20.0,  16.0, 1.7),
        B(-30.0, -7.0, 0.85, 3.0), B(-30.0, 7.0, 0.85, 3.0),
        B( 30.0, -7.0, 0.85, 3.0), B( 30.0, 7.0, 0.85, 3.0),
        T(-34.0, -17.0, 'pine'), T(34.0, -17.0, 'pine'),
        T(-34.0,  17.0, 'pine'), T(34.0,  17.0, 'pine')
      ]
    },
    {
      name: 'البركان',
      pond: 0,
      floor: 0x4b443e,
      ground: 0x2d211e,
      wall: 0x5c534c,
      obs: [
        C(0, 0, 2.0),
        B(-11.5, -8.5, 3.2, 0.85), B(11.5,  8.5, 3.2, 0.85),
        B(-11.5,  8.5, 0.85, 3.2), B(11.5, -8.5, 0.85, 3.2),
        C(-20.0, -17.0, 1.8), C(20.0, -17.0, 1.8),
        C(-20.0,  17.0, 1.8), C(20.0,  17.0, 1.8),
        B(-22.0,  0.0, 0.85, 3.6), B(22.0,  0.0, 0.85, 3.6),
        B(0.0, -21.0, 3.8, 0.85), B(0.0,  21.0, 3.8, 0.85),
        T(-26.0, -11.0, 'dead'), T(26.0, -11.0, 'dead'),
        T(-26.0,  11.0, 'dead'), T(26.0,  11.0, 'dead'),
        C(-12.0, -24.0, 1.6), C(12.0, -24.0, 1.6),
        C(-12.0,  24.0, 1.6), C(12.0,  24.0, 1.6)
      ],
      ctfObs: [
        C(0, 0, 2.1),
        B(-12.5, -11.0, 3.4, 0.85), B(12.5, -11.0, 3.4, 0.85),
        B(-12.5,  11.0, 3.4, 0.85), B(12.5,  11.0, 3.4, 0.85),
        B(-21.5, 0.0, 0.9, 3.6), B(21.5, 0.0, 0.9, 3.6),
        C(-21.0, -17.5, 1.8), C(21.0, -17.5, 1.8),
        C(-21.0,  17.5, 1.8), C(21.0,  17.5, 1.8),
        B(-31.5, -8.0, 0.9, 3.2), B(-31.5, 8.0, 0.9, 3.2),
        B( 31.5, -8.0, 0.9, 3.2), B( 31.5, 8.0, 0.9, 3.2),
        T(-35.0, -18.0, 'dead'), T(35.0, -18.0, 'dead'),
        T(-35.0,  18.0, 'dead'), T(35.0,  18.0, 'dead')
      ]
    }
  ];

  // Exact Circle-vs-Circle and Circle-vs-AABB push-out collision solver
  function pushOut(o, x, z, rad) {
    if (o.r) {
      const dx = x - o.x, dz = z - o.z;
      const d = Math.hypot(dx, dz);
      const minD = o.r + rad;
      if (d >= minD) return null;
      return { px: d > 0.001 ? dx / d : 1, pz: d > 0.001 ? dz / d : 0, depth: minD - d };
    }
    const cx = Math.max(o.x - o.hw, Math.min(x, o.x + o.hw));
    const cz = Math.max(o.z - o.hd, Math.min(z, o.z + o.hd));
    const dx = x - cx, dz = z - cz;
    const d = Math.hypot(dx, dz);
    if (d > 0.0001) {
      return d < rad ? { px: dx / d, pz: dz / d, depth: rad - d } : null;
    }
    const ex = o.hw - Math.abs(x - o.x);
    const ez = o.hd - Math.abs(z - o.z);
    return ex < ez
      ? { px: Math.sign(x - o.x) || 1, pz: 0, depth: ex + rad }
      : { px: 0, pz: Math.sign(z - o.z) || 1, depth: ez + rad };
  }

  function getFfaSpawns(hx, hz) {
    const sx = hx - 7.8, sz = hz - 7.8;
    return [
      { x: -sx, z:  sz },
      { x:  sx, z:  sz },
      { x:  sx, z: -sz },
      { x: -sx, z: -sz },
      { x:   0, z:  sz },
      { x:   0, z: -sz },
      { x: -sx, z:   0 },
      { x:  sx, z:   0 }
    ];
  }

  function getCtfTeamSpawns(team, hx, hz) {
    const side = team === 'A' ? -1 : 1;
    const bx = side * (hx - 3.4);
    const fx = side * (hx - 7.5);
    return [
      { x: bx, z: -6.5 },
      { x: bx, z:  6.5 },
      { x: fx, z: -13.0 },
      { x: fx, z:  13.0 },
      { x: bx, z: -14.5 },
      { x: bx, z:  14.5 }
    ];
  }

  function getPickupPads(mode, hx, hz) {
    if (mode === 'ctf') {
      return [
        { x:   0.0, z:  -6.5 },
        { x:   0.0, z:   6.5 },
        { x:   0.0, z: -16.8 },
        { x:   0.0, z:  16.8 },
        { x: -11.5, z:   0.0 },
        { x:  11.5, z:   0.0 },
        { x: -11.5, z: -15.2 },
        { x:  11.5, z: -15.2 },
        { x: -11.5, z:  15.2 },
        { x:  11.5, z:  15.2 },
        { x: -18.5, z:  -6.5 },
        { x:  18.5, z:  -6.5 },
        { x: -18.5, z:   6.5 },
        { x:  18.5, z:   6.5 }
      ];
    }
    return [
      { x:   0.0, z: -12.2 },
      { x:   0.0, z:  12.2 },
      { x: -12.2, z:   0.0 },
      { x:  12.2, z:   0.0 },
      { x:  -6.8, z:   6.8 },
      { x:   6.8, z:  -6.8 },
      { x:  -6.8, z:  -6.8 },
      { x:   6.8, z:   6.8 },
      { x: -17.5, z:  -8.0 },
      { x:  17.5, z:   8.0 },
      { x: -17.5, z:   8.0 },
      { x:  17.5, z:  -8.0 },
      { x:  -8.0, z: -17.5 },
      { x:   8.0, z:  17.5 }
    ];
  }

  const TANK_COLORS = [
    { hex: 0x2563eb, dark: 0x1d4ed8, css: '#3b82f6', name: 'أزرق' },
    { hex: 0xdc2626, dark: 0xb91c1c, css: '#ef4444', name: 'أحمر' },
    { hex: 0xd97706, dark: 0xb45309, css: '#f59e0b', name: 'ذهبي' },
    { hex: 0x16a34a, dark: 0x15803d, css: '#22c55e', name: 'أخضر' },
    { hex: 0x9333ea, dark: 0x7e22ce, css: '#a855f7', name: 'بنفسجي' },
    { hex: 0x0891b2, dark: 0x0e7490, css: '#06b6d4', name: 'سماوي' },
    { hex: 0xdb2777, dark: 0xbe185d, css: '#ec4899', name: 'وردي' },
    { hex: 0x65a30d, dark: 0x4d7c0f, css: '#84cc16', name: 'ليموني' }
  ];

  const TEAM_PALETTES = {
    A: [
      { hex: 0x2563eb, dark: 0x1d4ed8, css: '#3b82f6' },
      { hex: 0x0284c7, dark: 0x0369a1, css: '#38bdf8' },
      { hex: 0x3b82f6, dark: 0x1e40af, css: '#60a5fa' },
      { hex: 0x1d4ed8, dark: 0x1e3a8a, css: '#2563eb' }
    ],
    B: [
      { hex: 0xdc2626, dark: 0xb91c1c, css: '#ef4444' },
      { hex: 0xe11d48, dark: 0xbe123c, css: '#fb7185' },
      { hex: 0xea580c, dark: 0xc2410c, css: '#f97316' },
      { hex: 0xb91c1c, dark: 0x991b1b, css: '#dc2626' }
    ]
  };

  // Crisp Monochrome/Duotone SVG Icons (Zero Emojis!)
  const SVG_ICONS = {
    pistol:  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    smg:     '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h15l3 2-3 2H8l-2 5H3l1-5H3v-4z"/><path d="M10 14v4M14 14v3"/></svg>',
    rocket:  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
    sniper:  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>',
    shotgun: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h7"/><path d="M10 12l9-5M10 12l10 0M10 12l9 5"/><circle cx="20" cy="7" r="1" fill="currentColor"/><circle cx="21" cy="12" r="1" fill="currentColor"/><circle cx="20" cy="17" r="1" fill="currentColor"/></svg>',
    cryo:    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07"/></svg>',
    mine:    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>',
    freeze:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9 12 2"/></svg>',
    medkit:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    shield:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    turbo:   '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
  };

  const WEAPONS = {
    pistol: {
      id: 'pistol', svg: SVG_ICONS.pistol, name: 'مدفع خفيف', color: 0xe2e8f0, css: '#60a5fa',
      cd: 0.40, ammo: Infinity, range: 18.0, speed: 19.5, dmg: 15
    },
    smg: {
      id: 'smg', svg: SVG_ICONS.smg, name: 'رشاش سريع', color: 0xf59e0b, css: '#f59e0b',
      cd: 0.13, ammo: 36, range: 16.0, speed: 22.5, dmg: 9
    },
    rocket: {
      id: 'rocket', svg: SVG_ICONS.rocket, name: 'قاذفة صواريخ', color: 0xef4444, css: '#ef4444',
      cd: 1.05, ammo: 7, range: 26.5, speed: 16.0, dmg: 38, splash: 3.4
    },
    sniper: {
      id: 'sniper', svg: SVG_ICONS.sniper, name: 'قناص بعيد', color: 0x10b981, css: '#10b981',
      cd: 1.25, ammo: 6, range: 38.0, speed: 0, dmg: 54
    },
    shotgun: {
      id: 'shotgun', svg: SVG_ICONS.shotgun, name: 'شوتجن مدفعي', color: 0xf97316, css: '#f97316',
      cd: 0.86, ammo: 7, range: 12.0, speed: 19.0, dmg: 13
    }
  };

  const PICKUP_DEFS = [
    { type: 'smg',     kind: 'weapon', svg: SVG_ICONS.smg,     label: 'رشاش',         color: 0xf59e0b, css: '#f59e0b', weight: 17 },
    { type: 'rocket',  kind: 'weapon', svg: SVG_ICONS.rocket,  label: 'صاروخ',        color: 0xef4444, css: '#ef4444', weight: 17 },
    { type: 'sniper',  kind: 'weapon', svg: SVG_ICONS.sniper,  label: 'قناص',         color: 0x10b981, css: '#10b981', weight: 15 },
    { type: 'shotgun', kind: 'weapon', svg: SVG_ICONS.shotgun, label: 'شوتجن',        color: 0xf97316, css: '#f97316', weight: 14 },
    { type: 'mine',    kind: 'gadget', svg: SVG_ICONS.mine,    label: 'ألغام +2',     color: 0xf59e0b, css: '#fbbf24', weight: 18 },
    { type: 'freeze',  kind: 'gadget', svg: SVG_ICONS.cryo,    label: 'تجميد +1',     color: 0x22d3ee, css: '#67e8f9', weight: 17 },
    { type: 'medkit',  kind: 'buff',   svg: SVG_ICONS.medkit,  label: 'إصلاح +1',     color: 0x22c55e, css: '#22c55e', weight: 16 },
    { type: 'shield',  kind: 'buff',   svg: SVG_ICONS.shield,  label: 'درع',          color: 0x3b82f6, css: '#3b82f6', weight: 11 },
    { type: 'turbo',   kind: 'buff',   svg: SVG_ICONS.turbo,   label: 'تيربو',        color: 0xeab308, css: '#eab308', weight: 12 }
  ];

  function pickWeightedPickup() {
    const total = PICKUP_DEFS.reduce((s, d) => s + d.weight, 0);
    let r = Math.random() * total;
    for (const d of PICKUP_DEFS) {
      r -= d.weight;
      if (r <= 0) return d;
    }
    return PICKUP_DEFS[0];
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function lerpAngle(a, b, t) {
    return a + normalizeAngle(b - a) * t;
  }

  // ============================================================================
  // HAND-PAINTED PROCEDURAL WORLD TEXTURES (Dedicated per Arena!)
  // ============================================================================
  function createArenaFloorTexture(arenaIdx = 0) {
    const c = document.createElement('canvas');
    c.width = 2048; c.height = 2048;
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    const S = 1024;
    const drawCurveRoads = (roadColor, edgeColor, w, dashed = false) => {
      const drawPaths = (stroke, lw, dash = []) => {
        ctx.save();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash(dash);
        // Center circular ring
        ctx.beginPath(); ctx.arc(512, 512, 165, 0, Math.PI * 2); ctx.stroke();
        // Horizontal main lane
        ctx.beginPath(); ctx.moveTo(0, 512); ctx.bezierCurveTo(220, 440, 320, 512, 347, 512); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(677, 512); ctx.bezierCurveTo(704, 512, 804, 584, 1024, 512); ctx.stroke();
        // Vertical lane
        ctx.beginPath(); ctx.moveTo(512, 0); ctx.bezierCurveTo(448, 190, 512, 290, 512, 347); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(512, 677); ctx.bezierCurveTo(512, 734, 576, 834, 512, 1024); ctx.stroke();
        // Diagonal sweeping flank roads
        ctx.beginPath(); ctx.moveTo(140, 140); ctx.quadraticCurveTo(320, 260, 405, 390); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(884, 884); ctx.quadraticCurveTo(704, 764, 619, 634); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(884, 140); ctx.quadraticCurveTo(704, 260, 619, 390); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(140, 884); ctx.quadraticCurveTo(320, 764, 405, 634); ctx.stroke();
        ctx.restore();
      };
      if (edgeColor) { drawPaths(edgeColor, w + 26); drawPaths(edgeColor, w + 12); }
      drawPaths(roadColor, w);
      if (dashed) drawPaths('rgba(255,255,255,0.58)', 6, [22, 22]);
    };

    const drawNoise = (n, colA, colB, rMin, rMax) => {
      for (let i = 0; i < n; i++) {
        const x = (i * 197.3 + 23) % S;
        const y = (i * 313.7 + (i % 7) * 43) % S;
        const r = rMin + ((i * 29) % Math.max(1, rMax - rMin));
        const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
        g.addColorStop(0, i % 2 === 0 ? colA : colB);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    };

    if (arenaIdx === 1) {
      // DESERT — rich Sahara ochre sand, fine grain, deep swept dirt roads & chevron tank tracks (NO zebra stripes!)
      const bg = ctx.createRadialGradient(512, 512, 60, 512, 512, 740);
      bg.addColorStop(0, '#C68A46'); bg.addColorStop(0.55, '#B27636'); bg.addColorStop(1, '#8F5A26');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
      // Soft dune shadow & sunlit sand washes
      drawNoise(260, 'rgba(222,172,102,0.13)', 'rgba(110,64,22,0.16)', 24, 96);
      // Fine organic sand speckle grain
      for (let i = 0; i < 2400; i++) {
        const gx = (i * 131.7 + (i % 13) * 19) % S;
        const gy = (i * 257.3 + (i % 17) * 31) % S;
        const r = 0.9 + (i % 3) * 0.55;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(92,52,18,0.22)' : i % 3 === 1 ? 'rgba(232,186,118,0.16)' : 'rgba(138,88,36,0.18)';
        ctx.fillRect(gx, gy, r * 1.4, r);
      }
      // Swept darker dirt lanes with soft sandy shoulders
      drawCurveRoads('#865325', 'rgba(116,74,32,0.34)', 94, false);
      // Realistic twin tank-track chevron ruts along the curved roads
      ctx.save();
      ctx.strokeStyle = 'rgba(72, 42, 16, 0.42)';
      ctx.lineWidth = 7;
      ctx.setLineDash([4, 7]);
      [-20, 20].forEach(off => {
        ctx.beginPath(); ctx.arc(512, 512, 165 + off, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 512 + off); ctx.bezierCurveTo(220, 440 + off, 320, 512 + off, 347, 512 + off); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(677, 512 + off); ctx.bezierCurveTo(704, 512 + off, 804, 584 + off, 1024, 512 + off); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(512 + off, 0); ctx.bezierCurveTo(448 + off, 190, 512 + off, 290, 512 + off, 347); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(512 + off, 677); ctx.bezierCurveTo(512 + off, 734, 576 + off, 834, 512 + off, 1024); ctx.stroke();
      });
      // Soft diagonal flank tracks
      [-14, 14].forEach(off => {
        ctx.beginPath(); ctx.moveTo(140 + off, 140); ctx.quadraticCurveTo(320 + off, 260, 405 + off, 390); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(884 + off, 884); ctx.quadraticCurveTo(704 + off, 764, 619 + off, 634); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(884 + off, 140); ctx.quadraticCurveTo(704 + off, 260, 619 + off, 390); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(140 + off, 884); ctx.quadraticCurveTo(320 + off, 764, 405 + off, 634); ctx.stroke();
      });
      ctx.restore();
      // Subtle scattered desert pebbles & dry scrub specks
      for (let i = 0; i < 240; i++) {
        const px = (i * 173.9 + 51) % S;
        const py = (i * 293.3 + 27) % S;
        const pr = 1.6 + (i % 4) * 1.1;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(84, 54, 24, 0.38)' : i % 3 === 1 ? 'rgba(116, 80, 42, 0.30)' : 'rgba(92, 92, 46, 0.28)';
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      }
      // Center sandstone plaza pad
      const pad = ctx.createRadialGradient(512, 512, 18, 512, 512, 96);
      pad.addColorStop(0, '#B57B3E'); pad.addColorStop(1, '#8C5828');
      ctx.fillStyle = pad; ctx.beginPath(); ctx.arc(512, 512, 92, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6E4520'; ctx.lineWidth = 10; ctx.stroke();
    } else if (arenaIdx === 2) {
      // CITY — warm tiled sidewalk plazas + slate asphalt roads + crosswalks
      ctx.fillStyle = '#d3cbb9'; ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = 'rgba(130,120,104,0.24)'; ctx.lineWidth = 2;
      for (let p = 0; p < S; p += 48) {
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(S, p); ctx.stroke();
      }
      drawCurveRoads('#5b626c', '#b4ac9a', 112, true);
      // Crosswalks at 4 approaches
      ctx.fillStyle = 'rgba(245,245,245,0.72)';
      for (let k = -28; k <= 28; k += 14) {
        ctx.fillRect(250, 512 + k - 3, 28, 7);
        ctx.fillRect(746, 512 + k - 3, 28, 7);
        ctx.fillRect(512 + k - 3, 250, 7, 28);
        ctx.fillRect(512 + k - 3, 746, 7, 28);
      }
      ctx.fillStyle = '#c9c1af'; ctx.beginPath(); ctx.arc(512, 512, 95, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#948c7c'; ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = '#e5dfd0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(512, 512, 62, 0, Math.PI * 2); ctx.stroke();
    } else if (arenaIdx === 3) {
      // ICE CASTLE — soft snow drifts + blue-grey cobble lanes + frozen center pond
      const bg = ctx.createRadialGradient(512, 512, 50, 512, 512, 720);
      bg.addColorStop(0, '#d4e6f4'); bg.addColorStop(0.65, '#b8d1e4'); bg.addColorStop(1, '#9ab9d1');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
      drawNoise(160, 'rgba(255,255,255,0.34)', 'rgba(155,190,218,0.18)', 22, 80);
      drawCurveRoads('#96aebf', 'rgba(120,150,175,0.36)', 82, false);
      // Subtle cobble stones on ring
      ctx.strokeStyle = 'rgba(235,246,255,0.4)'; ctx.lineWidth = 2;
      for (let a = 0; a < Math.PI * 2; a += 0.14) {
        ctx.beginPath();
        ctx.moveTo(512 + Math.cos(a) * 128, 512 + Math.sin(a) * 128);
        ctx.lineTo(512 + Math.cos(a) * 202, 512 + Math.sin(a) * 202);
        ctx.stroke();
      }
      const pond = ctx.createRadialGradient(512, 512, 10, 512, 512, 92);
      pond.addColorStop(0, '#78c3df'); pond.addColorStop(1, '#4d92b4');
      ctx.fillStyle = pond; ctx.beginPath(); ctx.arc(512, 512, 92, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#cde6f5'; ctx.lineWidth = 10; ctx.stroke();
      // Ice cracks
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(470, 490); ctx.lineTo(510, 515); ctx.lineTo(548, 488); ctx.moveTo(510, 515); ctx.lineTo(525, 560); ctx.stroke();
    } else if (arenaIdx === 4) {
      // VOLCANO — dark volcanic basalt earth + warm terracotta dirt roads + organic subtle glowing magma veins!
      const bg = ctx.createRadialGradient(512, 512, 50, 512, 512, 740);
      bg.addColorStop(0, '#554c45'); bg.addColorStop(0.55, '#433b35'); bg.addColorStop(1, '#2f2824');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
      drawNoise(220, 'rgba(98,86,76,0.22)', 'rgba(30,24,20,0.28)', 14, 58);

      // Organic glowing lava cracks (sparse & artistic — NO harsh honeycomb!)
      const cracks = [
        [[80, 180], [160, 230], [210, 290], [250, 280]],
        [[820, 120], [770, 210], [840, 290]],
        [[110, 740], [220, 710], [270, 790], [340, 810]],
        [[780, 720], [860, 680], [920, 760]],
        [[300, 90], [360, 150], [330, 210]],
        [[690, 890], [640, 820], [710, 770]]
      ];
      cracks.forEach(pts => {
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); pts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
        ctx.strokeStyle = 'rgba(255, 88, 16, 0.35)'; ctx.lineWidth = 18; ctx.stroke();
        ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 6; ctx.stroke();
        ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.restore();
      });

      // Sweeping warm terracotta dirt roads matching the user's Volcano reference render!
      drawCurveRoads('#9e6237', 'rgba(62,38,24,0.48)', 84, false);
      drawNoise(90, 'rgba(182,118,68,0.16)', 'rgba(110,64,34,0.16)', 8, 22);
      ctx.fillStyle = '#6c4932'; ctx.beginPath(); ctx.arc(512, 512, 92, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#58514b'; ctx.lineWidth = 14; ctx.stroke();
    } else {
      // MEADOW — calm sunlit grass + sweeping curved sandy dirt paths + wildflowers
      const bg = ctx.createRadialGradient(512, 512, 40, 512, 512, 740);
      bg.addColorStop(0, '#5a8e3d'); bg.addColorStop(0.55, '#487630'); bg.addColorStop(1, '#396125');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
      drawNoise(220, 'rgba(155,204,96,0.16)', 'rgba(58,98,36,0.14)', 18, 66);
      drawCurveRoads('#c39e62', 'rgba(92,74,40,0.42)', 82, false);
      // Tiny meadow wildflowers
      for (let i = 0; i < 60; i++) {
        const x = (i * 173.1 + 40) % S;
        const y = (i * 259.7 + 70) % S;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,252,210,0.65)' : 'rgba(255,230,130,0.55)';
        ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#cbb07d'; ctx.beginPath(); ctx.arc(512, 512, 92, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#9b8d72'; ctx.lineWidth = 12; ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return tex;
  }

  function createWaterTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
    g.addColorStop(0, '#7dd3fc');
    g.addColorStop(0.6, '#38bdf8');
    g.addColorStop(1, '#0284c7');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
    ctx.lineWidth = 4;
    for (let y = 20; y < 256; y += 36) {
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 24) {
        const wy = y + Math.sin(x * 0.05 + y * 0.04) * 6;
        if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function createAoShadowTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    g.addColorStop(0, 'rgba(10, 14, 10, 0.52)');
    g.addColorStop(0.65, 'rgba(10, 14, 10, 0.22)');
    g.addColorStop(1, 'rgba(10, 14, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function createStoneWallTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    for (let row = 0; row < 2; row++) {
      const y = row * 32;
      const offset = row === 1 ? 32 : 0;
      for (let x = -32; x < 288; x += 64) {
        ctx.fillStyle = ((x + row * 17) % 128 === 0) ? '#b6c2cf' : '#9aa7b8';
        ctx.fillRect(x + offset + 2, y + 2, 60, 28);
        ctx.strokeRect(x + offset, y, 64, 32);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 1);
    return tex;
  }

  function createCrateTexture(hexCss) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b07d4f';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#6f4518';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);
    ctx.beginPath();
    ctx.moveTo(10, 10); ctx.lineTo(118, 118);
    ctx.moveTo(118, 10); ctx.lineTo(10, 118);
    ctx.stroke();
    ctx.fillStyle = hexCss;
    ctx.fillRect(36, 36, 56, 56);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, 56, 56);
    return new THREE.CanvasTexture(c);
  }

  // ============================================================================
  // MINI-TANKS 3D ENGINE
  // ============================================================================

  // Shared cache for HD GLB models & seamless PBR textures (loaded once, cloned instantaneously!)
  const _glbCache = new Map();
  const _glbLoading = new Map();
  const _pbrTexCache = new Map();
  const HD_TANK_COLOR_MAP = {
    0x2563eb: 'blue', 0x0284c7: 'blue', 0x3b82f6: 'blue', 0x1d4ed8: 'blue',
    0xdc2626: 'red',  0xe11d48: 'red',
    0xd97706: 'gold', 0xea580c: 'orange',
    0x16a34a: 'green', 0x65a30d: 'olive',
    0x9333ea: 'purple',
    0x0891b2: 'blue', 0xdb2777: 'purple'
  };
  function _getGltfLoader() {
    if (!window.THREE || !window.THREE.GLTFLoader) return null;
    if (!window._sharedGltfLoader) window._sharedGltfLoader = new window.THREE.GLTFLoader();
    return window._sharedGltfLoader;
  }
  function tunePbrMaterials(root, roughness, metalness, isColor = true, envIntensity = 0.22, tintHex = null) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m || !m.isMeshStandardMaterial) return;
        m.roughness = roughness;
        m.metalness = metalness;
        if ('envMapIntensity' in m) m.envMapIntensity = envIntensity;
        if (tintHex !== null && m.color) {
          m.color.setHex(tintHex);
        }
        if (isColor && m.map) {
          if ('colorSpace' in m.map && THREE.SRGBColorSpace) m.map.colorSpace = THREE.SRGBColorSpace;
          else if (THREE.sRGBEncoding) m.map.encoding = THREE.sRGBEncoding;
        }
        m.needsUpdate = true;
      });
    });
  }

  // Generate seamless world-scale box-projected UVs on GLB meshes lacking TEXCOORD_0
  function ensureBoxUVs(geo, uvScale = 0.45) {
    if (!geo || geo.attributes.uv || !geo.attributes.position) return;
    const pos = geo.attributes.position;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ax = Math.abs(norm.getX(i)), ay = Math.abs(norm.getY(i)), az = Math.abs(norm.getZ(i));
      let u = 0, v = 0;
      if (ay >= ax && ay >= az) { u = x * uvScale; v = z * uvScale; }
      else if (ax >= az)        { u = z * uvScale; v = y * uvScale; }
      else                      { u = x * uvScale; v = y * uvScale; }
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = v;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  // Wrap/center a cloned GLB so X/Z sit centered on origin and minY sits flush at y=0
  function prepareDesertGlb(clone, opts = {}) {
    const { centerXZ = true, alignY = true, uvScale = 0.45, mapUrl = null, normalUrl = null, roughnessUrl = null, roughness = 0.90, metalness = 0.05, envIntensity = 0.14, tintHex = 0xffffff, normalScale = 0.55 } = opts;
    const box = new THREE.Box3().setFromObject(clone);
    if (!box.isEmpty()) {
      const cx = centerXZ ? (box.min.x + box.max.x) * 0.5 : 0;
      const cz = centerXZ ? (box.min.z + box.max.z) * 0.5 : 0;
      const minY = alignY ? box.min.y : 0;
      clone.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        obj.geometry = obj.geometry.clone();
        obj.geometry.translate(-cx, -minY, -cz);
        ensureBoxUVs(obj.geometry, uvScale);
      });
    }
    const mapTex = mapUrl ? loadPbrTex(mapUrl, 1, 1, true) : null;
    const normTex = normalUrl ? loadPbrTex(normalUrl, 1, 1, false) : null;
    const roughTex = roughnessUrl ? loadPbrTex(roughnessUrl, 1, 1, false) : null;
    clone.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mat = new THREE.MeshStandardMaterial({
        color: tintHex,
        map: mapTex,
        normalMap: normTex,
        normalScale: new THREE.Vector2(normalScale, normalScale),
        roughnessMap: roughTex,
        roughness,
        metalness,
        envMapIntensity: envIntensity
      });
      obj.material = mat;
    });
    return clone;
  }

  function loadGlbCached(url) {
    if (_glbCache.has(url)) return Promise.resolve(_glbCache.get(url));
    if (_glbLoading.has(url)) return _glbLoading.get(url);
    const loader = _getGltfLoader();
    if (!loader) return Promise.resolve(null);
    const pr = new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => {
          _glbCache.set(url, gltf.scene);
          _glbLoading.delete(url);
          resolve(gltf.scene);
        },
        undefined,
        () => { _glbLoading.delete(url); resolve(null); }
      );
    });
    _glbLoading.set(url, pr);
    return pr;
  }
  function loadPbrTex(url, rx, ry, isColor) {
    const key = `${url}|${rx}|${ry}`;
    if (_pbrTexCache.has(key)) return _pbrTexCache.get(key);
    const tl = new THREE.TextureLoader();
    const tex = tl.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    if (isColor) { if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace; else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding; }
    tex.anisotropy = 8;
    _pbrTexCache.set(key, tex);
    return tex;
  }

  class NeonJam3D {
    constructor(opts = {}) {
      this.container = opts.container;
      this.hudLayer = opts.hudLayer;
      this.onHudUpdate = opts.onHudUpdate || (() => {});
      this.onMatchOver = opts.onMatchOver || (() => {});
      this.onBanner = opts.onBanner || (() => {});
      this.onNetBroadcast = opts.onNetBroadcast || null;

      this.isHost = true;
      this.myId = 'local';
      this.difficulty = 'normal';
      this.mode = 'ffa'; // 'ffa' | 'ctf'
      this.halfX = FFA_HALF_X;
      this.halfZ = FFA_HALF_Z;
      this.pickupPads = getPickupPads('ffa', FFA_HALF_X, FFA_HALF_Z);

      this.running = false;
      this.paused = false;
      this._keysUp = this._keysDown = this._keysLeft = this._keysRight = false;
      this.input = { dx: 0, dz: 0, rocket: false, dash: false, mine: false, freeze: false, repair: false, aiming: false, aimX: 0, aimZ: 0 };
      this.rafId = null;
      this.lastTime = 0;
      this.netAccum = 0;
      this.hudAccum = 0;
      this.shakeMag = 0;
      this.timeLeft = MATCH_DURATION;
      this.phase = 'playing';
      this.pickupSpawnTimer = 2.0;

      this.arena = 0;
      this.obstacles = ARENAS[0].obs;
      this.camTarget = { x: 0, z: 0 };

      this.input = { dx: 0, dz: 0, aimX: 0, aimZ: 0, aiming: false, attack: false, rocket: false, dash: false, mine: false, freeze: false, repair: false };
      this.remoteInputs = {};
      this.arenaChoice = 'random';
      this.preferredColorIdx = 0;
      this.floorTextures = {};
      this.aoTex = null;

      this.tanks = [];
      this.projectiles = [];
      this.mines = [];
      this.events = [];
      this.pickups = [];
      this.particles = [];
      this.fxList = [];
      this.clouds = [];
      this.treadPool = [];
      this.treadCursor = 0;
      this.ctfBaseRings = [];
      this.crateTexCache = new Map();

      this.teamScores = { A: 0, B: 0 };
      this.flags = null;
      this.flagMeshes = {};
      this.objArrow = null;
      this.enemyPip = null;
      this.aimLineMesh = null;

      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.tankMeshes = new Map();
      this.projMeshes = new Map();
      this.mineMeshes = new Map();
      this.pickupMeshes = new Map();
      this.pickupLabels = new Map();
      this.labelEls = new Map();
      this.pondMesh = null;
      this.waterTexture = null;
      this.clockElapsed = 0;

      this._onResize = () => this.resize();
      this._onKeyDown = (e) => this._handleKey(e, true);
      this._onKeyUp = (e) => this._handleKey(e, false);
    }

    setPaused(p) {
      this.paused = Boolean(p);
      if (this.paused) {
        window.soundFX?.engine?.(-1);
      } else {
        this.lastTime = performance.now();
      }
    }

    _isEnemy(a, b) {
      if (!a || !b || a.id === b.id) return false;
      if (this.mode === 'ctf' && a.team && b.team && a.team === b.team) return false;
      return true;
    }

    _solidAt(x, z, rad) {
      for (const o of this.obstacles) {
        if (pushOut(o, x, z, rad)) return true;
      }
      return false;
    }

    _blocked(x1, z1, x2, z2) {
      const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.35);
      for (let i = 1; i < n; i++) {
        if (this._solidAt(x1 + (x2 - x1) * i / n, z1 + (z2 - z1) * i / n, 0.14)) return true;
      }
      return false;
    }

    init(players, myId, isHost = true, difficulty = 'normal', mode = 'ffa', arenaChoice = 'random', preferredColorIdx = 0) {
      this.destroy();
      if (!this.container || typeof THREE === 'undefined') return false;

      this.isHost = isHost;
      this.myId = myId || 'local';
      this.difficulty = difficulty || 'normal';
      this.mode = mode === 'ctf' ? 'ctf' : 'ffa';
      this.arenaChoice = arenaChoice ?? 'random';
      this.preferredColorIdx = Number.isInteger(preferredColorIdx) ? preferredColorIdx : 0;
      this.paused = false;
      this.halfX = this.mode === 'ctf' ? CTF_HALF_X : FFA_HALF_X;
      this.halfZ = this.mode === 'ctf' ? CTF_HALF_Z : FFA_HALF_Z;
      this.pickupPads = getPickupPads(this.mode, this.halfX, this.halfZ);

      this.timeLeft = MATCH_DURATION;
      this.phase = 'playing';
      this.projectiles = [];
      this.mines = [];
      this.events = [];
      this.pickups = [];
      this.particles = [];
      this.fxList = [];
      this.clouds = [];
      this.treadPool = [];
      this.treadCursor = 0;
      this.ctfBaseRings = [];
      this.remoteInputs = {};
      this.teamScores = { A: 0, B: 0 };
      this.flagMeshes = {};
      this.objArrow = null;
      this.enemyPip = null;
      this.aimLineMesh = null;

      if (this.mode === 'ctf') {
        const baseX = this.halfX - 5.5;
        this.flags = {
          A: { team: 'A', homeX: -baseX, homeZ: 0, x: -baseX, z: 0, status: 'home', carrierId: null, dropTimer: 0 },
          B: { team: 'B', homeX:  baseX, homeZ: 0, x:  baseX, z: 0, status: 'home', carrierId: null, dropTimer: 0 }
        };
      } else {
        this.flags = null;
      }

      this._setupThree();
      this._buildNaturalArena();
      this._initTreadPool();
      this._buildTacticalIndicators();
      if (this.mode === 'ctf') {
        this._buildCtfBasesAndFlags();
      }

      const ffaSpawns = getFfaSpawns(this.halfX, this.halfZ).filter(sp => !this._solidAt(sp.x, sp.z, TANK_COLLISION_R + 0.35));
      const ffaPool = ffaSpawns.length ? ffaSpawns : getFfaSpawns(this.halfX, this.halfZ);
      const teamIdx = { A: 0, B: 0 };
      const teamTotals = {
        A: players.slice(0, 8).filter((p, i) => (p.team === 'A' || (!p.team && i % 2 === 0))).length,
        B: players.slice(0, 8).filter((p, i) => (p.team === 'B' || (!p.team && i % 2 === 1))).length
      };

      const usedFfaColors = new Set();
      this.tanks = players.slice(0, 8).map((p, idx) => {
        const team = this.mode === 'ctf'
          ? (p.team === 'B' ? 'B' : p.team === 'A' ? 'A' : (idx % 2 === 0 ? 'A' : 'B'))
          : null;
        let col, sp, rot0, ti = 0;
        if (this.mode === 'ctf') {
          ti = teamIdx[team]++;
          const pal = TEAM_PALETTES[team];
          col = pal[ti % pal.length];
          const tSpawns = getCtfTeamSpawns(team, this.halfX, this.halfZ)
            .filter(s => !this._solidAt(s.x, s.z, TANK_COLLISION_R + 0.3));
          sp = (tSpawns.length ? tSpawns : getCtfTeamSpawns(team, this.halfX, this.halfZ))[ti % Math.max(1, tSpawns.length)];
          rot0 = team === 'A' ? Math.PI / 2 : -Math.PI / 2;
        } else {
          let cIdx = idx % TANK_COLORS.length;
          if (p.id === this.myId && TANK_COLORS[this.preferredColorIdx]) {
            cIdx = this.preferredColorIdx;
          } else {
            while (usedFfaColors.has(cIdx) && usedFfaColors.size < TANK_COLORS.length) {
              cIdx = (cIdx + 1) % TANK_COLORS.length;
            }
          }
          usedFfaColors.add(cIdx);
          col = TANK_COLORS[cIdx];
          sp = ffaPool[idx % ffaPool.length];
          rot0 = Math.atan2(-sp.x, -sp.z);
        }

        // In CTF: keep at most 1 defender ONLY when team has >= 3 players — everyone else raids!
        const ctfRole = (this.mode === 'ctf' && teamTotals[team] >= 3 && ti === teamTotals[team] - 1)
          ? 'defend'
          : 'attack';
        const lanes = [-14.5, 0, 14.5];

        const tank = {
          id: p.id,
          name: p.name,
          isBot: Boolean(p.isBot),
          team,
          idx,
          color: col.hex,
          darkColor: col.dark,
          cssColor: col.css,
          x: sp.x, z: sp.z, vx: 0, vz: 0,
          tx: sp.x, tz: sp.z,
          hullRot: rot0, turretRot: rot0,
          tHullRot: rot0, tTurretRot: rot0,
          hp: BASE_MAX_HP, maxHp: BASE_MAX_HP,
          alive: true,
          inWater: false,
          respawnTimer: 0,
          invulnTimer: INVULN_DURATION,
          freezeTimer: 0,
          kills: 0,
          deaths: 0,
          dashCd: 0, dashTime: 0,
          fireCd: 0,
          mineCd: 0,
          freezeCd: 0,
          repairCd: 0,
          mines: 0,
          freezes: 0,
          repairs: 0,
          recoil: 0,
          muzzleFlashTimer: 0,
          treadDist: 0,
          hitFlash: 0,
          weapon: 'pistol',
          ammo: Infinity,
          shieldTimer: 0,
          turboTimer: 0,
          carryingFlag: null,
          aiTimer: 0.4 + Math.random() * 0.6,
          aiStrafe: Math.random() < 0.5 ? 1 : -1,
          aiRole: ctfRole,
          aiLaneZ: lanes[idx % lanes.length],
          aiLaneTimer: 5 + Math.random() * 4,
          aiAimBias: 0,
          aiReactCd: 0.25 + Math.random() * 0.35,
          aiBypassTimer: 0,
          aiBypassDir: 1,
          smoothDx: 0,
          smoothDz: 0
        };
        this._spawnTankMesh(tank);
        return tank;
      });

      const me = this.tanks.find(t => t.id === this.myId) || this.tanks[0];
      if (me) {
        this.camTarget.x = me.x;
        this.camTarget.z = me.z;
      }

      if (this.isHost) {
        this._spawnRandomPickup('smg');
        this._spawnRandomPickup('rocket');
        this._spawnRandomPickup('sniper');
        this._spawnRandomPickup('shotgun');
        this._spawnRandomPickup('mine');
        this._spawnRandomPickup('freeze');
        this._spawnRandomPickup('medkit');
      }

      this.running = true;
      this.lastTime = performance.now();

      window.addEventListener('resize', this._onResize);
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);

      this.resize();
      this._emitHud();
      this.rafId = requestAnimationFrame((t) => this._loop(t));
      return true;
    }

    _setupThree() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xdcc296);
      this.scene.fog = new THREE.FogExp2(0xdcc296, 0.008);

      const w = Math.max(300, this.container.clientWidth || 640);
      const h = Math.max(240, this.container.clientHeight || 360);

      this.camera = new THREE.PerspectiveCamera(58, w / h, 0.35, 280);
      this.camPosCur = new THREE.Vector3(0, 6, 18);
      this.camLookCur = new THREE.Vector3(0, 1.4, 0);
      this.camRaycaster = new THREE.Raycaster();
      this.camYaw = 0;

      // Sky Dome (smooth dusty blue zenith -> warm golden horizon)
      const skyGeo = new THREE.SphereGeometry(180, 24, 16);
      this.skyUniforms = {
        topColor:    { value: new THREE.Color(0x6D96BA) },
        horizonColor:{ value: new THREE.Color(0xDFBA82) }
      };
      const skyMat = new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 vWorldPos; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `uniform vec3 topColor; uniform vec3 horizonColor; varying vec3 vWorldPos; void main(){ vec3 dir = normalize(vWorldPos); float h = clamp(dir.y * 1.65, 0.0, 1.0); vec3 col = mix(horizonColor, topColor, pow(h, 0.72)); vec3 sunDir = normalize(vec3(34.0, 28.0, 22.0)); float sunAmt = max(dot(dir, sunDir), 0.0); col += vec3(1.0, 0.88, 0.62) * (pow(sunAmt, 24.0) * 0.32 + pow(sunAmt, 240.0) * 0.95); gl_FragColor = vec4(col, 1.0); }`
      });
      this.skyDome = new THREE.Mesh(skyGeo, skyMat);
      this.scene.add(this.skyDome);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
      this.renderer.setSize(w, h);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if ('outputColorSpace' in this.renderer && THREE.SRGBColorSpace) this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      else if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.container.innerHTML = '';
      this.container.appendChild(this.renderer.domElement);

      // Warm Golden Hemisphere + Low-Angled Sun (crisp high-contrast long desert shadows)
      this.hemiLight = new THREE.HemisphereLight(0xffe6bd, 0x5c3618, 0.24);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xffd79e, 1.72);
      this.sunLight.position.set(42, 22, 28);
      this.sunLight.castShadow = true;
      const _isMobileGpu = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (Math.min(window.innerWidth, window.innerHeight) < 600);
      const _shadowSz = _isMobileGpu ? 1024 : 2048;
      this.sunLight.shadow.mapSize.width = _shadowSz;
      this.sunLight.shadow.mapSize.height = _shadowSz;
      this.sunLight.shadow.camera.near = 6;
      this.sunLight.shadow.camera.far = 155;
      const d = 30;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.025;
      this.sunLight.shadow.radius = 2.0;
      this.scene.add(this.sunLight.target);
      this.scene.add(this.sunLight);

      this._environment();
    }

    // Third-Person Chase Camera behind player tank hull with Raycast wall avoidance!
    _updateCameraPosition(shakeX = 0, shakeY = 0, dt = 0.016) {
      if (!this.camera) return;
      const me = this.tanks.find(t => t.id === this.myId) || this.tanks[0];
      if (!me) return;

      // Forward vector matches tank hull orientation (+Z forward in local space)
      const fwdX = Math.sin(me.hullRot);
      const fwdZ = Math.cos(me.hullRot);
      const targetPos = new THREE.Vector3(
        me.x - fwdX * 8.4,
        4.1,
        me.z - fwdZ * 8.4
      );
      const lookTarget = new THREE.Vector3(
        me.x + fwdX * 8.5,
        1.25,
        me.z + fwdZ * 8.5
      );

      // Raycast from tank to desired camera so walls never block line of sight
      if (this.camRaycaster && (this.obGroup || this.perimeterWalls)) {
        const origin = new THREE.Vector3(me.x, 1.85, me.z);
        const dir = targetPos.clone().sub(origin);
        const maxDist = dir.length();
        if (maxDist > 0.5) {
          dir.normalize();
          this.camRaycaster.set(origin, dir);
          this.camRaycaster.near = 0.2;
          this.camRaycaster.far = maxDist;
          const colliders = [];
          if (this.perimeterWalls) colliders.push(...this.perimeterWalls);
          if (this.obGroup) {
            this.obGroup.traverse((o) => {
              if (o.isMesh && o.visible && o.position.y > 0.05) colliders.push(o);
            });
          }
          const hits = this.camRaycaster.intersectObjects(colliders, false);
          if (hits.length > 0 && hits[0].distance < maxDist) {
            const safeD = Math.max(2.8, hits[0].distance - 0.65);
            targetPos.copy(origin).addScaledVector(dir, safeD);
            targetPos.y = Math.max(2.6, targetPos.y);
          }
        }
      }

      if (!this.camPosCur) {
        this.camPosCur = targetPos.clone();
        this.camLookCur = lookTarget.clone();
      }
      const posLerp = dt >= 0.9 ? 1 : (1 - Math.exp(-7.5 * dt));
      const lookLerp = dt >= 0.9 ? 1 : (1 - Math.exp(-10.0 * dt));
      this.camPosCur.lerp(targetPos, posLerp);
      this.camLookCur.lerp(lookTarget, lookLerp);

      this.camera.position.set(
        this.camPosCur.x + shakeX * 0.55,
        this.camPosCur.y + shakeY * 0.55,
        this.camPosCur.z
      );
      this.camera.lookAt(this.camLookCur);
      this.camYaw = Math.atan2(this.camLookCur.x - this.camPosCur.x, this.camLookCur.z - this.camPosCur.z);
      if (this.skyDome) this.skyDome.position.copy(this.camPosCur);
      if (this.sunLight && this.sunLight.target) {
        this.sunLight.target.position.set(me.x, 0, me.z);
        this.sunLight.position.set(me.x + 28, 24, me.z + 18);
        this.sunLight.target.updateMatrixWorld();
      }
    }

    _buildTreeMesh(x, z, style, scale = 1.0, castShadow = true) {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      grp.scale.setScalar(scale);

      if (this.aoTex) {
        const ao = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2, 3.2),
          new THREE.MeshBasicMaterial({ map: this.aoTex, transparent: true, depthWrite: false, opacity: 0.78 })
        );
        ao.rotation.x = -Math.PI / 2;
        ao.position.y = 0.025;
        grp.add(ao);
      }

      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x72492c, roughness: 0.94 });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 1.95, 8), trunkMat);
      trunk.position.y = 0.96;
      trunk.castShadow = castShadow;
      trunk.receiveShadow = true;
      grp.add(trunk);

      if (style === 'pine') {
        const layers = [
          { r: 1.5, h: 1.7, y: 2.1, col: 0x245e36 },
          { r: 1.2, h: 1.5, y: 3.1, col: 0x2f7544 },
          { r: 0.82, h: 1.25, y: 3.98, col: 0x3e8d52 }
        ];
        layers.forEach(l => {
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(l.r, l.h, 9),
            new THREE.MeshStandardMaterial({ color: l.col, roughness: 0.86 })
          );
          cone.position.y = l.y;
          cone.castShadow = castShadow;
          cone.receiveShadow = true;
          grp.add(cone);
        });
      } else {
        const mat1 = new THREE.MeshStandardMaterial({ color: 0x2e6d36, roughness: 0.88 });
        const mat2 = new THREE.MeshStandardMaterial({ color: 0x438a46, roughness: 0.84 });
        const mat3 = new THREE.MeshStandardMaterial({ color: 0x58a052, roughness: 0.82 });
        const puffs = [
          [ 0.0,  2.65,  0.0,  1.2,  mat1],
          [ 0.7,  2.45,  0.32, 0.88, mat2],
          [-0.7,  2.5,  -0.28, 0.9,  mat2],
          [ 0.15, 3.3,   0.15, 0.92, mat3],
          [-0.28, 2.4,   0.65, 0.78, mat1]
        ];
        puffs.forEach(([px, py, pz, pr, pm]) => {
          const m = new THREE.Mesh(new THREE.DodecahedronGeometry(pr, 1), pm);
          m.position.set(px, py, pz);
          m.castShadow = castShadow;
          m.receiveShadow = true;
          grp.add(m);
        });
      }

      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.38, 0),
        new THREE.MeshStandardMaterial({ color: 0x86909c, roughness: 0.94 })
      );
      rock.position.set(0.68, 0.2, 0.48);
      rock.scale.set(1.1, 0.65, 0.9);
      rock.castShadow = castShadow;
      rock.receiveShadow = true;
      grp.add(rock);

      return grp;
    }

    _setArena(i) {
      const idx = (typeof i === 'number' && ARENAS[i]) ? i : 0;
      const a = ARENAS[idx];
      this.arena = idx;
      const baseObs = (this.mode === 'ctf' && a.ctfObs) ? a.ctfObs : a.obs;
      const extraOuter = idx === 1 ? [
        B(-25.5, -18.0, 2.4, 0.55, 'mudbrick', 0), B(25.5, -18.0, 2.4, 0.55, 'mudbrick', Math.PI),
        B(-25.5,  18.0, 2.4, 0.55, 'mudbrick', 0), B(25.5,  18.0, 2.4, 0.55, 'mudbrick', Math.PI),
        C(-26.5,   0.0, 1.3, 'rock'), C(26.5,  0.0, 1.3, 'rock'),
        B(  0.0, -24.0, 1.4, 0.52, 'sandbag', 0), B(0.0,  24.0, 1.4, 0.52, 'sandbag', Math.PI)
      ] : (idx <= 2) ? [
        B(-25.5, -18.0, 2.6, 0.8), B(25.5, -18.0, 2.6, 0.8),
        B(-25.5,  18.0, 2.6, 0.8), B(25.5,  18.0, 2.6, 0.8),
        C(-26.5,  0.0, 1.5), C(26.5,  0.0, 1.5),
        B(0.0, -22.5, 3.0, 0.8), B(0.0,  22.5, 3.0, 0.8)
      ] : [];
      this.obstacles = this.mode === 'ctf'
        ? [...baseObs, C(-34.0, -14.0, 1.35, idx === 1 ? 'rock' : undefined), C(34.0, -14.0, 1.35, idx === 1 ? 'rock' : undefined), C(-34.0, 14.0, 1.35, idx === 1 ? 'rock' : undefined), C(34.0, 14.0, 1.35, idx === 1 ? 'rock' : undefined)]
        : [...baseObs, ...extraOuter];
      if (!this.aoTex) this.aoTex = createAoShadowTexture();

      while (this.obGroup.children.length > 0) {
        this.obGroup.remove(this.obGroup.children[0]);
      }
      // Build instanced modular 4x4m GLB tile floor (surface at y=0.0, 5 InstancedMesh draw calls!) for Desert
      if (!this.tileGroup) {
        this.tileGroup = new THREE.Group();
        this.scene.add(this.tileGroup);
      }
      while (this.tileGroup.children.length > 0) {
        const ch = this.tileGroup.children[0];
        this.tileGroup.remove(ch);
        if (ch.isInstancedMesh && ch.dispose) ch.dispose();
      }
      if (this.floorMesh) this.floorMesh.position.y = -0.325;
      const curTileArena = idx;
      if (idx === 1) {
        const desertTileUrls = [
          '/assets/models/tiles/tile_sand_flat.glb',
          '/assets/models/tiles/tile_sand_road_straight.glb',
          '/assets/models/tiles/tile_sandstone_paved.glb',
          '/assets/models/tiles/tile_sand_platform.glb',
          '/assets/models/tiles/tile_sand_edge_curb.glb'
        ];
        Promise.all(desertTileUrls.map(u => loadGlbCached(u))).then(([flatTpl, roadTpl, pavedTpl, platTpl, curbTpl]) => {
          if (!flatTpl || this.arena !== curTileArena || !this.tileGroup) return;
          const step = 4.0;
          const nx = Math.round((this.halfX * 2) / step);
          const nz = Math.round((this.halfZ * 2) / step);
          const buckets = { flat: [], road: [], paved: [], platform: [], curb: [] };
          const maxAniso = this.renderer?.capabilities?.getMaxAnisotropy ? Math.min(8, this.renderer.capabilities.getMaxAnisotropy()) : 4;

          for (let ix = 0; ix < nx; ix++) {
            for (let iz = 0; iz < nz; iz++) {
              const tx = -this.halfX + step * 0.5 + ix * step;
              const tz = -this.halfZ + step * 0.5 + iz * step;
              const isNorth = iz === 0;
              const isSouth = iz === nz - 1;
              const isWest  = ix === 0;
              const isEast  = ix === nx - 1;

              // 1. Perimeter inner curbs hugging all 4 walls
              if (isNorth || isSouth || isWest || isEast) {
                const rotY = isNorth ? 0 : isSouth ? Math.PI : isWest ? Math.PI / 2 : -Math.PI / 2;
                buckets.curb.push({ x: tx, y: 0, z: tz, rotY, sy: 1.0 });
                continue;
              }
              // 2. Central focal platform (0,0) surrounded by sandstone paved combat plaza
              if (Math.abs(tx) <= 2.2 && Math.abs(tz) <= 2.2) {
                buckets.platform.push({ x: tx, y: 0, z: tz, rotY: 0, sy: 0.44 });
                continue;
              }
              if (Math.abs(tx) <= 6.2 && Math.abs(tz) <= 6.2) {
                buckets.paved.push({ x: tx, y: 0, z: tz, rotY: ((ix + iz) % 2) * (Math.PI / 2), sy: 1.0 });
                continue;
              }
              // 3. Main tank road lanes connecting spawns & flanks into center combat plaza
              const isCenterZLane = Math.abs(tx) <= 2.2;
              const isCenterXLane = Math.abs(tz) <= 2.2;
              const isFlankZLane = this.mode === 'ffa' && Math.abs(Math.abs(tx) - 16.0) <= 2.2 && Math.abs(tz) <= 24.5;
              const isFlankXLane = Math.abs(Math.abs(tz) - (this.mode === 'ctf' ? 12.0 : 16.0)) <= 2.2 && Math.abs(tx) <= (this.mode === 'ctf' ? 34.5 : 24.5);
              if (isCenterZLane || isFlankZLane) {
                buckets.road.push({ x: tx, y: 0, z: tz, rotY: 0, sy: 1.0 });
                continue;
              }
              if (isCenterXLane || isFlankXLane) {
                buckets.road.push({ x: tx, y: 0, z: tz, rotY: Math.PI / 2, sy: 1.0 });
                continue;
              }
              // 4. Base desert sand floor tile (uniform orientation so wind ripples flow seamlessly across edges!)
              buckets.flat.push({ x: tx, y: 0, z: tz, rotY: 0, sy: 1.0 });
            }
          }

          const extractGeo = (tpl, uvScale) => {
            let found = null;
            tpl.traverse((o) => { if (!found && o.isMesh && o.geometry) found = o.geometry; });
            if (!found) return null;
            const g = found.clone();
            ensureBoxUVs(g, uvScale);
            return g;
          };
          const buildInstanced = (tpl, items, cfg) => {
            if (!tpl || !items.length) return;
            const geo = extractGeo(tpl, cfg.uvScale || 0.25);
            if (!geo) return;
            const mapTex = cfg.map ? loadPbrTex(cfg.map, 1, 1, true) : null;
            const normTex = cfg.normal ? loadPbrTex(cfg.normal, 1, 1, false) : null;
            const roughTex = cfg.roughnessMap ? loadPbrTex(cfg.roughnessMap, 1, 1, false) : null;
            if (mapTex) mapTex.anisotropy = maxAniso;
            const mat = new THREE.MeshStandardMaterial({
              color: cfg.color,
              map: mapTex,
              normalMap: normTex,
              normalScale: new THREE.Vector2(cfg.normalScale || 0.35, cfg.normalScale || 0.35),
              roughnessMap: roughTex,
              roughness: cfg.roughness ?? 0.94,
              metalness: cfg.metalness ?? 0.03,
              envMapIntensity: cfg.envIntensity ?? 0.09
            });
            const im = new THREE.InstancedMesh(geo, mat, items.length);
            im.receiveShadow = true;
            im.castShadow = !!cfg.castShadow;
            const dummy = new THREE.Object3D();
            for (let k = 0; k < items.length; k++) {
              const it = items[k];
              dummy.position.set(it.x, it.y, it.z);
              dummy.rotation.set(0, it.rotY, 0);
              dummy.scale.set(1, it.sy, 1);
              dummy.updateMatrix();
              im.setMatrixAt(k, dummy.matrix);
            }
            im.instanceMatrix.needsUpdate = true;
            this.tileGroup.add(im);
          };

          buildInstanced(flatTpl, buckets.flat, {
            map: '/textures/desert/ground_albedo.webp',
            normal: '/textures/desert/ground_normal.webp',
            roughnessMap: '/textures/desert/ground_roughness.webp',
            color: 0xD2A060, roughness: 0.96, metalness: 0.02, envIntensity: 0.07, normalScale: 0.28, uvScale: 0.25, castShadow: false
          });
          buildInstanced(roadTpl, buckets.road, {
            map: '/textures/desert/path_albedo.webp',
            normal: '/textures/desert/path_normal.webp',
            color: 0xA8743E, roughness: 0.95, metalness: 0.02, envIntensity: 0.08, normalScale: 0.42, uvScale: 0.25, castShadow: false
          });
          buildInstanced(pavedTpl, buckets.paved, {
            map: '/textures/desert/wall_albedo.webp',
            normal: '/textures/desert/wall_normal.webp',
            color: 0xC6975E, roughness: 0.90, metalness: 0.05, envIntensity: 0.11, normalScale: 0.48, uvScale: 0.32, castShadow: false
          });
          buildInstanced(platTpl, buckets.platform, {
            map: '/textures/desert/wall_albedo.webp',
            normal: '/textures/desert/wall_normal.webp',
            color: 0xD4A66A, roughness: 0.88, metalness: 0.05, envIntensity: 0.14, normalScale: 0.52, uvScale: 0.35, castShadow: true
          });
          buildInstanced(curbTpl, buckets.curb, {
            map: '/textures/desert/wall_albedo.webp',
            normal: '/textures/desert/wall_normal.webp',
            color: 0xBF8E54, roughness: 0.92, metalness: 0.04, envIntensity: 0.12, normalScale: 0.55, uvScale: 0.35, castShadow: true
          });
          // Drop base plane slightly below y=0 modular tiles to prevent any z-fighting
          if (this.floorMesh) this.floorMesh.position.y = -0.38;
        });
      }
      this.pondGroup.visible = a.pond > 0;
      if (!this.floorTextures[idx]) {
        this.floorTextures[idx] = createArenaFloorTexture(idx);
      }
      const biomeKey = idx === 1 ? 'desert' : idx === 2 ? 'city' : idx === 3 ? 'ice' : idx === 4 ? 'volcano' : 'meadow';
      const pbrBase = `/textures/${biomeKey}`;
      if (idx === 1) {
        this.floorMat.map = this.floorTextures[1];
        this.floorMat.normalMap = loadPbrTex('/textures/desert/ground_normal.webp', 8, 8, false);
        this.floorMat.normalScale = new THREE.Vector2(0.22, 0.22);
        this.floorMat.roughnessMap = loadPbrTex('/textures/desert/ground_roughness.webp', 8, 8, false);
        this.floorMat.roughness = 0.96;
        this.floorMat.metalness = 0.02;
        if ('envMapIntensity' in this.floorMat) this.floorMat.envMapIntensity = 0.06;
      } else {
        this.floorMat.map = this.floorTextures[idx];
        this.floorMat.normalMap = loadPbrTex(`${pbrBase}/ground_normal.webp`, 20, 16, false);
        this.floorMat.normalScale = new THREE.Vector2(0.42, 0.42);
        this.floorMat.roughness = 0.92;
        if ('envMapIntensity' in this.floorMat) this.floorMat.envMapIntensity = 0.16;
      }
      if (this.floorMat.map && this.renderer?.capabilities?.getMaxAnisotropy) this.floorMat.map.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      if (idx !== 1) this.floorMat.roughnessMap = null;
      this.floorMat.emissive = new THREE.Color(0x000000);
      this.floorMat.emissiveMap = null;
      this.floorMat.emissiveIntensity = 0;
      this.floorMat.roughness = idx === 1 ? 0.96 : 0.92;
      this.floorMat.metalness = 0.02;
      this.floorMat.color.setHex(0xffffff);
      this.floorMat.needsUpdate = true;
      this.outerMat.color.setHex(idx === 0 ? 0x457c3d : idx === 1 ? 0xa6743c : a.ground);

      // Per-biome Sky Dome, FogExp2, Hemisphere/Sun lighting & sandstone wall tint
      const ATMO = {
        0: { top: 0x5E9AC7, hor: 0xCBE4D8, fog: 0xC6DEC8, hemiSky: 0xE6F4FF, hemiGnd: 0x3D612D, sun: 0xFFF3D4, wall: 0xD2D6CE },
        1: { top: 0x5E8CB4, hor: 0xCFA065, fog: 0xCCA068, hemiSky: 0xFFE6BD, hemiGnd: 0x5C3618, sun: 0xFFD79E, wall: 0xB8824A },
        2: { top: 0x5E748C, hor: 0xB8C2CC, fog: 0xB5BFC9, hemiSky: 0xDFE8F2, hemiGnd: 0x4E535C, sun: 0xF5F2EB, wall: 0xB4A99D },
        3: { top: 0x699BC8, hor: 0xD7EAF7, fog: 0xD4E6F4, hemiSky: 0xEEF7FF, hemiGnd: 0x6D8EAA, sun: 0xF5FAFF, wall: 0xBFD0DF },
        4: { top: 0x422A22, hor: 0x8F4C30, fog: 0x633928, hemiSky: 0xFFBC8A, hemiGnd: 0x2F201A, sun: 0xFFA76B, wall: 0x7A6E66 }
      }[idx] || { top: 0x5E8CB4, hor: 0xCFA065, fog: 0xCCA068, hemiSky: 0xFFE6BD, hemiGnd: 0x5C3618, sun: 0xFFD79E, wall: 0xB8824A };
      if (this.scene) {
        this.scene.background.setHex(ATMO.hor);
        if (this.scene.fog) {
          this.scene.fog.color.setHex(ATMO.fog);
          if ('density' in this.scene.fog) this.scene.fog.density = idx === 1 ? 0.0085 : 0.0075;
        }
      }
      if (this.skyUniforms) {
        this.skyUniforms.topColor.value.setHex(ATMO.top);
        this.skyUniforms.horizonColor.value.setHex(ATMO.hor);
      }
      if (this.hemiLight) {
        this.hemiLight.color.setHex(ATMO.hemiSky);
        this.hemiLight.groundColor.setHex(ATMO.hemiGnd);
      }
      if (this.sunLight) this.sunLight.color.setHex(ATMO.sun);
      // Hide cartoon sphere clouds in Desert for a crisp atmospheric sky dome
      if (this.clouds && this.clouds.length) {
        this.clouds.forEach(cg => { cg.visible = (idx !== 1); });
      }
      if (this.perimeterWallMat) {
        const wBiome = idx === 1 ? 'desert' : idx === 2 ? 'city' : idx === 3 ? 'ice' : idx === 4 ? 'volcano' : 'meadow';
        this.perimeterWallMat.map = loadPbrTex(`/textures/${wBiome}/wall_albedo.webp`, 16, 1, true);
        this.perimeterWallMat.normalMap = loadPbrTex(`/textures/${wBiome}/wall_normal.webp`, 16, 1, false);
        this.perimeterWallMat.normalScale = new THREE.Vector2(idx === 1 ? 0.75 : 0.5, idx === 1 ? 0.75 : 0.5);
        this.perimeterWallMat.color.setHex(idx === 1 ? 0xB8824A : 0xffffff);
        this.perimeterWallMat.roughness = idx === 1 ? 0.94 : 0.86;
        if ('envMapIntensity' in this.perimeterWallMat) this.perimeterWallMat.envMapIntensity = idx === 1 ? 0.14 : 0.25;
        this.perimeterWallMat.needsUpdate = true;
      }
      if (this.duneRingMesh) {
        const duneTint = idx === 1 ? 0xC69254 : idx === 3 ? 0xdbeaf7 : idx === 4 ? 0x5c473e : idx === 2 ? 0x8d9399 : 0x76a85a;
        this.duneRingMesh.traverse((o) => {
          if (o.isMesh && o.material && o.material.color) {
            o.material.color.setHex(duneTint);
            if ('envMapIntensity' in o.material) o.material.envMapIntensity = idx === 1 ? 0.12 : 0.25;
            if (idx === 1) o.material.roughness = 0.96;
            o.material.needsUpdate = true;
          }
        });
      }

      // Exterior biome trees (Tall lush Palms right beside Desert walls casting long crisp frond shadows!) + Wall-side props
      if (this.outerDecorGroup) {
        while (this.outerDecorGroup.children.length > 0) this.outerDecorGroup.remove(this.outerDecorGroup.children[0]);
        const extTreeUrl = idx === 1 ? '/models/obstacles/tree_palm.glb'
          : idx === 4 ? '/models/obstacles/tree_dead.glb'
          : '/models/obstacles/tree_pine.glb';
        const curA = idx;
        loadGlbCached(extTreeUrl).then((tpl) => {
          if (!tpl || this.arena !== curA || !this.outerDecorGroup) return;
          if (curA === 1) {
            // Place tall lush palms right outside all 4 walls so fronds tower into the battlefield & cast crisp shadows
            const palmSpots = [
              [-this.halfX - 2.6, -this.halfZ + 8, 1.85], [-this.halfX - 2.8, 0, 2.05], [-this.halfX - 2.5, this.halfZ - 9, 1.75],
              [ this.halfX + 2.6, -this.halfZ + 7, 1.9],  [ this.halfX + 2.8, 2, 1.75], [ this.halfX + 2.5, this.halfZ - 8, 2.0],
              [-18, -this.halfZ - 2.6, 1.95], [0, -this.halfZ - 2.8, 2.1], [19, -this.halfZ - 2.6, 1.8],
              [-17,  this.halfZ + 2.6, 1.85], [2,  this.halfZ + 2.8, 2.0], [18,  this.halfZ + 2.6, 1.9],
              [-this.halfX - 8, -this.halfZ - 6, 1.7], [this.halfX + 8, -this.halfZ - 6, 1.8],
              [-this.halfX - 8,  this.halfZ + 6, 1.75], [this.halfX + 8,  this.halfZ + 6, 1.85],
              [-28, -this.halfZ - 9, 1.65], [28, -this.halfZ - 9, 1.6]
            ];
            palmSpots.forEach(([px, pz, sc], i) => {
              const tr = tpl.clone(true);
              tunePbrMaterials(tr, 0.88, 0.04, true, 0.18);
              tr.position.set(px, 0, pz);
              tr.rotation.y = (i * 1.37) % (Math.PI * 2);
              tr.scale.setScalar(sc);
              this.outerDecorGroup.add(tr);
            });
          } else {
            const R = Math.max(this.halfX, this.halfZ) + 7.5;
            for (let i = 0; i < 16; i++) {
              const ang = (i / 16) * Math.PI * 2 + 0.14;
              const d = R + (i % 3) * 5.5;
              const tr = tpl.clone(true);
              tunePbrMaterials(tr, 0.88, 0.05, true, 0.22);
              tr.position.set(Math.cos(ang) * d, 0, Math.sin(ang) * d);
              tr.rotation.y = (i * 1.7) % (Math.PI * 2);
              tr.scale.setScalar(1.15 + (i % 3) * 0.2);
              this.outerDecorGroup.add(tr);
            }
          }
        });
        // Wall-base props breaking up flat transitions along perimeter edges (sandbag_cluster & desert_rock_cluster in Desert!)
        const props = idx === 1 ? [
          [-this.halfX + 2.0, -this.halfZ + 2.0, '/assets/models/obstacles/desert_rock_cluster.glb', 0.4],
          [ this.halfX - 2.0, -this.halfZ + 2.0, '/assets/models/obstacles/sandbag_cluster.glb', -Math.PI / 4],
          [-this.halfX + 2.0,  this.halfZ - 2.0, '/assets/models/obstacles/sandbag_cluster.glb', Math.PI / 4],
          [ this.halfX - 2.0,  this.halfZ - 2.0, '/assets/models/obstacles/desert_rock_cluster.glb', 2.2],
          [-this.halfX + 1.8, -10.0, '/assets/models/obstacles/sandbag_cluster.glb', Math.PI / 2],
          [ this.halfX - 1.8,  10.0, '/assets/models/obstacles/sandbag_cluster.glb', -Math.PI / 2],
          [-12.0, -this.halfZ + 1.8, '/assets/models/obstacles/desert_rock_cluster.glb', 0.9],
          [ 12.0, -this.halfZ + 1.8, '/assets/models/obstacles/sandbag_cluster.glb', 0],
          [-12.0,  this.halfZ - 1.8, '/assets/models/obstacles/sandbag_cluster.glb', Math.PI],
          [ 12.0,  this.halfZ - 1.8, '/assets/models/obstacles/desert_rock_cluster.glb', 1.7],
          [-this.halfX + 2.0,  12.0, '/models/obstacles/hd_wooden_crate_stack.glb', 0.3],
          [ this.halfX - 2.0, -12.0, '/models/obstacles/hd_barrel_drum_pair.glb', 1.1]
        ] : [
          [-this.halfX + 2.0, -this.halfZ + 2.0, '/models/obstacles/hd_wooden_crate_stack.glb', 0],
          [ this.halfX - 2.0, -this.halfZ + 2.0, '/models/obstacles/hd_barrel_drum_pair.glb', 1.1],
          [-this.halfX + 2.0,  this.halfZ - 2.0, '/models/obstacles/hd_barrel_drum_pair.glb', 2.2],
          [ this.halfX - 2.0,  this.halfZ - 2.0, '/models/obstacles/hd_wooden_crate_stack.glb', 3.3],
          [-this.halfX + 2.1,  0.0, '/models/obstacles/hd_sandbags_bunker.glb', 0],
          [ this.halfX - 2.1,  0.0, '/models/obstacles/hd_sandbags_bunker.glb', Math.PI],
          [ 0.0, -this.halfZ + 2.1, '/models/obstacles/hd_wooden_crate_stack.glb', 0],
          [ 0.0,  this.halfZ - 2.1, '/models/obstacles/hd_barrel_drum_pair.glb', 0],
          [-14.0, -this.halfZ + 2.2, '/models/obstacles/rock_boulder.glb', 0.5],
          [ 14.0, -this.halfZ + 2.2, '/models/obstacles/hd_wooden_crate_stack.glb', 1.2],
          [-14.0,  this.halfZ - 2.2, '/models/obstacles/hd_wooden_crate_stack.glb', 2.1],
          [ 14.0,  this.halfZ - 2.2, '/models/obstacles/rock_boulder.glb', 2.8]
        ];
        props.forEach(([px, pz, url, rot], i) => {
          loadGlbCached(url).then((tpl) => {
            if (!tpl || this.arena !== curA || !this.outerDecorGroup) return;
            const pr = tpl.clone(true);
            if (url.startsWith('/assets/models/obstacles/')) {
              const isSandbag = url.includes('sandbag');
              prepareDesertGlb(pr, {
                centerXZ: true, alignY: true, uvScale: isSandbag ? 0.65 : 0.45,
                mapUrl: isSandbag ? '/textures/shared/burlap_sandbag_albedo.webp' : '/textures/desert/cover_albedo.webp',
                normalUrl: isSandbag ? '/textures/shared/burlap_sandbag_normal.webp' : '/textures/desert/cover_normal.webp',
                roughness: 0.93, metalness: 0.04, envIntensity: 0.14,
                tintHex: isSandbag ? 0xC6A06C : 0x9E784C
              });
              pr.scale.setScalar(isSandbag ? 1.05 : 1.08);
            } else {
              const isBarrel = url.includes('barrel');
              const isCrate = url.includes('crate');
              const isDesert = curA === 1;
              const tint = isDesert ? (isBarrel ? null : isCrate ? 0xA87846 : url.includes('boulder') ? 0x9C7448 : 0xB89464) : null;
              tunePbrMaterials(pr, isBarrel ? 0.55 : 0.92, isBarrel ? 0.35 : 0.05, true, isDesert ? 0.16 : 0.22, tint);
              pr.scale.setScalar(isBarrel ? 0.56 : isCrate ? 0.62 : 0.85);
            }
            pr.position.set(px, 0, pz);
            pr.rotation.y = rot !== undefined ? rot : i * 1.1;
            this.outerDecorGroup.add(pr);
          });
        });
      }
      if (this.hillMat1 && this.hillMat2) {
        if (idx === 1) {
          this.hillMat1.color.setHex(0xd4a362);
          this.hillMat2.color.setHex(0xc2904f);
        } else if (idx === 2) {
          this.hillMat1.color.setHex(0x64748b);
          this.hillMat2.color.setHex(0x475569);
        } else {
          this.hillMat1.color.setHex(0x4c8744);
          this.hillMat2.color.setHex(0x3f7438);
        }
      }

      const stoneTex = createStoneWallTexture();
      const aoMat = new THREE.MeshBasicMaterial({ map: this.aoTex, transparent: true, depthWrite: false, opacity: 0.72 });
      const capColor = idx === 1 ? 0xc99c63 : idx === 2 ? 0x616772 : 0x73828f;
      const plinthColor = idx === 1 ? 0x997044 : idx === 2 ? 0x525864 : 0x697684;

      const OB_SPECS = {
        '/models/obstacles/hd_fortified_stone_wall.glb':  { sx: 3.91, sz: 1.44, maxY: 1.25 },
        '/models/obstacles/hd_heavy_cover_barrier.glb':   { sx: 3.62, sz: 1.35, maxY: 1.05 },
        '/models/obstacles/hd_sandbags_bunker.glb':       { sx: 3.66, sz: 1.90, maxY: 1.05 },
        '/models/obstacles/hd_jersey_barrier_city.glb':   { sx: 0.92, sz: 3.14, rotBase: Math.PI / 2, maxY: 0.95 },
        '/models/obstacles/hd_wooden_crate_stack.glb':    { sx: 2.28, sz: 1.46, maxY: 0.62 },
        '/models/obstacles/hd_barrel_drum_pair.glb':      { sx: 1.62, sz: 1.01, maxY: 0.58 },
        '/models/obstacles/rock_boulder.glb':             { sx: 1.79, sz: 1.48, maxY: 0.95 },
        '/models/obstacles/hd_ice_crystal_barricade.glb': { sx: 2.90, sz: 1.48, maxY: 1.0 },
        // New Desert Tactical Obstacle Pack (public/assets/models/obstacles/)
        '/assets/models/obstacles/desert_bunker_corner.glb': {
          sx: 3.43, sz: 3.03, maxY: 1.15, desertPack: true, uvScale: 0.42,
          mapUrl: '/textures/desert/wall_albedo.webp', normalUrl: '/textures/desert/wall_normal.webp',
          roughness: 0.90, metalness: 0.05, tintHex: 0xC6945A
        },
        '/assets/models/obstacles/broken_mudbrick_wall_01.glb': {
          sx: 4.75, sz: 0.65, maxY: 1.22, desertPack: true, uvScale: 0.45,
          mapUrl: '/textures/desert/wall_albedo.webp', normalUrl: '/textures/desert/wall_normal.webp',
          roughness: 0.90, metalness: 0.05, tintHex: 0xC8965C
        },
        '/assets/models/obstacles/concrete_barrier.glb': {
          sx: 2.60, sz: 0.90, maxY: 1.15, desertPack: true, uvScale: 0.52,
          mapUrl: '/textures/desert/cover_albedo.webp', normalUrl: '/textures/desert/cover_normal.webp',
          roughness: 0.88, metalness: 0.06, tintHex: 0xB8A68E
        },
        '/assets/models/obstacles/sandbag_cluster.glb': {
          sx: 2.65, sz: 0.57, maxY: 1.18, desertPack: true, uvScale: 0.68,
          mapUrl: '/textures/shared/burlap_sandbag_albedo.webp', normalUrl: '/textures/shared/burlap_sandbag_normal.webp',
          roughness: 0.94, metalness: 0.03, tintHex: 0xC6A06C
        },
        '/assets/models/obstacles/desert_rock_cluster.glb': {
          sx: 2.27, sz: 1.34, maxY: 1.25, desertPack: true, uvScale: 0.45,
          mapUrl: '/textures/desert/cover_albedo.webp', normalUrl: '/textures/desert/cover_normal.webp',
          roughness: 0.94, metalness: 0.04, tintHex: 0x9C7448
        }
      };
      const mountHdProp = (url, x, z, targetW, targetD, rotY, fallbackObjs, obGroup, aoParentIdx) => {
        loadGlbCached(url).then((tpl) => {
          if (!tpl || !obGroup || this.arena !== aoParentIdx) return;
          const clone = tpl.clone(true);
          const sp = OB_SPECS[url] || { sx: 2.0, sz: 2.0, maxY: 0.95 };
          if (sp.desertPack) {
            prepareDesertGlb(clone, {
              centerXZ: true, alignY: true,
              uvScale: sp.uvScale || 0.45,
              mapUrl: sp.mapUrl, normalUrl: sp.normalUrl,
              roughness: sp.roughness ?? 0.90, metalness: sp.metalness ?? 0.05,
              envIntensity: 0.14, tintHex: sp.tintHex ?? 0xC6945A, normalScale: 0.65
            });
            const scX = Math.max(0.75, Math.min(1.45, targetW / sp.sx));
            const scZ = Math.max(0.75, Math.min(1.45, targetD / sp.sz));
            const scY = Math.max(0.85, Math.min(sp.maxY || 1.2, (scX + scZ) * 0.54));
            clone.scale.set(scX, scY, scZ);
          } else {
            const isMetalProp = url.includes('barrel');
            const isDesert = aoParentIdx === 1;
            const tint = isDesert ? (isMetalProp ? null : url.includes('stone_wall') ? 0xC69258 : url.includes('sandbags') ? 0xC29B64 : url.includes('crate') ? 0x9C6B38 : url.includes('boulder') ? 0x9A7248 : 0xB88A56) : null;
            tunePbrMaterials(clone, isMetalProp ? 0.55 : 0.92, isMetalProp ? 0.35 : 0.05, true, isDesert ? 0.16 : 0.22, tint);
            const scX = Math.max(0.45, Math.min(isMetalProp ? 0.92 : 2.2, targetW / sp.sx));
            const scZ = Math.max(0.45, Math.min(isMetalProp ? 0.92 : 2.2, targetD / sp.sz));
            const scY = Math.max(0.45, Math.min(sp.maxY || 0.95, (scX + scZ) * 0.52));
            clone.scale.set(scX, scY, scZ);
          }
          clone.rotation.y = rotY + (sp.rotBase || 0);
          clone.position.set(x, 0, z);
          fallbackObjs.forEach(fb => { fb.visible = false; });
          obGroup.add(clone);
        });
      };

      const obMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: loadPbrTex(`${pbrBase}/wall_albedo.webp`, 2, 1, true),
        normalMap: loadPbrTex(`${pbrBase}/wall_normal.webp`, 2, 1, false),
        roughness: 0.88, metalness: 0.04, flatShading: false
      });
      const capMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.88, flatShading: true });
      const plinthMat = new THREE.MeshStandardMaterial({ color: plinthColor, roughness: 0.94, flatShading: true });

      const DESERT_KIND_URL = {
        bunker:   '/assets/models/obstacles/desert_bunker_corner.glb',
        mudbrick: '/assets/models/obstacles/broken_mudbrick_wall_01.glb',
        concrete: '/assets/models/obstacles/concrete_barrier.glb',
        sandbag:  '/assets/models/obstacles/sandbag_cluster.glb',
        rock:     '/assets/models/obstacles/desert_rock_cluster.glb'
      };

      let obSeq = 0;
      for (const o of this.obstacles) {
        obSeq++;
        if (o.style) {
          const treeHolder = this._buildTreeMesh(o.x, o.z, o.style, 1.04, true);
          this.obGroup.add(treeHolder);
          const treeUrl = idx === 1
            ? '/models/obstacles/tree_palm.glb'
            : idx === 4
              ? '/models/obstacles/tree_dead.glb'
              : idx === 3
                ? '/models/obstacles/tree_pine.glb'
                : (obSeq % 2 === 0 ? '/models/obstacles/tree_oak.glb' : '/models/obstacles/tree_pine.glb');
          const curArena = idx;
          loadGlbCached(treeUrl).then((tpl) => {
            if (!tpl || this.arena !== curArena) return;
            const clone = tpl.clone(true);
            clone.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
            clone.position.set(o.x, 0, o.z);
            clone.rotation.y = (obSeq * 1.37) % (Math.PI * 2);
            clone.scale.setScalar(idx === 1 ? 0.92 : 0.98);
            treeHolder.visible = false;
            this.obGroup.add(clone);
          });
          continue;
        }

        if (o.r) {
          const ao = new THREE.Mesh(new THREE.PlaneGeometry(o.r * 3.1, o.r * 3.1), aoMat);
          ao.rotation.x = -Math.PI / 2;
          ao.position.set(o.x, 0.034, o.z);
          const plinth = new THREE.Mesh(new THREE.CylinderGeometry(o.r * 1.04, o.r * 1.1, 0.24, 10), plinthMat);
          plinth.position.set(o.x, 0.12, o.z);
          const m = new THREE.Mesh(new THREE.CylinderGeometry(o.r * 0.86, o.r * 0.96, 1.32, 10), obMat);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(o.r * 0.7, o.r * 0.86, 0.22, 10), capMat);
          m.position.set(o.x, 0.78, o.z);
          cap.position.set(o.x, 1.52, o.z);
          plinth.receiveShadow = m.castShadow = cap.castShadow = m.receiveShadow = cap.receiveShadow = true;
          this.obGroup.add(ao, plinth, m, cap);

          const cUrl = (idx === 1 && o.kind && DESERT_KIND_URL[o.kind])
            ? DESERT_KIND_URL[o.kind]
            : idx === 1
              ? '/assets/models/obstacles/desert_rock_cluster.glb'
              : idx === 2
                ? (obSeq % 2 === 0 ? '/models/obstacles/hd_barrel_drum_pair.glb' : '/models/obstacles/hd_wooden_crate_stack.glb')
                : (obSeq % 3 === 0 ? '/models/obstacles/rock_boulder.glb' : obSeq % 2 === 0 ? '/models/obstacles/hd_wooden_crate_stack.glb' : '/models/obstacles/hd_barrel_drum_pair.glb');
          const d = o.r * 2.15;
          mountHdProp(cUrl, o.x, o.z, d, d, (obSeq * 0.9) % Math.PI, [plinth, m, cap], this.obGroup, idx);
        } else {
          const ao = new THREE.Mesh(new THREE.PlaneGeometry(o.hw * 2.65, o.hd * 2.65), aoMat);
          ao.rotation.x = -Math.PI / 2;
          ao.position.set(o.x, 0.034, o.z);
          const plinth = new THREE.Mesh(new THREE.BoxGeometry(o.hw * 2.08, 0.22, o.hd * 2.08), plinthMat);
          plinth.position.set(o.x, 0.11, o.z);
          const m = new THREE.Mesh(new THREE.BoxGeometry(o.hw * 1.94, 1.18, o.hd * 1.94), obMat);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(o.hw * 1.76, 0.22, o.hd * 1.76), capMat);
          m.position.set(o.x, 0.72, o.z);
          cap.position.set(o.x, 1.4, o.z);
          plinth.receiveShadow = m.castShadow = cap.castShadow = m.receiveShadow = cap.receiveShadow = true;
          this.obGroup.add(ao, plinth, m, cap);

          const isTall = o.hd > o.hw;
          const longSide = (isTall ? o.hd : o.hw) * 2.02;
          const shortSide = (isTall ? o.hw : o.hd) * 2.05;
          const bUrl = (idx === 1 && o.kind && DESERT_KIND_URL[o.kind])
            ? DESERT_KIND_URL[o.kind]
            : idx === 3
              ? '/models/obstacles/hd_ice_crystal_barricade.glb'
              : idx === 4
                ? (obSeq % 2 === 0 ? '/models/obstacles/hd_fortified_stone_wall.glb' : '/models/obstacles/rock_boulder.glb')
                : idx === 2
                  ? (longSide > 4.2 ? '/models/obstacles/hd_fortified_stone_wall.glb' : '/models/obstacles/hd_jersey_barrier_city.glb')
                  : idx === 1
                    ? (obSeq % 2 === 0 ? '/assets/models/obstacles/sandbag_cluster.glb' : '/assets/models/obstacles/broken_mudbrick_wall_01.glb')
                    : (longSide > 4.4 ? '/models/obstacles/hd_fortified_stone_wall.glb' : obSeq % 2 === 0 ? '/models/obstacles/hd_heavy_cover_barrier.glb' : '/models/obstacles/hd_sandbags_bunker.glb');
          const rotY = o.rot !== undefined ? o.rot : (isTall ? Math.PI / 2 : 0);
          const targetW = o.kind === 'bunker' ? o.hw * 2.0 : longSide;
          const targetD = o.kind === 'bunker' ? o.hd * 2.0 : shortSide;
          mountHdProp(bUrl, o.x, o.z, targetW, targetD, rotY, [plinth, m, cap], this.obGroup, idx);
        }
      }
    }

    // Multi-pass tank-vs-tank, tank-vs-obstacle, and tank-vs-perimeter resolver
    _resolveSingleTank(t) {
      const boundX = this.halfX - TANK_COLLISION_R;
      const boundZ = this.halfZ - TANK_COLLISION_R;
      for (let pass = 0; pass < 3; pass++) {
        for (const o of this.obstacles) {
          const h = pushOut(o, t.x, t.z, TANK_COLLISION_R);
          if (!h) continue;
          t.x += h.px * h.depth;
          t.z += h.pz * h.depth;
          const vn = t.vx * h.px + t.vz * h.pz;
          if (vn < 0) {
            t.vx -= vn * h.px;
            t.vz -= vn * h.pz;
          }
        }
        if (t.x < -boundX) { t.x = -boundX; if (t.vx < 0) t.vx = 0; }
        if (t.x >  boundX) { t.x =  boundX; if (t.vx > 0) t.vx = 0; }
        if (t.z < -boundZ) { t.z = -boundZ; if (t.vz < 0) t.vz = 0; }
        if (t.z >  boundZ) { t.z =  boundZ; if (t.vz > 0) t.vz = 0; }
      }
    }

    _resolveAll() {
      const live = this.tanks.filter(t => t.alive);
      const minTankDist = TANK_COLLISION_R * 1.92;
      for (let k = 0; k < 4; k++) {
        for (let i = 0; i < live.length; i++) {
          for (let j = i + 1; j < live.length; j++) {
            const a = live[i], b = live[j];
            const dx = a.x - b.x, dz = a.z - b.z;
            const d = Math.hypot(dx, dz) || 0.001;
            const p = (minTankDist - d) * 0.5;
            if (p > 0) {
              const nx = dx / d, nz = dz / d;
              a.x += nx * p; a.z += nz * p;
              b.x -= nx * p; b.z -= nz * p;
            }
          }
        }
        for (const t of live) this._resolveSingleTank(t);
      }
    }

    _sfx(name, x, z) {
      this._play(name, x, z);
      this._record(['s', name, +x.toFixed(1), +z.toFixed(1)]);
    }

    _play(name, x, z) {
      const me = this.tanks.find(t => t.id === this.myId) || this.tanks[0];
      const mx = me ? me.x : 0, mz = me ? me.z : 0;
      const dx = x - mx, d = Math.hypot(dx, z - mz);
      window.soundFX?.battle?.(name, Math.max(0.14, 1 - d / 40), Math.max(-0.85, Math.min(0.85, dx / 16)));
    }

    _record(e) {
      if (this.isHost && this.onNetBroadcast && this.events) {
        if (this.events.length < 56) this.events.push(e);
      }
    }

    _buildNaturalArena() {
      const sizeX = this.halfX * 2;
      const sizeZ = this.halfZ * 2;

      const outerGround = new THREE.Mesh(
        new THREE.PlaneGeometry(320, 320),
        new THREE.MeshStandardMaterial({ color: 0x458936, roughness: 0.95 })
      );
      outerGround.rotation.x = -Math.PI / 2;
      outerGround.position.y = -0.32;
      outerGround.receiveShadow = true;
      this.scene.add(outerGround);
      this.outerMat = outerGround.material;

      this.pondGroup = new THREE.Group();
      this.scene.add(this.pondGroup);

      const floorTex = createArenaFloorTexture();
      const dirtMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.92 });
      const fieldMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88, metalness: 0.02 });
      const field = new THREE.Mesh(
        new THREE.BoxGeometry(sizeX, 0.65, sizeZ),
        [dirtMat, dirtMat, fieldMat, dirtMat, dirtMat, dirtMat]
      );
      field.position.y = -0.325;
      field.receiveShadow = true;
      this.scene.add(field);
      this.floorMesh = field;
      this.floorMat = fieldMat;

      // Central Shallow Water Pond (Meadow arena)
      this.waterTexture = createWaterTexture();
      this.pondMesh = new THREE.Mesh(
        new THREE.CircleGeometry(POND_RADIUS, 36),
        new THREE.MeshStandardMaterial({
          map: this.waterTexture,
          roughness: 0.16,
          metalness: 0.14,
          transparent: true,
          opacity: 0.86
        })
      );
      this.pondMesh.rotation.x = -Math.PI / 2;
      this.pondMesh.position.y = 0.05;
      this.pondMesh.receiveShadow = true;
      this.pondGroup.add(this.pondMesh);

      const lilyMat = new THREE.MeshStandardMaterial({ color: 0x229944, roughness: 0.68 });
      [[2.5, 1.7], [-2.6, -1.5], [1.8, -2.6], [-1.5, 2.7]].forEach(([lx, lz]) => {
        const lily = new THREE.Mesh(new THREE.CircleGeometry(0.46, 14, 0.25, Math.PI * 1.8), lilyMat);
        lily.rotation.x = -Math.PI / 2;
        lily.position.set(lx, 0.075, lz);
        this.pondGroup.add(lily);
      });

      const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.15;
        const r = POND_RADIUS + 0.38 + (i % 2) * 0.25;
        const pb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.08, 0), pebbleMat);
        pb.position.set(Math.cos(a) * r, 0.14, Math.sin(a) * r);
        pb.scale.set(1.25, 0.55, 1.0);
        pb.castShadow = true;
        pb.receiveShadow = true;
        this.pondGroup.add(pb);
      }

      // Subtle Pickup Pad Markers
      const padGeo = new THREE.RingGeometry(0.7, 0.9, 24);
      const padMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.42
      });
      for (const pad of this.pickupPads) {
        const m = new THREE.Mesh(padGeo, padMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(pad.x, 0.025, pad.z);
        this.scene.add(m);
      }

      // Low-Poly Dunes Ring extending smoothly to the horizon (ZERO cut-off edge!)
      this.hillMat1 = new THREE.MeshStandardMaterial({ color: 0xD6A665, roughness: 0.94, flatShading: true });
      this.hillMat2 = new THREE.MeshStandardMaterial({ color: 0xC49050, roughness: 0.96, flatShading: true });
      const duneGeo = new THREE.RingGeometry(Math.hypot(this.halfX, this.halfZ) + 3.5, 170, 40, 5);
      duneGeo.rotateX(-Math.PI / 2);
      const posAttr = duneGeo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const px = posAttr.getX(i);
        const pz = posAttr.getZ(i);
        const dist = Math.hypot(px, pz);
        const edge = Math.max(0, Math.min(1, (dist - Math.hypot(this.halfX, this.halfZ) - 6) / 26));
        const wave = Math.sin(px * 0.06) * Math.cos(pz * 0.06) * 6.5 + Math.sin((px + pz) * 0.035) * 4.5;
        posAttr.setY(i, Math.max(-0.4, (wave + 3.8) * edge - 0.35));
      }
      duneGeo.computeVertexNormals();
      const duneRing = new THREE.Mesh(duneGeo, this.hillMat1);
      duneRing.receiveShadow = true;
      this.scene.add(duneRing);
      this.duneRingMesh = duneRing;
      loadGlbCached('/models/desert_outer_dunes_ring_hq.glb').then((tpl) => {
        if (!tpl) return;
        const clone = tpl.clone(true);
        clone.traverse((o) => {
          if (o.isMesh) {
            o.receiveShadow = true;
            o.castShadow = false;
            if (o.material && o.material.map) {
              const m = o.material.map;
              if ('colorSpace' in m && THREE.SRGBColorSpace) m.colorSpace = THREE.SRGBColorSpace;
              else if (THREE.sRGBEncoding) m.encoding = THREE.sRGBEncoding;
            }
          }
        });
        clone.scale.set(1.22, 0.85, 1.22);
        clone.position.y = -0.05;
        this.scene.remove(duneRing);
        this.scene.add(clone);
        this.duneRingMesh = clone;
      });

      // Extra surrounding desert palm/prop ring outside walls
      this.outerDecorGroup = new THREE.Group();
      this.scene.add(this.outerDecorGroup);

      // Arena-specific obstacles group (respect explicit map choice or cycle non-repeating on random!)
      this.obGroup = new THREE.Group();
      this.scene.add(this.obGroup);
      let startArena = 0;
      if (this.isHost) {
        const parsed = Number(this.arenaChoice);
        if (this.arenaChoice !== 'random' && Number.isInteger(parsed) && ARENAS[parsed]) {
          startArena = parsed;
        } else {
          const prev = typeof window._lastTankArena === 'number' ? window._lastTankArena : -1;
          const choices = ARENAS.map((_, idx) => idx).filter(idx => idx !== prev);
          startArena = choices[Math.floor(Math.random() * choices.length)];
        }
        window._lastTankArena = startArena;
      }

      // Perimeter Stone Walls — inner face aligned EXACTLY at ±halfX, ±halfZ!
      const wallTex = createStoneWallTexture();
      const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
      const wallThick = 0.82;
      const offX = this.halfX + wallThick * 0.5;
      const offZ = this.halfZ + wallThick * 0.5;
      const wallH = new THREE.BoxGeometry(sizeX + wallThick * 2, 1.45, wallThick);
      const wallV = new THREE.BoxGeometry(wallThick, 1.45, sizeZ + wallThick * 2);
      const north = new THREE.Mesh(wallH, wallMat); north.position.set(0, 0.68, -offZ);
      const south = new THREE.Mesh(wallH, wallMat); south.position.set(0, 0.68,  offZ);
      const west  = new THREE.Mesh(wallV, wallMat); west.position.set(-offX, 0.68, 0);
      const east  = new THREE.Mesh(wallV, wallMat); east.position.set( offX, 0.68, 0);
      this.perimeterWalls = [north, south, west, east];
      this.perimeterWallMat = wallMat;
      this.perimeterWalls.forEach(w => { w.castShadow = true; w.receiveShadow = true; });
      this.scene.add(north, south, west, east);

      const postMat = new THREE.MeshStandardMaterial({ color: 0x6e4422, roughness: 0.92 });
      [
        [-offX, -offZ],
        [ offX, -offZ],
        [ offX,  offZ],
        [-offX,  offZ]
      ].forEach(([cx, cz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.05, 1.45), postMat);
        post.position.set(cx, 0.98, cz);
        post.castShadow = true;
        post.receiveShadow = true;
        this.scene.add(post);
      });

      // (Biome-specific outer trees are spawned inside outerDecorGroup)


      // Bright Golden Sun & Drifting Clouds
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(4.8, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xfff5b0, fog: false })
      );
      sun.position.set(36, 36, -68);
      this.scene.add(sun);

      const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, fog: false });
      for (let i = 0; i < 10; i++) {
        const cg = new THREE.Group();
        const p1 = new THREE.Mesh(new THREE.SphereGeometry(2.5, 10, 8), cloudMat);
        const p2 = new THREE.Mesh(new THREE.SphereGeometry(1.85, 10, 8), cloudMat); p2.position.set(-2.2, -0.3, 0);
        const p3 = new THREE.Mesh(new THREE.SphereGeometry(1.95, 10, 8), cloudMat); p3.position.set( 2.2, -0.2, 0.2);
        cg.add(p1, p2, p3);
        cg.scale.set(1.35, 0.65, 0.88);
        cg.position.set(-64 + i * 16, 20 + (i % 3) * 4.5, -44 - (i % 2) * 16);
        this.scene.add(cg);
        this.clouds.push(cg);
      }

      // Now apply arena biome AFTER perimeterWallMat & clouds exist so sandstone wall tint and cloud visibility take effect immediately!
      this._setArena(startArena);
    }

    // ========================================================================
    // POOLED FADING 3D TREAD MARKS & TACTICAL INDICATORS (Zero Per-Frame GC!)
    // ========================================================================
    _initTreadPool() {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 32;
      const ctx = c.getContext('2d');
      ctx.fillStyle = 'rgba(28, 22, 14, 0.58)';
      ctx.fillRect(6, 4, 16, 24);
      ctx.fillRect(42, 4, 16, 24);
      ctx.fillStyle = 'rgba(18, 14, 9, 0.4)';
      for (let y = 6; y < 26; y += 7) {
        ctx.fillRect(6, y, 16, 3);
        ctx.fillRect(42, y, 16, 3);
      }
      const treadTex = new THREE.CanvasTexture(c);
      const geo = new THREE.PlaneGeometry(1.52, 0.62);

      this.treadPool = [];
      for (let i = 0; i < 64; i++) {
        const mat = new THREE.MeshBasicMaterial({
          map: treadTex, transparent: true, opacity: 0, depthWrite: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.028;
        mesh.visible = false;
        this.scene.add(mesh);
        this.treadPool.push({ mesh, mat, age: 99, maxAge: 3.4 });
      }
      this.treadCursor = 0;
    }

    _stampTread(x, z, hullRot) {
      if (!this.treadPool || this.treadPool.length === 0) return;
      const item = this.treadPool[this.treadCursor];
      this.treadCursor = (this.treadCursor + 1) % this.treadPool.length;
      item.mesh.position.set(x, 0.036, z);
      item.mesh.rotation.set(-Math.PI / 2, 0, -hullRot);
      item.mesh.visible = true;
      item.age = 0;
      item.mat.opacity = 0.42;
    }

    _buildTacticalIndicators() {
      // Nearest-Enemy Compact Crimson Diamond Pip (visually distinct from Flag chevron!)
      const pipGrp = new THREE.Group();
      const pipMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.92 });
      const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), pipMat);
      pip.scale.set(0.85, 0.45, 1.35);
      pip.position.set(0, 0.3, 1.5);
      pipGrp.add(pip);
      pipGrp.visible = false;
      this.scene.add(pipGrp);
      this.enemyPip = { grp: pipGrp, mat: pipMat };

      // Faint 3D Manual Drag-to-Aim Range Line ahead of player's barrel
      const aimGeo = new THREE.PlaneGeometry(0.16, 1.0);
      aimGeo.translate(0, 0.5, 0);
      const aimMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false
      });
      const aimMesh = new THREE.Mesh(aimGeo, aimMat);
      aimMesh.rotation.x = -Math.PI / 2;
      aimMesh.position.y = 0.24;
      aimMesh.visible = false;
      this.scene.add(aimMesh);
      this.aimLineMesh = aimMesh;
    }

    // ========================================================================
    // CAPTURE THE FLAG — SCULPTED STONE PEDESTAL BASES & ANIMATED FLAGS
    // ========================================================================
    _buildCtfBasesAndFlags() {
      if (!this.flags) return;
      const configs = [
        { team: 'A', hex: 0x3b82f6, dark: 0x1e3a8a, glow: 0x60a5fa },
        { team: 'B', hex: 0xef4444, dark: 0x7f1d1d, glow: 0xf87171 }
      ];
      // Midfield dashed divider line
      const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24 });
      for (let z = -this.halfZ + 2; z <= this.halfZ - 2; z += 3.0) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 1.5), lineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(0, 0.03, z);
        this.scene.add(dash);
      }

      const stoneRimMat = new THREE.MeshStandardMaterial({ color: 0x8b95a2, roughness: 0.9, flatShading: true });
      const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });

      for (const cfg of configs) {
        const fl = this.flags[cfg.team];
        const baseGroup = new THREE.Group();
        baseGroup.position.set(fl.homeX, 0, fl.homeZ);

        // Grounded AO shadow under stone pedestal
        if (this.aoTex) {
          const ao = new THREE.Mesh(
            new THREE.PlaneGeometry(7.8, 7.8),
            new THREE.MeshBasicMaterial({ map: this.aoTex, transparent: true, depthWrite: false, opacity: 0.65 })
          );
          ao.rotation.x = -Math.PI / 2;
          ao.position.y = 0.02;
          baseGroup.add(ao);
        }

        // Low sculpted circular stone dais
        const outerStone = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.35, 0.22, 24), stoneRimMat);
        outerStone.position.y = 0.11;
        outerStone.receiveShadow = true;
        baseGroup.add(outerStone);

        const innerSlate = new THREE.Mesh(new THREE.CylinderGeometry(2.48, 2.6, 0.26, 24), stoneDarkMat);
        innerSlate.position.y = 0.13;
        innerSlate.receiveShadow = true;
        baseGroup.add(innerSlate);

        // Team-tinted emblem plate inlaid at center
        const teamInlay = new THREE.Mesh(
          new THREE.CylinderGeometry(1.72, 1.82, 0.28, 20),
          new THREE.MeshStandardMaterial({ color: cfg.dark, emissive: cfg.hex, emissiveIntensity: 0.18, roughness: 0.6 })
        );
        teamInlay.position.y = 0.14;
        teamInlay.receiveShadow = true;
        baseGroup.add(teamInlay);

        // 10 carved stone perimeter curb stones around the circular base
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2;
          const curb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.42), stoneRimMat);
          curb.position.set(Math.cos(ang) * 3.02, 0.17, Math.sin(ang) * 3.02);
          curb.rotation.y = -ang + Math.PI / 2;
          curb.castShadow = true;
          curb.receiveShadow = true;
          baseGroup.add(curb);
        }

        // Pulsing luminous energy ring (shows capture/defense state cleanly!)
        const pulseMat = new THREE.MeshBasicMaterial({
          color: cfg.glow, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false
        });
        const pulseRing = new THREE.Mesh(new THREE.RingGeometry(2.58, 2.86, 36), pulseMat);
        pulseRing.rotation.x = -Math.PI / 2;
        pulseRing.position.y = 0.27;
        baseGroup.add(pulseRing);

        const outerGlowMat = new THREE.MeshBasicMaterial({
          color: cfg.hex, side: THREE.DoubleSide, transparent: true, opacity: 0.2, depthWrite: false
        });
        const outerGlow = new THREE.Mesh(new THREE.RingGeometry(3.45, 4.35, 36), outerGlowMat);
        outerGlow.rotation.x = -Math.PI / 2;
        outerGlow.position.y = 0.04;
        baseGroup.add(outerGlow);

        this.ctfBaseRings.push({ team: cfg.team, pulseRing, pulseMat, outerGlow, outerGlowMat });
        this.scene.add(baseGroup);

        // Movable 3D Flagpole + Waving Banner + Beacon
        const flagGrp = new THREE.Group();
        flagGrp.position.set(fl.x, 0, fl.z);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.09, 3.8, 8),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25 })
        );
        pole.position.y = 1.9;
        pole.castShadow = true;
        flagGrp.add(pole);

        const finial = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.5, metalness: 0.6 })
        );
        finial.position.y = 3.88;
        flagGrp.add(finial);

        const clothGeo = new THREE.BoxGeometry(1.65, 1.0, 0.09);
        clothGeo.translate(0.82, 0, 0);
        const clothMat = new THREE.MeshStandardMaterial({
          color: cfg.hex, emissive: cfg.hex, emissiveIntensity: 0.35, roughness: 0.45
        });
        const cloth = new THREE.Mesh(clothGeo, clothMat);
        cloth.position.set(0, 3.25, 0);
        cloth.castShadow = true;
        flagGrp.add(cloth);

        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.22, 0.11),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        stripe.position.set(0.82, 0, 0);
        cloth.add(stripe);

        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.8, 8.5, 12, 1, true),
          new THREE.MeshBasicMaterial({ color: cfg.hex, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
        );
        beacon.position.y = 4.25;
        beacon.visible = false;
        flagGrp.add(beacon);

        this.scene.add(flagGrp);
        const fEntry = { grp: flagGrp, cloth, beacon };
        this.flagMeshes[cfg.team] = fEntry;
        const flagColor = cfg.team === 'A' ? 'blue' : 'red';
        loadGlbCached(`/models/banners/hd_team_flag_podium_${flagColor}.glb`).then((tpl) => {
          if (!tpl || !this.flagMeshes[cfg.team]) return;
          const clone = tpl.clone(true);
          clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
          clone.scale.setScalar(0.84);
          flagGrp.children.forEach(c => { if (c !== beacon) c.visible = false; });
          flagGrp.add(clone);
          const hdCloth = clone.getObjectByName('Flag_Cloth');
          if (hdCloth) fEntry.cloth = hdCloth;
        });
      }

      // Sculpted Winged Flag Objective Pointer Chevron for local player in CTF
      const arrowGrp = new THREE.Group();
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const arrowCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 4), arrowMat);
      arrowCone.rotation.x = Math.PI / 2;
      arrowCone.position.set(0, 0.42, 2.02);
      const flagDot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      flagDot.position.set(0, 0.54, 1.65);
      arrowGrp.add(arrowCone, flagDot);
      this.scene.add(arrowGrp);
      this.objArrow = { grp: arrowGrp, mat: arrowMat };
    }

    // ========================================================================
    // SCULPTED 3D MINI-TANK BUILDER (Animated Treads + Cryo Barrel + Ice Cage)
    // ========================================================================
    _spawnTankMesh(t) {
      const rootGroup = new THREE.Group();
      const isMe = t.id === this.myId;

      if (this.mode === 'ctf' && t.team) {
        const teamRing = new THREE.Mesh(
          new THREE.RingGeometry(1.16, 1.32, 28),
          new THREE.MeshBasicMaterial({
            color: t.team === 'A' ? 0x3b82f6 : 0xef4444,
            side: THREE.DoubleSide, transparent: true, opacity: 0.72
          })
        );
        teamRing.rotation.x = -Math.PI / 2;
        teamRing.position.y = 0.04;
        rootGroup.add(teamRing);
      }

      if (isMe) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.98, 1.15, 28),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.055;
        rootGroup.add(ring);
      }

      const hullGroup = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: t.color, emissive: t.color, emissiveIntensity: 0.05, roughness: 0.36, metalness: 0.34
      });
      const darkTrimMat = new THREE.MeshStandardMaterial({
        color: t.darkColor, roughness: 0.45, metalness: 0.35
      });
      const rubberMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.88, metalness: 0.12 });
      const steelMat  = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.68 });

      [-0.64, 0.64].forEach(sideX => {
        const belt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 1.48), rubberMat);
        belt.position.set(sideX, 0.24, 0);
        belt.castShadow = true;
        belt.receiveShadow = true;
        hullGroup.add(belt);

        [-0.68, 0.68].forEach(zPos => {
          const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.34, 12), rubberMat);
          drum.rotation.z = Math.PI / 2;
          drum.position.set(sideX, 0.25, zPos);
          drum.castShadow = true;
          hullGroup.add(drum);
        });

        [-0.48, -0.16, 0.16, 0.48].forEach(zPos => {
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 10), steelMat);
          hub.rotation.z = Math.PI / 2;
          hub.position.set(sideX, 0.2, zPos);
          hullGroup.add(hub);
        });

        const fender = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 1.62), darkTrimMat);
        fender.position.set(sideX, 0.46, 0);
        fender.castShadow = true;
        hullGroup.add(fender);
      });

      // Animated metallic tread cleats
      const links = [];
      for (const sx of [-0.815, 0.815]) {
        for (let i = 0; i < 9; i++) {
          const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.08), steelMat);
          l.position.set(sx, 0.1, -0.72 + i * 0.18);
          l.userData.z = i * 0.18;
          hullGroup.add(l);
          links.push(l);
        }
      }

      const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.38, 1.46), bodyMat);
      lowerHull.position.set(0, 0.38, 0);
      lowerHull.castShadow = true;
      lowerHull.receiveShadow = true;
      hullGroup.add(lowerHull);

      const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 1.24), darkTrimMat);
      upperDeck.position.set(0, 0.62, -0.04);
      upperDeck.castShadow = true;
      hullGroup.add(upperDeck);

      const glacis = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.34), bodyMat);
      glacis.position.set(0, 0.56, 0.68);
      glacis.rotation.x = 0.48;
      glacis.castShadow = true;
      hullGroup.add(glacis);

      const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff8c5 });
      [-0.34, 0.34].forEach(lx => {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 10), lampMat);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(lx, 0.56, 0.78);
        hullGroup.add(lamp);
      });

      [-0.28, 0.28].forEach(ex => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.26, 8), steelMat);
        pipe.rotation.x = Math.PI / 2.4;
        pipe.position.set(ex, 0.56, -0.78);
        hullGroup.add(pipe);
      });

      rootGroup.add(hullGroup);

      // ---- ROUNDED CAST-STEEL TURRET ----
      const turretGroup = new THREE.Group();
      turretGroup.position.set(0, 0.84, -0.02);

      const turretDome = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.4, 8), bodyMat);
      turretDome.castShadow = true;
      turretDome.receiveShadow = true;
      turretGroup.add(turretDome);

      const bustle = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.36), darkTrimMat);
      bustle.position.set(0, 0.02, -0.42);
      bustle.castShadow = true;
      turretGroup.add(bustle);

      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.14, 12), steelMat);
      hatch.position.set(-0.1, 0.25, -0.08);
      hatch.castShadow = true;
      turretGroup.add(hatch);

      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.78, 5), rubberMat);
      antenna.position.set(0.24, 0.5, -0.34);
      antenna.rotation.x = -0.14;
      turretGroup.add(antenna);

      const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.24), steelMat);
      mantlet.position.set(0, 0.02, 0.46);
      mantlet.castShadow = true;
      turretGroup.add(mantlet);

      const barrelMount = new THREE.Group();
      turretGroup.add(barrelMount);

      const barrels = {};
      const makeGunMat = (tint) => new THREE.MeshStandardMaterial({
        color: 0x334155, emissive: tint, emissiveIntensity: 0.16, metalness: 0.72, roughness: 0.28
      });

      const bPistol = new THREE.Group();
      const pTube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.92, 10), makeGunMat(WEAPONS.pistol.color));
      pTube.rotation.x = Math.PI / 2; pTube.position.set(0, 0.02, 0.85); pTube.castShadow = true;
      const pTip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 10), steelMat);
      pTip.rotation.x = Math.PI / 2; pTip.position.set(0, 0.02, 1.3);
      bPistol.add(pTube, pTip);
      barrelMount.add(bPistol);
      barrels.pistol = bPistol;

      const bSmg = new THREE.Group();
      const smgMat = makeGunMat(WEAPONS.smg.color);
      [-0.13, 0.13].forEach(bx => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 1.12, 8), smgMat);
        b.rotation.x = Math.PI / 2; b.position.set(bx, 0.02, 0.92); b.castShadow = true;
        bSmg.add(b);
      });
      bSmg.visible = false;
      barrelMount.add(bSmg);
      barrels.smg = bSmg;

      const bRocket = new THREE.Group();
      const rPod = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 1.15, 10), makeGunMat(WEAPONS.rocket.color));
      rPod.rotation.x = Math.PI / 2; rPod.position.set(0, 0.04, 0.9); rPod.castShadow = true;
      const rRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 14), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      rRing.position.set(0, 0.04, 1.46);
      bRocket.add(rPod, rRing);
      bRocket.visible = false;
      barrelMount.add(bRocket);
      barrels.rocket = bRocket;

      const bSniper = new THREE.Group();
      const snpBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 1.85, 10), makeGunMat(WEAPONS.sniper.color));
      snpBarrel.rotation.x = Math.PI / 2; snpBarrel.position.set(0, 0.02, 1.24); snpBarrel.castShadow = true;
      const snpBrake = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.24), steelMat);
      snpBrake.position.set(0, 0.02, 2.15);
      const snpLaser = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.03, 2.2),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.42 })
      );
      snpLaser.position.set(0, 0.02, 2.4);
      bSniper.add(snpBarrel, snpBrake, snpLaser);
      bSniper.visible = false;
      barrelMount.add(bSniper);
      barrels.sniper = bSniper;

      const bShotgun = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.12, 0.98, 10), makeGunMat(WEAPONS.shotgun.color));
      bShotgun.rotation.x = Math.PI / 2; bShotgun.position.set(0, 0.02, 0.88); bShotgun.castShadow = true;
      bShotgun.visible = false;
      barrelMount.add(bShotgun);
      barrels.shotgun = bShotgun;

      // Cryo Freeze Cannon Barrel (glowing frost coils)
      const bCryo = new THREE.Group();
      const cryoTube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.15, 10), makeGunMat(0x22d3ee));
      cryoTube.rotation.x = Math.PI / 2; cryoTube.position.set(0, 0.03, 0.92); cryoTube.castShadow = true;
      const cryoCoilMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
      [0.72, 1.05, 1.38].forEach(cz => {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 12), cryoCoilMat);
        coil.position.set(0, 0.03, cz);
        bCryo.add(coil);
      });
      bCryo.add(cryoTube);
      bCryo.visible = false;
      barrelMount.add(bCryo);
      barrels.cryo = bCryo;

      // 3D Muzzle Flash Burst Cone (brief bright blast on cannon fire!)
      const muzzleFlash = new THREE.Group();
      const mfCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.68, 7),
        new THREE.MeshBasicMaterial({ color: 0xfff7cc, transparent: true, opacity: 0.95 })
      );
      mfCore.rotation.x = Math.PI / 2;
      mfCore.position.z = 0.25;
      const mfHalo = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 7, 7),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72 })
      );
      muzzleFlash.add(mfCore, mfHalo);
      muzzleFlash.position.set(0, 0.03, 1.48);
      muzzleFlash.visible = false;
      barrelMount.add(muzzleFlash);

      rootGroup.add(turretGroup);

      // Shield / Spawn Invulnerability Dome
      const shieldMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.34, wireframe: true
      });
      const shieldBubble = new THREE.Mesh(new THREE.SphereGeometry(1.42, 16, 12), shieldMat);
      shieldBubble.position.y = 0.68;
      shieldBubble.visible = true;
      rootGroup.add(shieldBubble);

      // 3D Translucent Ice Crystal Cage (shown when frozen by Freeze Burst!)
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.45,
        transparent: true, opacity: 0.56, roughness: 0.12, metalness: 0.2, flatShading: true
      });
      const iceCage = new THREE.Mesh(new THREE.DodecahedronGeometry(1.36, 0), iceMat);
      iceCage.position.y = 0.72;
      iceCage.scale.set(1.05, 0.88, 1.18);
      iceCage.visible = false;
      rootGroup.add(iceCage);

      this.scene.add(rootGroup);
      const tmEntry = {
        rootGroup, hullGroup, turretGroup, barrelMount, barrels, muzzleFlash,
        bodyMat, shieldBubble, shieldMat, iceCage, links,
        hdBarrel: null, hdLoaded: false
      };
      this.tankMeshes.set(t.id, tmEntry);

      const hdCol = this.mode === 'ctf'
        ? (t.team === 'B' ? 'red' : 'blue')
        : (HD_TANK_COLOR_MAP[t.color] || ['blue', 'red', 'gold', 'green', 'purple', 'olive', 'orange'][t.idx % 7] || 'blue');
      const HD_TANK_SCALE = 0.72;
      loadGlbCached(`/models/tanks/hd_tank_${hdCol}.glb`).then((tpl) => {
        if (!tpl || !this.tankMeshes.has(t.id)) return;
        const clone = tpl.clone(true);
        tunePbrMaterials(clone, 0.44, 0.40, true);
        clone.scale.setScalar(HD_TANK_SCALE);
        const hdTurret = clone.getObjectByName('Turret');
        const hdBarrel = clone.getObjectByName('Barrel');
        hullGroup.children.forEach(c => { c.visible = false; });
        turretGroup.children.forEach(c => { if (c !== barrelMount) c.visible = false; });
        barrelMount.position.set(0, 0.84, 0.14);
        barrelMount.children.forEach(c => { if (c !== muzzleFlash) c.visible = false; });
        if (hdTurret) {
          const origPos = hdTurret.position.clone();
          hdTurret.parent.remove(hdTurret);
          turretGroup.position.set(0, 0, 0);
          hdTurret.scale.setScalar(HD_TANK_SCALE);
          hdTurret.position.set(
            origPos.x * HD_TANK_SCALE,
            origPos.y * HD_TANK_SCALE,
            origPos.z * HD_TANK_SCALE
          );
          turretGroup.add(hdTurret);
          if (hdBarrel) {
            tmEntry.hdBarrel = hdBarrel;
            tmEntry.hdBarrelBaseZ = hdBarrel.position.z;
          }
          muzzleFlash.position.set(0, 0.835, 1.88);
          muzzleFlash.scale.setScalar(0.78);
        }
        hullGroup.add(clone);
        tmEntry.hdLoaded = true;
      });

      if (this.hudLayer) {
        const el = document.createElement('div');
        el.className = 'neon-fighter-tag' + (isMe ? ' is-me' : '');
        const teamDot = this.mode === 'ctf'
          ? `<i style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${t.team === 'A' ? '#3b82f6' : '#ef4444'};margin-inline-end:3px"></i>`
          : '';
        el.innerHTML = `<span class="nft-name">${teamDot}${escapeHtml(t.name)}</span><div class="nft-hp"><span class="nft-hp-fill" style="background:${t.cssColor}"></span></div>`;
        this.hudLayer.appendChild(el);
        this.labelEls.set(t.id, el);
      }
    }

    // ========================================================================
    // PICKUPS (Weapons, Deployable Mines, Freeze Nova & Utility Buffs)
    // ========================================================================
    _getCrateTex(cssColor) {
      if (!this.crateTexCache.has(cssColor)) {
        this.crateTexCache.set(cssColor, createCrateTexture(cssColor));
      }
      return this.crateTexCache.get(cssColor);
    }

    _spawnRandomPickup(forcedType = null) {
      const maxPickups = this.tanks.length >= 6 || this.mode === 'ctf' ? 11 : 9;
      if (this.pickups.length >= maxPickups) return;
      const freePads = this.pickupPads.filter(pad =>
        !this._solidAt(pad.x, pad.z, 1.35) &&
        !this.pickups.some(pk => Math.hypot(pk.x - pad.x, pk.z - pad.z) < 2.2)
      );
      if (freePads.length === 0) return;
      const pad = freePads[Math.floor(Math.random() * freePads.length)];
      const def = forcedType
        ? (PICKUP_DEFS.find(d => d.type === forcedType) || pickWeightedPickup())
        : pickWeightedPickup();

      const pk = {
        id: 'pk_' + Math.random().toString(36).slice(2, 8),
        type: def.type,
        kind: def.kind,
        svg: def.svg,
        label: def.label,
        color: def.color,
        css: def.css,
        x: pad.x,
        z: pad.z
      };
      this.pickups.push(pk);
      this._createPickupVisual(pk);
      this._spawnRingWave(pk.x, pk.z, pk.color, 2.0, 0.42);
    }

    _createPickupVisual(pk) {
      if (this.pickupMeshes.has(pk.id)) return;
      const grp = new THREE.Group();
      grp.position.set(pk.x, 0, pk.z);

      let core;
      if (pk.kind === 'weapon') {
        core = new THREE.Mesh(
          new THREE.BoxGeometry(0.92, 0.92, 0.92),
          new THREE.MeshStandardMaterial({ map: this._getCrateTex(pk.css), roughness: 0.62 })
        );
      } else if (pk.kind === 'gadget') {
        core = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.62, 0.36, 10),
          new THREE.MeshStandardMaterial({
            color: 0x334155, emissive: pk.color, emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.65
          })
        );
      } else {
        core = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.6, 0),
          new THREE.MeshStandardMaterial({
            color: pk.color, emissive: pk.color, emissiveIntensity: 0.35, roughness: 0.22, metalness: 0.2
          })
        );
      }
      core.position.y = 1.05;
      core.castShadow = true;
      core.name = 'core';
      grp.add(core);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.76, 1.0, 24),
        new THREE.MeshBasicMaterial({ color: pk.color, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.06;
      grp.add(halo);

      this.scene.add(grp);
      this.pickupMeshes.set(pk.id, grp);

      // Upgrade pickup visual to real .glb model
      const pkUrl = pk.type === 'medkit'
        ? '/models/ammo_projectiles/pickup_repair_kit.glb'
        : pk.type === 'mine'
          ? '/models/ammo_projectiles/pickup_mine_tactical.glb'
          : (pk.type === 'rocket' || pk.type === 'cryo' || pk.type === 'sniper')
            ? '/models/ammo_projectiles/ammo_rack_shells.glb'
            : '/models/ammo_projectiles/ammo_crate_military.glb';
      loadGlbCached(pkUrl).then((tpl) => {
        if (!tpl || !this.pickupMeshes.has(pk.id)) return;
        const clone = tpl.clone(true);
        clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        clone.scale.setScalar(pk.type === 'mine' ? 1.55 : 1.35);
        clone.position.y = pk.type === 'mine' ? 0.15 : 0.0;
        const beacon = clone.getObjectByName('Beacon_Ring');
        if (beacon) beacon.name = 'ring';
        if (core) {
          core.children.forEach(c => { c.visible = false; });
          if (core.isMesh) core.material = new THREE.MeshBasicMaterial({ visible: false });
          core.add(clone);
        } else {
          grp.add(clone);
        }
      });

      if (this.hudLayer) {
        const el = document.createElement('div');
        el.className = 'neon-pickup-tag';
        el.style.borderColor = pk.css;
        el.innerHTML = `<span class="pk-svg" style="color:${pk.css}">${pk.svg}</span><strong>${escapeHtml(pk.label)}</strong>`;
        this.hudLayer.appendChild(el);
        this.pickupLabels.set(pk.id, el);
      }
    }

    _removePickupVisual(id) {
      const m = this.pickupMeshes.get(id);
      if (m) { this.scene.remove(m); this.pickupMeshes.delete(id); }
      const el = this.pickupLabels.get(id);
      if (el) { el.remove(); this.pickupLabels.delete(id); }
    }

    _collectPickup(t, pk) {
      this._spawnBurst(pk.x, 1.0, pk.z, pk.color, 16, 6.0);
      this._spawnRingWave(pk.x, pk.z, pk.color, 2.8, 0.38);
      this._sfx('pickup', pk.x, pk.z);

      let bannerMsg = '';
      if (pk.kind === 'weapon') {
        const wDef = WEAPONS[pk.type];
        if (wDef) {
          t.weapon = wDef.id;
          t.ammo = wDef.ammo;
          t.fireCd = 0;
          bannerMsg = `سلاح ${wDef.name} (${wDef.ammo})`;
        }
      } else if (pk.type === 'mine') {
        t.mines = Math.min(4, (t.mines || 0) + 2);
        bannerMsg = `ألغام أرضية (${t.mines}) — اضغط زر اللغم للزرع`;
      } else if (pk.type === 'freeze') {
        t.freezes = Math.min(3, (t.freezes || 0) + 1);
        bannerMsg = `قنبلة تجميد (${t.freezes}) — اضغط زر الجليد للتفجير`;
      } else if (pk.type === 'medkit') {
        t.repairs = Math.min(3, (t.repairs || 0) + 1);
        bannerMsg = `حزمة إصلاح (${t.repairs}) — اضغط زر + للترميم`;
      } else if (pk.type === 'shield') {
        t.shieldTimer = 7.5;
        bannerMsg = 'درع حماية (7 ثوانٍ)';
      } else if (pk.type === 'turbo') {
        t.turboTimer = 7.5;
        bannerMsg = 'تيربو محرك (7 ثوانٍ)';
      }

      if (t.id === this.myId && bannerMsg) {
        this.onBanner(bannerMsg, pk.css);
      }
      this._emitHud();
    }

    // Single-use tactical Freeze Detonation ability (like Mine, triggered on demand!)
    _detonateFreeze(caster) {
      if ((caster.freezes || 0) <= 0 || caster.freezeCd > 0) return;
      caster.freezes -= 1;
      caster.freezeCd = 1.0;

      const novaRadius = 11.2;
      this._spawnRingWave(caster.x, caster.z, 0x22d3ee, novaRadius, 0.58);
      this._spawnBurst(caster.x, 0.9, caster.z, 0x67e8f9, 26, 9.2);
      this._sfx('freeze', caster.x, caster.z);
      this.shakeMag = Math.min(0.45, this.shakeMag + 0.18);

      let hitCount = 0;
      for (const o of this.tanks) {
        if (!o.alive || !this._isEnemy(caster, o) || o.invulnTimer > 0) continue;
        const d = Math.hypot(o.x - caster.x, o.z - caster.z);
        if (d <= novaRadius) {
          hitCount++;
          o.freezeTimer = Math.max(o.freezeTimer, 3.6);
          this._damageTank(o, 18, 0, 0, caster);
          if (o.id === this.myId) this.onBanner('تم تجميدك بتفجير جليدي!', '#67e8f9');
        }
      }
      if (caster.id === this.myId) {
        this.onBanner(hitCount > 0 ? `تفجير جليدي أصاب ${hitCount}! (المتبقي: ${caster.freezes})` : `تفجير جليدي! (المتبقي: ${caster.freezes})`, '#67e8f9');
      }
      this._emitHud();
    }

    // ========================================================================
    // DEPLOYABLE LANDMINES (Owner-Colored • 30s Auto-Detonation!)
    // ========================================================================
    _plantMine(t) {
      if ((t.mines || 0) <= 0 || t.mineCd > 0) return;
      t.mines -= 1;
      t.mineCd = 0.75;

      // Limit active mines per tank to 4 (oldest removed)
      const mineList = this.mines.filter(m => m.ownerId === t.id);
      if (mineList.length >= 4) {
        const oldest = mineList[0];
        const idx = this.mines.indexOf(oldest);
        if (idx !== -1) {
          this._removeMineMesh(oldest.id);
          this.mines.splice(idx, 1);
        }
      }

      const bx = t.x - Math.sin(t.hullRot) * 1.45;
      const bz = t.z - Math.cos(t.hullRot) * 1.45;
      const mx = Math.max(-(this.halfX - 1.2), Math.min(this.halfX - 1.2, bx));
      const mz = Math.max(-(this.halfZ - 1.2), Math.min(this.halfZ - 1.2, bz));
      // Every mine takes its owner's exact color so players immediately see whose mine it is!
      const mineColor = t.color || 0xf59e0b;

      const mine = {
        id: 'mn_' + Math.random().toString(36).slice(2, 8),
        ownerId: t.id,
        team: t.team || null,
        color: mineColor,
        x: mx,
        z: mz,
        armTimer: 0.7,
        ttl: 30.0
      };
      this.mines.push(mine);
      this._addMineMesh(mine);
      this._sfx('mine', mx, mz);
      this._spawnRingWave(mx, mz, mineColor, 1.5, 0.3);
      if (t.id === this.myId) {
        this.onBanner(`تم زرع لغم! (ينفجر خلال 30ث · المتبقي: ${t.mines})`, t.cssColor || '#fbbf24');
      }
      this._emitHud();
    }

    _addMineMesh(m) {
      if (this.mineMeshes.has(m.id)) return;
      const col = m.color || 0xf59e0b;
      const grp = new THREE.Group();
      grp.position.set(m.x, 0.08, m.z);

      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.58, 0.16, 12),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 })
      );
      disc.castShadow = true;
      grp.add(disc);

      // Owner-colored outer collar band & 4 directional lugs
      const collarMat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.3 });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 6, 16), collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.06;
      grp.add(collar);

      const led = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.24, 10),
        new THREE.MeshBasicMaterial({ color: col })
      );
      led.position.y = 0.06;
      led.name = 'led';
      grp.add(led);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.62, 0.8, 20),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.02;
      ring.name = 'ring';
      grp.add(ring);

      this.scene.add(grp);
      this.mineMeshes.set(m.id, grp);

      loadGlbCached('/models/ammo_projectiles/pickup_mine_tactical.glb').then((tpl) => {
        if (!tpl || !this.mineMeshes.has(m.id)) return;
        const clone = tpl.clone(true);
        clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        clone.scale.setScalar(1.35);
        clone.position.y = -0.06;
        grp.children.forEach(c => { if (c.name !== 'ring') c.visible = false; });
        const beacon = clone.getObjectByName('Beacon_Ring');
        if (beacon) {
          beacon.userData.isBeacon = true;
          grp.userData.hdBeacon = beacon;
        }
        grp.add(clone);
      });
    }

    _removeMineMesh(id) {
      const m = this.mineMeshes.get(id);
      if (m) { this.scene.remove(m); this.mineMeshes.delete(id); }
    }

    _detonateMine(mn, idx) {
      const owner = this.tanks.find(t => t.id === mn.ownerId) || { id: mn.ownerId, team: mn.team };
      const ownerTank = this.tanks.find(x => x.id === mn.ownerId);
      this._spawnBurst(mn.x, 0.85, mn.z, mn.color || 0xf97316, 24, 8.5);
      this._spawnRingWave(mn.x, mn.z, mn.color || 0xef4444, 3.8, 0.44);
      this._sfx('boom', mn.x, mn.z);
      this.shakeMag = Math.min(0.65, this.shakeMag + 0.35);

      for (const t of this.tanks) {
        if (!t.alive || !this._isEnemy(owner, t)) continue;
        const dx = t.x - mn.x, dz = t.z - mn.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.6) {
          const falloff = d < 1.8 ? 1.0 : 0.6;
          const nx = d > 0.05 ? dx / d : 1;
          const nz = d > 0.05 ? dz / d : 0;
          this._damageTank(t, Math.round(58 * falloff), nx * 10, nz * 10, ownerTank);
        }
      }
      this._removeMineMesh(mn.id);
      this.mines.splice(idx, 1);
    }

    _updateMines(dt) {
      for (let i = this.mines.length - 1; i >= 0; i--) {
        const mn = this.mines[i];
        mn.armTimer = Math.max(0, mn.armTimer - dt);
        mn.ttl -= dt;
        // Auto-detonate with full explosion blast after 30 seconds!
        if (mn.ttl <= 0) {
          this._detonateMine(mn, i);
          continue;
        }
        if (mn.armTimer > 0) continue;

        const owner = this.tanks.find(t => t.id === mn.ownerId) || { id: mn.ownerId, team: mn.team };
        let triggered = false;
        for (const t of this.tanks) {
          if (!t.alive || !this._isEnemy(owner, t)) continue;
          if (Math.hypot(t.x - mn.x, t.z - mn.z) < 1.5) {
            triggered = true;
            break;
          }
        }
        if (triggered) {
          this._detonateMine(mn, i);
        }
      }
    }

    // ========================================================================
    // CAPTURE THE FLAG (CTF) SIMULATION
    // ========================================================================
    _dropFlag(team, x, z) {
      if (!this.flags || !this.flags[team]) return;
      const fl = this.flags[team];
      fl.status = 'dropped';
      fl.carrierId = null;
      fl.x = Math.max(-(this.halfX - 2.0), Math.min(this.halfX - 2.0, x));
      fl.z = Math.max(-(this.halfZ - 2.0), Math.min(this.halfZ - 2.0, z));
      fl.dropTimer = FLAG_AUTO_RETURN;
      this._spawnRingWave(fl.x, fl.z, team === 'A' ? 0x3b82f6 : 0xef4444, 3.2, 0.5);
      const label = team === 'A' ? 'الأزرق' : 'الأحمر';
      const msg = `سقط علم الفريق ${label}!`;
      this._feed(msg);
      this._record(['k', msg]);
    }

    _returnFlag(team, byName = null) {
      if (!this.flags || !this.flags[team]) return;
      const fl = this.flags[team];
      fl.status = 'home';
      fl.carrierId = null;
      fl.x = fl.homeX;
      fl.z = fl.homeZ;
      fl.dropTimer = 0;
      this._spawnRingWave(fl.homeX, fl.homeZ, team === 'A' ? 0x3b82f6 : 0xef4444, 3.4, 0.5);
      this._sfx('flag_return', fl.homeX, fl.homeZ);
      const label = team === 'A' ? 'الأزرق' : 'الأحمر';
      const msg = byName ? `${byName} أعاد علم الفريق ${label}!` : `عاد علم الفريق ${label} للقاعدة`;
      this._feed(msg);
      this._record(['k', msg]);
      this.onBanner(msg, team === 'A' ? '#60a5fa' : '#f87171');
    }

    _updateCtfFlags(dt) {
      if (this.mode !== 'ctf' || !this.flags) return;

      for (const teamKey of ['A', 'B']) {
        const fl = this.flags[teamKey];
        if (fl.status === 'carried') {
          const carrier = this.tanks.find(t => t.id === fl.carrierId && t.alive);
          if (!carrier) {
            this._dropFlag(teamKey, fl.x, fl.z);
          } else {
            fl.x = carrier.x;
            fl.z = carrier.z;
          }
        } else if (fl.status === 'dropped') {
          fl.dropTimer -= dt;
          if (fl.dropTimer <= 0) {
            this._returnFlag(teamKey);
          }
        }
      }

      for (const t of this.tanks) {
        if (!t.alive || !t.team) continue;
        const ownKey = t.team;
        const enemyKey = t.team === 'A' ? 'B' : 'A';
        const ownFl = this.flags[ownKey];
        const enemyFl = this.flags[enemyKey];

        // 1. Return own dropped flag on touch
        if (ownFl.status === 'dropped' && Math.hypot(t.x - ownFl.x, t.z - ownFl.z) < 2.1) {
          this._returnFlag(ownKey, t.name);
        }

        // 2. Pick up enemy flag if home or dropped
        if (!t.carryingFlag && (enemyFl.status === 'home' || enemyFl.status === 'dropped')) {
          if (Math.hypot(t.x - enemyFl.x, t.z - enemyFl.z) < 2.1) {
            enemyFl.status = 'carried';
            enemyFl.carrierId = t.id;
            enemyFl.dropTimer = 0;
            t.carryingFlag = enemyKey;
            this._spawnRingWave(t.x, t.z, 0xfef08a, 3.2, 0.45);
            this._sfx('flag_take', t.x, t.z);
            const msg = `${t.name} حمل علم الفريق ${enemyKey === 'A' ? 'الأزرق' : 'الأحمر'}!`;
            this._feed(msg);
            this._record(['k', msg]);
            this.onBanner(msg, '#fef08a');
            this._emitHud();
          }
        }

        // 3. Deliver enemy flag to own home base (when own flag is safely at base!)
        if (t.carryingFlag === enemyKey && ownFl.status === 'home') {
          if (Math.hypot(t.x - ownFl.homeX, t.z - ownFl.homeZ) < 3.0) {
            t.carryingFlag = null;
            enemyFl.status = 'home';
            enemyFl.carrierId = null;
            enemyFl.x = enemyFl.homeX;
            enemyFl.z = enemyFl.homeZ;
            this.teamScores[ownKey] = (this.teamScores[ownKey] || 0) + 1;
            t.kills += 2; // Bonus MVP points for capture!

            this._spawnBurst(ownFl.homeX, 1.5, ownFl.homeZ, 0xfef08a, 30, 10);
            this._spawnRingWave(ownFl.homeX, ownFl.homeZ, ownKey === 'A' ? 0x3b82f6 : 0xef4444, 6.5, 0.7);
            this._sfx('flag_score', ownFl.homeX, ownFl.homeZ);

            const teamName = ownKey === 'A' ? 'الفريق الأزرق' : 'الفريق الأحمر';
            const msg = `نقطة لـ${teamName}! (${this.teamScores.A} - ${this.teamScores.B})`;
            this._feed(msg);
            this._record(['k', msg]);
            this.onBanner(msg, ownKey === 'A' ? '#3b82f6' : '#ef4444');
            this._emitHud();

            if (this.teamScores[ownKey] >= CTF_WIN_SCORE) {
              this._finishMatch();
              return;
            }
          }
        }
      }
    }

    _finishMatch() {
      if (this.phase === 'match_over') return;
      this.phase = 'match_over';
      const ranked = [...this.tanks].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      window.soundFX?.winFanfare?.();
      this._emitHud();
      if (this.mode === 'ctf') {
        let winnerTeam = null;
        if (this.teamScores.A > this.teamScores.B) winnerTeam = 'A';
        else if (this.teamScores.B > this.teamScores.A) winnerTeam = 'B';
        else {
          const killsA = this.tanks.filter(t => t.team === 'A').reduce((s, x) => s + x.kills, 0);
          const killsB = this.tanks.filter(t => t.team === 'B').reduce((s, x) => s + x.kills, 0);
          winnerTeam = killsA > killsB ? 'A' : killsB > killsA ? 'B' : null;
        }
        this.onMatchOver(ranked[0], ranked, { winnerTeam, scores: { ...this.teamScores } });
      } else {
        this.onMatchOver(ranked[0], ranked, null);
      }
    }

    // ========================================================================
    // INPUT & LOOP (Merged Remote Inputs — Zero Dropped Shots Over LAN!)
    // ========================================================================
    setInput(patch) {
      Object.assign(this.input, patch);
    }

    applyRemoteInput(playerId, inputObj) {
      if (!playerId || !inputObj) return;
      const cur = this.remoteInputs[playerId] || { dx: 0, dz: 0, aimX: 0, aimZ: 0, aiming: false, attack: false, rocket: false, dash: false, mine: false, freeze: false, repair: false };
      if (typeof inputObj.dx === 'number') cur.dx = inputObj.dx;
      if (typeof inputObj.dz === 'number') cur.dz = inputObj.dz;
      if (typeof inputObj.aimX === 'number') cur.aimX = inputObj.aimX;
      if (typeof inputObj.aimZ === 'number') cur.aimZ = inputObj.aimZ;
      if (typeof inputObj.aiming === 'boolean') cur.aiming = inputObj.aiming;
      if (inputObj.attack) cur.attack = true;
      if (inputObj.rocket) cur.rocket = true;
      if (inputObj.dash) cur.dash = true;
      if (inputObj.mine) cur.mine = true;
      if (inputObj.freeze) cur.freeze = true;
      if (inputObj.repair) cur.repair = true;
      this.remoteInputs[playerId] = cur;
    }

    _handleKey(e, down) {
      const k = e.key.toLowerCase();
      if (k.startsWith('arrow') || k === ' ' || k === 'w' || k === 'a' || k === 's' || k === 'd') {
        e.preventDefault();
      }
      if (k === 'w' || k === 'arrowup')    this._keysUp = down;
      if (k === 's' || k === 'arrowdown')  this._keysDown = down;
      if (k === 'a' || k === 'arrowleft')  this._keysLeft = down;
      if (k === 'd' || k === 'arrowright') this._keysRight = down;
      if (k === 'j' || k === 'k' || k === ' ') this.input.rocket = down;
      if (k === 'shift') this.input.dash = down;
      if ((k === 'e' || k === 'f') && down) this.input.mine = true;
      if (k === 'q' && down) this.input.freeze = true;
      if (k === 'r' && down) this.input.repair = true;

      const dx = (this._keysRight ? 1 : 0) - (this._keysLeft ? 1 : 0);
      const dz = (this._keysDown ? 1 : 0) - (this._keysUp ? 1 : 0);
      if (k.startsWith('arrow') || k === 'w' || k === 'a' || k === 's' || k === 'd') {
        this.input.dx = dx;
        this.input.dz = dz;
      }
    }

    _useFieldRepair(t) {
      if (!t.alive || (t.repairs || 0) <= 0 || t.repairCd > 0 || t.hp >= t.maxHp) return;
      t.repairs -= 1;
      t.repairCd = 1.2;
      t.hp = Math.min(t.maxHp, t.hp + 50);
      this._spawnRingWave(t.x, t.z, 0x22c55e, 2.4, 0.42);
      this._spawnBurst(t.x, 1.0, t.z, 0x4ade80, 12, 4.2);
      this._sfx('pickup', t.x, t.z);
      if (t.id === this.myId) {
        this.onBanner(`إصلاح الدبابة +50 HP (المتبقي: ${t.repairs})`, '#4ade80');
        this._emitHud();
      }
    }

    _loop(now) {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (!this.paused) {
        this.clockElapsed += dt;

        if (this.isHost && this.phase === 'playing') {
          this._stepSimulation(dt);
          if (this.onNetBroadcast) {
            this.netAccum += dt;
            if (this.netAccum >= 0.05) { // 20Hz smooth LAN broadcast!
              this.netAccum = 0;
              this.onNetBroadcast(this.exportSnapshot());
            }
          }
        }

        this._updateVisuals(dt);
      }

      this.renderer.render(this.scene, this.camera);
      this._updateLabels();

      this.rafId = requestAnimationFrame((t) => this._loop(t));
    }

    _stepSimulation(dt) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      this.hudAccum += dt;
      if (this.hudAccum >= 0.14) {
        this.hudAccum = 0;
        this._emitHud();
      }

      if (this.timeLeft <= 0) {
        this._finishMatch();
        return;
      }

      this.pickupSpawnTimer -= dt;
      if (this.pickupSpawnTimer <= 0) {
        this.pickupSpawnTimer = 3.0;
        this._spawnRandomPickup();
      }

      for (const t of this.tanks) {
        if (!t.alive) {
          t.respawnTimer -= dt;
          if (t.respawnTimer <= 0) this._respawnTank(t);
          continue;
        }

        t.dashCd = Math.max(0, t.dashCd - dt);
        t.dashTime = Math.max(0, t.dashTime - dt);
        t.fireCd = Math.max(0, t.fireCd - dt);
        t.mineCd = Math.max(0, t.mineCd - dt);
        t.freezeCd = Math.max(0, t.freezeCd - dt);
        t.repairCd = Math.max(0, (t.repairCd || 0) - dt);
        t.recoil = Math.max(0, t.recoil - dt * 4.5);
        t.muzzleFlashTimer = Math.max(0, (t.muzzleFlashTimer || 0) - dt);
        t.hitFlash = Math.max(0, t.hitFlash - dt);
        t.invulnTimer = Math.max(0, t.invulnTimer - dt);
        t.shieldTimer = Math.max(0, t.shieldTimer - dt);
        t.turboTimer = Math.max(0, t.turboTimer - dt);
        t.freezeTimer = Math.max(0, t.freezeTimer - dt);

        let inp;
        if (t.id === this.myId) inp = this.input;
        else if (t.isBot) inp = this._computeBotInput(t, dt);
        else inp = this.remoteInputs[t.id] || { dx: 0, dz: 0 };

        const turnMult = t.freezeTimer > 0 ? 0.5 : 1.0;
        let nx = 0, nz = 0;
        if (t.isBot) {
          const len = Math.hypot(inp.dx || 0, inp.dz || 0);
          nx = len > 0.08 ? inp.dx / len : 0;
          nz = len > 0.08 ? inp.dz / len : 0;
          if (len > 0.08) {
            const desiredAngle = Math.atan2(nx, nz);
            t.hullRot = lerpAngle(t.hullRot, desiredAngle, Math.min(1, dt * 7.5 * turnMult));
          }
        } else {
          // Third-Person Tank Controls: Up/Down = forward/back along hull, Left/Right = steer hull!
          const throttle = Math.max(-1, Math.min(1, -(inp.dz || 0)));
          const steer    = Math.max(-1, Math.min(1, -(inp.dx || 0)));
          if (Math.abs(steer) > 0.08) {
            t.hullRot += steer * 1.45 * turnMult * dt;
          }
          if (Math.abs(throttle) > 0.08) {
            nx = Math.sin(t.hullRot) * throttle;
            nz = Math.cos(t.hullRot) * throttle;
          }
          // Turret: manual drag-to-aim OR soft forward aim-assist locking nearest enemy within ±38°!
          if (inp.aiming && (Math.abs(inp.aimX || 0) > 0.05 || Math.abs(inp.aimZ || 0) > 0.05)) {
            const manualAng = Math.atan2(inp.aimX, inp.aimZ) + (this.camYaw || 0);
            t.turretRot = lerpAngle(t.turretRot, manualAng, Math.min(1, dt * 14 * turnMult));
          } else {
            let bestAng = t.hullRot;
            let bestScore = 999;
            for (const o of this.tanks) {
              if (!o.alive || !this._isEnemy(t, o)) continue;
              const d = Math.hypot(o.x - t.x, o.z - t.z);
              if (d > 28) continue;
              const aTo = Math.atan2(o.x - t.x, o.z - t.z);
              let diff = aTo - t.hullRot;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              if (Math.abs(diff) < 0.66 && d < bestScore) {
                bestScore = d;
                bestAng = aTo;
              }
            }
            t.turretRot = lerpAngle(t.turretRot, bestAng, Math.min(1, dt * 9 * turnMult));
          }
        }

        const wasInWater = t.inWater;
        const pondR = ARENAS[this.arena]?.pond || 0;
        t.inWater = pondR > 0 && Math.hypot(t.x, t.z) < pondR;
        if (!wasInWater && t.inWater) {
          this._sfx('water', t.x, t.z);
          this._spawnBurst(t.x, 0.35, t.z, 0xbae6fd, 8, 4.0);
        }

        const waterMult = t.inWater ? 0.54 : 1.0;
        const freezeMult = t.freezeTimer > 0 ? 0.35 : 1.0;
        const turboMult = t.turboTimer > 0 ? 1.32 : 1.0;
        const carryMult = t.carryingFlag ? 0.94 : 1.0;
        const baseSpeed = 5.9 * turboMult * waterMult * freezeMult * carryMult;

        if (inp.dash && t.dashCd <= 0 && t.freezeTimer <= 0) {
          t.dashTime = 0.22;
          t.dashCd = 1.6;
          const moveMag = Math.hypot(nx, nz);
          const dirX = moveMag > 0.08 ? (nx / moveMag) : Math.sin(t.hullRot);
          const dirZ = moveMag > 0.08 ? (nz / moveMag) : Math.cos(t.hullRot);
          t.vx = dirX * (baseSpeed * 2.25);
          t.vz = dirZ * (baseSpeed * 2.25);
          this._spawnBurst(t.x - dirX * 0.8, 0.35, t.z - dirZ * 0.8, t.inWater ? 0x7dd3fc : 0xfef08a, 5, 4.2);
          this._spawnRingWave(t.x, t.z, t.inWater ? 0x38bdf8 : 0xfef08a, 1.9, 0.28);
          this._sfx('dash', t.x, t.z);
        }

        if (t.dashTime <= 0) {
          t.vx += (nx * baseSpeed - t.vx) * Math.min(1, dt * 11.0);
          t.vz += (nz * baseSpeed - t.vz) * Math.min(1, dt * 11.0);
        }

        const moveDist = Math.hypot(t.vx * dt, t.vz * dt);
        const subSteps = Math.max(1, Math.ceil(moveDist / 0.25));
        for (let s = 0; s < subSteps; s++) {
          t.x += (t.vx * dt) / subSteps;
          t.z += (t.vz * dt) / subSteps;
          this._resolveSingleTank(t);
        }

        const spd = Math.hypot(t.vx, t.vz);
        if (spd > 1.2) {
          if (t.inWater && Math.random() < 0.34) {
            this._spawnBurst(t.x, 0.22, t.z, 0xbae6fd, 2, 2.5);
            if (Math.random() < 0.28) this._spawnRingWave(t.x, t.z, 0xbae6fd, 1.5, 0.4);
          } else if (!t.inWater && Math.random() < 0.28) {
            this._spawnBurst(t.x - Math.sin(t.hullRot) * 0.75, 0.2, t.z - Math.cos(t.hullRot) * 0.75, 0xd6c39e, 1, 1.4);
          }
        }

        for (let i = this.pickups.length - 1; i >= 0; i--) {
          const pk = this.pickups[i];
          if (Math.hypot(t.x - pk.x, t.z - pk.z) < TANK_COLLISION_R + 0.9) {
            this.pickups.splice(i, 1);
            this._removePickupVisual(pk.id);
            this._collectPickup(t, pk);
          }
        }

        if ((inp.repair || (t.isBot && t.hp < t.maxHp * 0.65)) && (t.repairs || 0) > 0 && t.repairCd <= 0) {
          this._useFieldRepair(t);
        }

        if (inp.mine && (t.mines || 0) > 0 && t.mineCd <= 0) {
          this._plantMine(t);
        }

        if (inp.freeze && (t.freezes || 0) > 0 && t.freezeCd <= 0) {
          this._detonateFreeze(t);
        }

        if ((inp.rocket || inp.attack) && t.fireCd <= 0) {
          this._fireTankWeapon(t, Boolean(inp.aiming));
        }

        if (!t.isBot && t.id !== this.myId && this.remoteInputs[t.id]) {
          this.remoteInputs[t.id].attack = false;
          this.remoteInputs[t.id].rocket = false;
          this.remoteInputs[t.id].dash = false;
          this.remoteInputs[t.id].mine = false;
          this.remoteInputs[t.id].freeze = false;
          this.remoteInputs[t.id].repair = false;
        }
      }

      this._resolveAll();
      this._updateMines(dt);
      this._updateCtfFlags(dt);

      // Swept Projectiles Update
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        const stepX = pr.vx * dt;
        const stepZ = pr.vz * dt;
        const ox = pr.x, oz = pr.z;
        const subN = Math.max(1, Math.ceil(Math.hypot(stepX, stepZ) / 0.22));
        const owner = this.tanks.find(x => x.id === pr.ownerId) || { id: pr.ownerId, team: pr.team };

        let hitWall = false;
        let hitTank = null;
        for (let k = 1; k <= subN; k++) {
          pr.x = ox + (stepX * k) / subN;
          pr.z = oz + (stepZ * k) / subN;
          if (Math.abs(pr.x) >= this.halfX || Math.abs(pr.z) >= this.halfZ || this._solidAt(pr.x, pr.z, pr.radius)) {
            hitWall = true;
            break;
          }
          for (const t of this.tanks) {
            if (!t.alive || !this._isEnemy(owner, t)) continue;
            if (Math.hypot(t.x - pr.x, t.z - pr.z) < TANK_HIT_R + pr.radius) {
              hitTank = t;
              break;
            }
          }
          if (hitTank) break;
        }
        pr.traveled += Math.hypot(pr.x - ox, pr.z - oz);

        const expired = pr.traveled >= pr.maxRange;
        if (hitTank) {
          if (pr.freezeDur && hitTank.invulnTimer <= 0) {
            hitTank.freezeTimer = Math.max(hitTank.freezeTimer, pr.freezeDur);
            this._spawnBurst(hitTank.x, 1.0, hitTank.z, 0x67e8f9, 10, 5.0);
            this._sfx('freeze', hitTank.x, hitTank.z);
          }
          this._damageTank(hitTank, pr.dmg, pr.vx * pr.kbScale, pr.vz * pr.kbScale, this.tanks.find(x => x.id === pr.ownerId));
          if (hitTank.id === this.myId || pr.ownerId === this.myId) {
            this.shakeMag = Math.min(0.32, this.shakeMag + (pr.dmg >= 30 ? 0.16 : 0.06));
          }
        } else if (hitWall) {
          this._spawnBurst(pr.x, 1.05, pr.z, pr.kind === 'cryo' ? 0x67e8f9 : 0xd6c39e, 6, 4.0);
          this._sfx('wall', pr.x, pr.z);
        }

        if (hitTank || hitWall || expired) {
          this._spawnBurst(pr.x, 0.85, pr.z, pr.color, pr.splash ? 22 : 7, pr.splash ? 7.6 : 4.2);
          if (pr.splash) {
            this._spawnRingWave(pr.x, pr.z, pr.color, pr.splash, 0.4);
            this._sfx('boom', pr.x, pr.z);
            this.shakeMag = Math.min(0.42, this.shakeMag + 0.18);
            const realOwner = this.tanks.find(x => x.id === pr.ownerId);
            for (const t of this.tanks) {
              if (!t.alive || !this._isEnemy(owner, t) || t === hitTank) continue;
              const dx = t.x - pr.x, dz = t.z - pr.z;
              const d = Math.hypot(dx, dz);
              if (d < pr.splash && d > 0.1 && !this._blocked(ox, oz, t.x, t.z)) {
                this._damageTank(t, Math.round(pr.dmg * 0.55), (dx / d) * 8.5, (dz / d) * 8.5, realOwner);
              }
            }
          }
          const mesh = this.projMeshes.get(pr.id);
          if (mesh) { this.scene.remove(mesh); this.projMeshes.delete(pr.id); }
          this.projectiles.splice(i, 1);
        }
      }

      this.input.attack = false;
      this.input.rocket = false;
      this.input.dash = false;
      this.input.mine = false;
      this.input.freeze = false;
      this.input.repair = false;
    }

    _getAimAngle(t, maxRange) {
      let bestAng = t.turretRot;
      let bestScore = Infinity;
      const fx = Math.sin(t.turretRot), fz = Math.cos(t.turretRot);
      for (const o of this.tanks) {
        if (!o.alive || !this._isEnemy(t, o) || o.invulnTimer > 0) continue;
        const dx = o.x - t.x, dz = o.z - t.z;
        const d = Math.hypot(dx, dz);
        if (d > maxRange || d < 0.2) continue;
        const dot = (dx / d) * fx + (dz / d) * fz;
        if (dot > 0.78 && d < bestScore && !this._blocked(t.x, t.z, o.x, o.z)) {
          bestScore = d;
          bestAng = Math.atan2(dx, dz);
        }
      }
      return bestAng;
    }

    _spawnProjectile(owner, ang, opts) {
      const id = 'pr_' + Math.random().toString(36).slice(2, 8);
      const pr = {
        id,
        ownerId: owner.id,
        team: owner.team || null,
        kind: opts.kind || 'pistol',
        color: opts.color,
        x: owner.x + Math.sin(ang) * 1.25,
        z: owner.z + Math.cos(ang) * 1.25,
        vx: Math.sin(ang) * opts.speed,
        vz: Math.cos(ang) * opts.speed,
        traveled: 0,
        maxRange: opts.maxRange || 16,
        dmg: opts.dmg || 14,
        radius: opts.radius || 0.24,
        kbScale: opts.kbScale || 0.45,
        splash: opts.splash || 0,
        freezeDur: opts.freezeDur || 0
      };
      this.projectiles.push(pr);
      this._addShotMesh(pr);
    }

    _softTex() {
      if (this.softTex) return this.softTex;
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      return (this.softTex = new THREE.CanvasTexture(c));
    }

    _glow(color, size, opacity = 1) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._softTex(), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.scale.set(size, size, 1);
      return sp;
    }

    _shotModel(kind) {
      const g = new THREE.Group();
      const metal = (color, rough = 0.38) => new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: rough });
      const lathe = (pts, mat) => {
        const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 16), mat);
        m.rotation.x = Math.PI / 2; g.add(m); return m;
      };
      // tapered tracer: crossed planes fading toward the tail
      const trail = (len, w, color, opacity) => {
        const geo = new THREE.PlaneGeometry(w, len);
        const mat = new THREE.MeshBasicMaterial({ map: this._softTex(), color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
        for (const roll of [0, Math.PI / 2]) {
          const p = new THREE.Mesh(geo, mat);
          p.rotation.set(Math.PI / 2, roll, 0); p.position.z = -len * 0.42; g.add(p);
        }
      };
      const ogive = (r, l) => [[0, -l/2], [r, -l/2], [r, l*0.1], [r*0.82, l*0.28], [r*0.45, l*0.43], [0, l/2]];
      if (kind === 'rocket') {
        lathe(ogive(0.1, 0.85), metal(0x4b5340, 0.55));
        for (let i = 0; i < 4; i++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.18), metal(0x2b2f33));
          fin.position.z = -0.34; fin.rotation.z = i * Math.PI / 2 + Math.PI / 4; g.add(fin);
        }
        const flame = this._glow(0xff9a3c, 0.34); flame.name = 'flame';
        const holder = new THREE.Group(); holder.position.z = -0.52; holder.add(flame); g.add(holder);
        trail(1.5, 0.3, 0xff7a1a, 0.7);
      } else if (kind === 'smg') {
        trail(0.95, 0.09, 0xffc46b, 0.9); g.add(this._glow(0xfff1cc, 0.22));
      } else if (kind === 'shotgun') {
        const pellet = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), metal(0x8a8f96, 0.3));
        g.add(pellet); trail(0.6, 0.12, 0xff9d4d, 0.8);
      } else if (kind === 'cryo') {
        lathe(ogive(0.08, 0.5), metal(0xbfe9f5, 0.2));
        g.add(this._glow(0x7fd8ff, 0.34, 0.55)); trail(0.8, 0.14, 0x8fdcff, 0.55);
      } else {
        const sniper = kind === 'sniper';
        lathe(ogive(sniper ? 0.055 : 0.085, sniper ? 0.7 : 0.45), metal(0xa9773b, 0.32));
        trail(sniper ? 2.2 : 0.9, sniper ? 0.1 : 0.16, sniper ? 0xdbeaff : 0xffb25a, 0.75);
      }
      return g;
    }

    _addShotMesh(pr) {
      const kind = pr.kind || 'pistol';
      const grp = this._shotModel(kind);
      grp.position.set(pr.x, 0.88, pr.z);
      grp.rotation.y = Math.atan2(pr.vx || 0, pr.vz || 1);
      this.scene.add(grp);
      this.projMeshes.set(pr.id, grp);

      // Upgrade projectile mesh to real .glb (+Z forward) once cached
      const pUrl = kind === 'rocket'
        ? '/models/ammo_projectiles/projectile_heavy_rocket.glb'
        : kind === 'cryo'
          ? '/models/ammo_projectiles/projectile_freeze_bolt.glb'
          : (kind === 'sniper' || kind === 'electric')
            ? '/models/ammo_projectiles/projectile_electric_orb.glb'
            : '/models/ammo_projectiles/projectile_light_shell.glb';
      const pScale = kind === 'rocket' ? 0.52 : kind === 'cryo' ? 0.48 : 0.44;
      loadGlbCached(pUrl).then((tpl) => {
        if (!tpl || !this.projMeshes.has(pr.id)) return;
        const clone = tpl.clone(true);
        clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        clone.scale.setScalar(pScale);
        grp.children.forEach(c => { if (c.name !== 'flame' && !(c.isSprite)) c.visible = false; });
        grp.add(clone);
      });
    }

    // short-lived flash + rising smoke for impacts

    _blast(x, z, size) {
      const flash = this._glow(0xffb066, size * 1.6);
      flash.position.set(x, 1, z);
      const smoke = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._softTex(), color: 0x3a3632, opacity: 0.7, transparent: true, depthWrite: false }));
      smoke.position.set(x, 1, z); smoke.scale.setScalar(size);
      this.scene.add(smoke, flash);
      this.fxList.push({ type: 'blast', flash, smoke, size, age: 0, dur: 0.9, mesh: smoke, mat: smoke.material });
    }

    _grade() {
      this.scene.traverse(o => {
        for (const m of [].concat(o.material || [])) {
          if (!m.isMeshStandardMaterial || m.userData.graded) continue;
          m.userData.graded = true;
          const c = m.color, l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
          c.setRGB(c.r + (l - c.r) * 0.28, c.g + (l - c.g) * 0.28, c.b + (l - c.b) * 0.28);
          m.flatShading = false; m.envMapIntensity = 0.55; m.needsUpdate = true;
        }
      });
    }

    _environment() {
      const c = document.createElement('canvas'); c.width = 16; c.height = 64;
      const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 64);
      sky.addColorStop(0, '#6f8fb5'); sky.addColorStop(0.5, '#d9d4c6'); sky.addColorStop(0.55, '#6b604e'); sky.addColorStop(1, '#2d2a24');
      g.fillStyle = sky; g.fillRect(0, 0, 16, 64);
      const tex = new THREE.CanvasTexture(c);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        pmrem.compileEquirectangularShader();
        const envRT = pmrem.fromEquirectangular(tex);
        this.scene.environment = envRT.texture;
        tex.dispose();
        pmrem.dispose();
      } catch (_) {
        this.scene.environment = tex;
      }
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.68;
    }


    _fireTankWeapon(t, manualAim = false) {
      const wId = t.weapon || 'pistol';
      const wDef = WEAPONS[wId] || WEAPONS.pistol;
      const cdMult = (t.turboTimer > 0 ? 0.72 : 1.0) * (t.freezeTimer > 0 ? 1.45 : 1.0);
      t.fireCd = wDef.cd * cdMult;
      t.recoil = 0.3;
      t.muzzleFlashTimer = 0.085;
      this._sfx(wId === 'cryo' ? 'cryo' : (WEAPONS[wId] ? wId : 'pistol'), t.x, t.z);

      const aimAng = (t.isBot || manualAim) ? t.turretRot : this._getAimAngle(t, wDef.range);
      t.turretRot = aimAng;

      const mzX = t.x + Math.sin(aimAng) * 1.42;
      const mzZ = t.z + Math.cos(aimAng) * 1.42;
      // Bright muzzle spark + light smoke puff
      this._spawnBurst(mzX, 0.9, mzZ, 0xfff59d, 4, 3.8);
      this._spawnBurst(mzX, 0.96, mzZ, 0xcbd5e1, 3, 2.0);
      if (t.id === this.myId && wId !== 'smg') {
        this.shakeMag = Math.min(0.28, this.shakeMag + 0.06);
      }

      if (wId === 'smg') {
        const jitter = (Math.random() - 0.5) * 0.11;
        this._spawnProjectile(t, aimAng + jitter, {
          kind: 'smg', color: wDef.color, speed: wDef.speed, maxRange: wDef.range, dmg: wDef.dmg, radius: 0.17, kbScale: 0.16
        });
      } else if (wId === 'rocket') {
        this._spawnProjectile(t, aimAng, {
          kind: 'rocket', color: wDef.color, speed: wDef.speed, maxRange: wDef.range, dmg: wDef.dmg,
          radius: 0.34, kbScale: 0.72, splash: wDef.splash
        });
        this.shakeMag = Math.min(0.45, this.shakeMag + 0.15);
      } else if (wId === 'shotgun') {
        const pellets = 5;
        const arc = 0.52;
        for (let i = 0; i < pellets; i++) {
          const off = ((i / (pellets - 1)) - 0.5) * arc;
          this._spawnProjectile(t, aimAng + off, {
            kind: 'shotgun', color: wDef.color, speed: wDef.speed, maxRange: wDef.range, dmg: wDef.dmg, radius: 0.21, kbScale: 0.48
          });
        }
        this.shakeMag = Math.min(0.45, this.shakeMag + 0.16);
      } else if (wId === 'cryo') {
        this._spawnProjectile(t, aimAng, {
          kind: 'cryo', color: wDef.color, speed: wDef.speed, maxRange: wDef.range, dmg: wDef.dmg,
          radius: 0.26, kbScale: 0.22, freezeDur: wDef.freezeDur || 2.6
        });
      } else if (wId === 'sniper') {
        const dirX = Math.sin(aimAng), dirZ = Math.cos(aimAng);
        let maxLen = wDef.range;
        for (let step = 1.2; step <= wDef.range; step += 0.35) {
          const rx = t.x + dirX * step, rz = t.z + dirZ * step;
          if (Math.abs(rx) >= this.halfX || Math.abs(rz) >= this.halfZ || this._solidAt(rx, rz, 0.12)) {
            maxLen = step;
            break;
          }
        }
        const ex = t.x + dirX * maxLen, ez = t.z + dirZ * maxLen;
        this._spawnLaserBeam(t.x + dirX * 1.25, t.z + dirZ * 1.25, ex, ez, wDef.color);
        this._spawnBurst(ex, 0.88, ez, wDef.color, 14, 6.2);
        this._spawnRingWave(ex, ez, wDef.color, 2.2, 0.32);
        this.shakeMag = Math.min(0.55, this.shakeMag + 0.24);

        for (const target of this.tanks) {
          if (!target.alive || !this._isEnemy(t, target)) continue;
          const vx = target.x - t.x, vz = target.z - t.z;
          const proj = vx * dirX + vz * dirZ;
          if (proj > 0.6 && proj <= maxLen) {
            const perp = Math.abs(vx * (-dirZ) + vz * dirX);
            if (perp < TANK_HIT_R + 0.45) {
              this._damageTank(target, wDef.dmg, dirX * 10, dirZ * 10, t);
            }
          }
        }
      } else {
        this._spawnProjectile(t, aimAng, {
          kind: 'pistol', color: 0x38bdf8, speed: wDef.speed, maxRange: wDef.range, dmg: wDef.dmg, radius: 0.22, kbScale: 0.32
        });
      }

      if (Number.isFinite(t.ammo)) {
        t.ammo -= 1;
        if (t.ammo <= 0) {
          t.weapon = 'pistol';
          t.ammo = Infinity;
          if (t.id === this.myId) {
            this.onBanner('عدت للمدفع الخفيف', '#60a5fa');
          }
        }
        if (t.id === this.myId) this._emitHud();
      }
    }

    _damageTank(target, dmg, kx, kz, attacker) {
      if (target.invulnTimer > 0) {
        this._spawnBurst(target.x, 0.9, target.z, 0xffffff, 4, 3);
        return;
      }
      const finalDmg = target.shieldTimer > 0 ? Math.round(dmg * 0.45) : dmg;
      target.hp = Math.max(0, target.hp - finalDmg);
      const kbMult = target.shieldTimer > 0 ? 0.5 : 1.0;
      target.vx += kx * kbMult;
      target.vz += kz * kbMult;
      target.hitFlash = 0.16;
      this.shakeMag = Math.min(0.55, this.shakeMag + 0.16);
      this._spawnBurst(target.x, 0.9, target.z, 0xf97316, 10, 5);
      this._sfx('hit', target.x, target.z);

      if (target.hp <= 0) {
        target.alive = false;
        this._onTankDestroyed(target, attacker);
      }
      this._emitHud();
    }

    _onTankDestroyed(victim, killer) {
      const tm = this.tankMeshes.get(victim.id);
      if (tm) tm.rootGroup.visible = false;
      if (victim.carryingFlag) {
        this._dropFlag(victim.carryingFlag, victim.x, victim.z);
        victim.carryingFlag = null;
      }
      victim.deaths += 1;
      victim.respawnTimer = RESPAWN_DELAY;
      victim.weapon = 'pistol';
      victim.ammo = Infinity;
      victim.shieldTimer = 0;
      victim.turboTimer = 0;
      victim.freezeTimer = 0;

      this._spawnBurst(victim.x, 0.9, victim.z, 0xf97316, 26, 9.0);
      this._spawnBurst(victim.x, 0.9, victim.z, 0x334155, 10, 6.5);
      this._spawnRingWave(victim.x, victim.z, 0xf59e0b, 4.4, 0.52);
      this.shakeMag = 0.6;
      this._sfx('boom', victim.x, victim.z);

      const msg = killer ? `${killer.name} دمّر ${victim.name}` : `تدمّرت دبابة ${victim.name}`;
      this._feed(msg);
      this._record(['k', msg]);

      if (killer && killer.id !== victim.id) {
        killer.kills += 1;
        if (killer.id === this.myId) {
          this.onBanner(`دمّرت دبابة ${victim.name} (+1)`, '#22c55e');
        }
      }
      if (victim.id === this.myId) {
        this.onBanner('تدمّرت دبابتك — إعادة الإنزال قريباً', '#ef4444');
      }
      this._emitHud();
    }

    _respawnTank(t) {
      const rawPool = this.mode === 'ctf' && t.team
        ? getCtfTeamSpawns(t.team, this.halfX, this.halfZ)
        : getFfaSpawns(this.halfX, this.halfZ);
      const candidates = rawPool.filter(sp => !this._solidAt(sp.x, sp.z, TANK_COLLISION_R + 0.3));
      const pool = candidates.length ? candidates : rawPool;
      let bestSp = pool[0];
      let bestMinDist = -1;
      for (const sp of pool) {
        let minD = Infinity;
        for (const o of this.tanks) {
          if (!o.alive || o.id === t.id) continue;
          const weight = this._isEnemy(t, o) ? 1.0 : 2.5; // Prefer spawning far from enemies
          const d = Math.hypot(o.x - sp.x, o.z - sp.z) * weight;
          if (d < minD) minD = d;
        }
        if (minD > bestMinDist) {
          bestMinDist = minD;
          bestSp = sp;
        }
      }

      t.x = bestSp.x; t.z = bestSp.z;
      t.tx = bestSp.x; t.tz = bestSp.z;
      t.vx = 0; t.vz = 0;
      t.hullRot = this.mode === 'ctf' ? (t.team === 'A' ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(-bestSp.x, -bestSp.z);
      t.turretRot = t.hullRot;
      t.tHullRot = t.hullRot;
      t.tTurretRot = t.hullRot;
      t.hp = t.maxHp;
      t.alive = true;
      t.inWater = false;
      t.respawnTimer = 0;
      t.invulnTimer = INVULN_DURATION;
      t.freezeTimer = 0;
      t.weapon = 'pistol';
      t.ammo = Infinity;
      t.mines = 0;
      t.freezes = 0;
      t.repairs = 0;
      t.fireCd = 0.25;
      t.dashCd = 0;
      t.shieldTimer = 0;
      t.turboTimer = 0;
      t.carryingFlag = null;
      t.smoothDx = 0;
      t.smoothDz = 0;
      t.aiBypassTimer = 0;

      const tm = this.tankMeshes.get(t.id);
      if (tm) tm.rootGroup.visible = true;
      this._spawnRingWave(t.x, t.z, 0xffffff, 3.0, 0.5);
      this._spawnBurst(t.x, 0.8, t.z, 0xfef08a, 12, 4.8);
      if (t.id === this.myId) {
        this.onBanner('حماية الإنزال مفعّلة (3 ثوانٍ)', '#38bdf8');
      }
      this._emitHud();
    }

    // ========================================================================
    // SMOOTH, SMART & FAIR BOT AI (Zero Jitter + Fair Turret Speed + Base Raids!)
    // ========================================================================
    _computeBotInput(bot, dt) {
      const diff = this.difficulty || 'normal';
      const cfg = diff === 'pro'
        ? { lead: 0.72, turn: 5.8, reactMin: 0.14, reactMax: 0.30, aimErr: 0.05, dodgeR: 4.5, mineP: 0.025 }
        : diff === 'easy'
          ? { lead: 0.15, turn: 2.5, reactMin: 0.52, reactMax: 0.92, aimErr: 0.19, dodgeR: 0.0, mineP: 0.006 }
          : { lead: 0.44, turn: 4.0, reactMin: 0.28, reactMax: 0.54, aimErr: 0.11, dodgeR: 2.8, mineP: 0.015 };

      // Smooth periodic AI decisions (NO per-frame random jitter!)
      bot.aiTimer -= dt;
      if (bot.aiTimer <= 0) {
        bot.aiTimer = 0.75 + Math.random() * 0.75;
        bot.aiStrafe = Math.random() < 0.5 ? 1 : -1;
        bot.aiAimBias = (Math.random() - 0.5) * 2 * cfg.aimErr;
      }

      bot.aiLaneTimer = (bot.aiLaneTimer || 0) - dt;
      if (bot.aiLaneTimer <= 0) {
        bot.aiLaneTimer = 5.5 + Math.random() * 4.5;
        const lanes = [-14.5, 0, 14.5];
        bot.aiLaneZ = lanes[Math.floor(Math.random() * lanes.length)];
      }

      bot.aiReactCd = Math.max(0, (bot.aiReactCd || 0) - dt);
      bot.aiBypassTimer = Math.max(0, (bot.aiBypassTimer || 0) - dt);

      // 1. Pick highest-priority visible enemy target
      let target = null, bestScore = Infinity;
      let closeEnemies = 0;
      for (const o of this.tanks) {
        if (!o.alive || !this._isEnemy(bot, o)) continue;
        const dist = Math.hypot(o.x - bot.x, o.z - bot.z);
        if (dist < 9.5 && o.invulnTimer <= 0) closeEnemies++;
        let score = dist;
        if (o.invulnTimer > 0) score += 20;
        if (o.carryingFlag) score -= 14;
        if (this._blocked(bot.x, bot.z, o.x, o.z)) score += 9;
        if (score < bestScore) { bestScore = score; target = o; }
      }

      const wDef = WEAPONS[bot.weapon] || WEAPONS.pistol;
      let realD = Infinity;
      let wantFire = false;
      if (target) {
        realD = Math.hypot(target.x - bot.x, target.z - bot.z);
        const projSpd = wDef.speed > 0 ? wDef.speed : 999;
        const leadT = Math.min(0.55, (realD / projSpd) * cfg.lead);
        const px = target.x + (target.vx || 0) * leadT;
        const pz = target.z + (target.vz || 0) * leadT;
        const idealAng = Math.atan2(px - bot.x, pz - bot.z);
        const aimAng = idealAng + (bot.aiAimBias || 0);
        // Human-like smooth turret rotation speed!
        bot.turretRot = lerpAngle(bot.turretRot, aimAng, Math.min(1, dt * cfg.turn));

        const angDiff = Math.abs(normalizeAngle(bot.turretRot - idealAng));
        const clearLine = !this._blocked(bot.x, bot.z, target.x, target.z);
        if (clearLine && realD <= wDef.range * 0.92 && target.invulnTimer <= 0 && angDiff < 0.28 && bot.aiReactCd <= 0) {
          wantFire = true;
          bot.aiReactCd = bot.weapon === 'smg'
            ? cfg.reactMin * 0.45
            : cfg.reactMin + Math.random() * (cfg.reactMax - cfg.reactMin);
        }
      } else {
        // Look smoothly along movement direction when no enemy nearby
        bot.turretRot = lerpAngle(bot.turretRot, bot.hullRot, Math.min(1, dt * 4.5));
      }

      // 2. Strategic Navigation Goal (Aggressive CTF Base Raids + Tactical Lanes!)
      let goalX = null, goalZ = null;
      let urgentDash = false;
      let wantMine = false;
      let wantFreeze = false;

      if (this.mode === 'ctf' && this.flags && bot.team) {
        const ownKey = bot.team;
        const enemyKey = bot.team === 'A' ? 'B' : 'A';
        const ownFl = this.flags[ownKey];
        const enemyFl = this.flags[enemyKey];

        if (bot.carryingFlag) {
          // Sprint straight back to our base along safe flank lane!
          const distHome = Math.hypot(ownFl.homeX - bot.x, ownFl.homeZ - bot.z);
          if (distHome > 15 && Math.abs(bot.z - bot.aiLaneZ) > 4.5) {
            goalX = (bot.x + ownFl.homeX) * 0.5;
            goalZ = bot.aiLaneZ;
          } else {
            goalX = ownFl.homeX;
            goalZ = ownFl.homeZ;
          }
          urgentDash = true;
          if (realD < 9.0 && (bot.mines || 0) > 0 && Math.random() < cfg.mineP * 2.0) wantMine = true;
        } else if (ownFl.status === 'dropped' && Math.hypot(ownFl.x - bot.x, ownFl.z - bot.z) < 28) {
          // Rush to return our dropped flag!
          goalX = ownFl.x;
          goalZ = ownFl.z;
          urgentDash = true;
        } else if (ownFl.status === 'carried' && (bot.aiRole === 'defend' || Math.hypot(ownFl.x - bot.x, ownFl.z - bot.z) < 28)) {
          // Intercept the enemy carrying our flag!
          const carrier = this.tanks.find(t => t.id === ownFl.carrierId && t.alive);
          if (carrier) {
            goalX = carrier.x;
            goalZ = carrier.z;
            urgentDash = Math.hypot(carrier.x - bot.x, carrier.z - bot.z) > 7;
          }
        } else if (bot.aiRole === 'defend') {
          // Guard base entrance & plant mines at choke
          const side = bot.team === 'A' ? -1 : 1;
          goalX = ownFl.homeX - side * 8.5;
          goalZ = Math.sin(this.clockElapsed * 0.45 + bot.idx) * 8.5;
          if (Math.hypot(bot.x - ownFl.homeX, bot.z - ownFl.homeZ) < 12 && (bot.mines || 0) > 0 && Math.random() < cfg.mineP) {
            wantMine = true;
          }
        } else if (enemyFl.status !== 'carried') {
          // ACTIVE BASE RAID: Approach enemy base via tactical lane, then dive directly onto their flag!
          const distToFlag = Math.hypot(enemyFl.x - bot.x, enemyFl.z - bot.z);
          if (distToFlag > 18 && Math.abs(bot.x - enemyFl.x) > 14) {
            goalX = enemyFl.x * 0.55;
            goalZ = bot.aiLaneZ;
          } else {
            goalX = enemyFl.x;
            goalZ = enemyFl.z;
            if (distToFlag < 11) urgentDash = true;
          }
        } else {
          // Escort friendly flag carrier home!
          const ally = this.tanks.find(t => t.id === enemyFl.carrierId && t.alive);
          if (ally) {
            goalX = ally.x;
            goalZ = ally.z;
          }
        }
      }

      // Only grab pickups that are CLOSE & convenient — never abandon a CTF base raid!
      if (!bot.carryingFlag) {
        const maxPkDist = this.mode === 'ctf'
          ? (bot.hp < bot.maxHp * 0.45 ? 11.0 : 5.8)
          : (bot.weapon === 'pistol' ? 14.0 : 8.5);
        let bestPk = null, bestPkD = maxPkDist;
        for (const pk of this.pickups) {
          const d = Math.hypot(pk.x - bot.x, pk.z - bot.z);
          const wants = (pk.type === 'medkit' && bot.hp < bot.maxHp * 0.72)
            || (pk.kind === 'weapon' && bot.weapon === 'pistol')
            || (pk.kind === 'gadget' && d < 6.0)
            || (pk.kind === 'buff' && d < 5.5);
          if (wants && d < bestPkD) { bestPkD = d; bestPk = pk; }
        }
        if (bestPk) {
          goalX = bestPk.x;
          goalZ = bestPk.z;
        }
      }

      // Trigger single-use Freeze Burst smartly when enemy is close or chasing carrier!
      if ((bot.freezes || 0) > 0 && bot.freezeCd <= 0 && closeEnemies >= 1 && realD < 8.5) {
        if (bot.carryingFlag || closeEnemies >= 2 || (target && target.carryingFlag) || Math.random() < cfg.mineP * 1.4) {
          wantFreeze = true;
        }
      }

      // 3. Compute Desired Direction + Persistent Smooth Obstacle Bypass (Zero Wall Vibration!)
      let rawDx = 0, rawDz = 0;
      if (goalX !== null && goalZ !== null) {
        const gx = goalX - bot.x, gz = goalZ - bot.z;
        const gd = Math.max(0.01, Math.hypot(gx, gz));
        rawDx = gx / gd;
        rawDz = gz / gd;
      } else if (target) {
        const tx = (target.x - bot.x) / Math.max(0.01, realD);
        const tz = (target.z - bot.z) / Math.max(0.01, realD);
        const idealDist = bot.weapon === 'sniper' ? 15.0 : bot.weapon === 'shotgun' ? 5.5 : 10.0;
        if (realD < idealDist - 2.5) {
          rawDx = -tx * 0.45 - tz * 0.85 * bot.aiStrafe;
          rawDz = -tz * 0.45 + tx * 0.85 * bot.aiStrafe;
        } else if (realD > idealDist + 2.8) {
          rawDx = tx * 0.88 - tz * 0.28 * bot.aiStrafe;
          rawDz = tz * 0.88 + tx * 0.28 * bot.aiStrafe;
        } else {
          rawDx = -tz * bot.aiStrafe;
          rawDz =  tx * bot.aiStrafe;
        }
      }

      // Look ahead along desired path: if an obstacle blocks us, pick a clean left/right detour and HOLD it!
      const rawLen = Math.hypot(rawDx, rawDz);
      if (rawLen > 0.1) {
        const ux = rawDx / rawLen, uz = rawDz / rawLen;
        const aheadBlocked = this._solidAt(bot.x + ux * 2.5, bot.z + uz * 2.5, TANK_COLLISION_R + 0.35);
        if (aheadBlocked) {
          if (bot.aiBypassTimer <= 0) {
            // Test left vs right perpendicular clear space once and commit for 0.85s!
            const lx = -uz, lz = ux;
            const leftFree = !this._solidAt(bot.x + lx * 3.0, bot.z + lz * 3.0, TANK_COLLISION_R + 0.25);
            const rightFree = !this._solidAt(bot.x - lx * 3.0, bot.z - lz * 3.0, TANK_COLLISION_R + 0.25);
            bot.aiBypassDir = leftFree && !rightFree ? 1 : (!leftFree && rightFree ? -1 : (bot.z > 0 ? -1 : 1));
            bot.aiBypassTimer = 0.85;
          }
        }
        if (bot.aiBypassTimer > 0) {
          const sx = -uz * bot.aiBypassDir, sz = ux * bot.aiBypassDir;
          rawDx = ux * 0.32 + sx * 0.95;
          rawDz = uz * 0.32 + sz * 0.95;
        }
      }

      // Gentle avoidance of enemy landmines & central pond
      for (const mn of this.mines) {
        if (mn.ownerId === bot.id || (this.mode === 'ctf' && mn.team === bot.team)) continue;
        const rx = bot.x - mn.x, rz = bot.z - mn.z;
        const d = Math.hypot(rx, rz);
        if (d < 3.2 && d > 0.1) {
          rawDx += (rx / d) * 1.8;
          rawDz += (rz / d) * 1.8;
        }
      }

      const pondR = ARENAS[this.arena]?.pond || 0;
      const pDist = Math.hypot(bot.x, bot.z);
      if (pondR > 0 && pDist < pondR + 1.0 && !bot.carryingFlag) {
        rawDx += (bot.x / Math.max(0.1, pDist)) * 0.9;
        rawDz += (bot.z / Math.max(0.1, pDist)) * 0.9;
      }

      // Gentle wall-margin nudge
      if (bot.x < -(this.halfX - 2.2)) rawDx += 1.2;
      if (bot.x >  (this.halfX - 2.2)) rawDx -= 1.2;
      if (bot.z < -(this.halfZ - 2.2)) rawDz += 1.2;
      if (bot.z >  (this.halfZ - 2.2)) rawDz -= 1.2;

      // Normalize & Low-pass Smooth Steering so tank motion is 100% fluid and glitch-free!
      const nl = Math.hypot(rawDx, rawDz);
      const tx = nl > 0.05 ? rawDx / nl : 0;
      const tz = nl > 0.05 ? rawDz / nl : 0;
      const sLerp = Math.min(1, dt * 6.5);
      bot.smoothDx = (bot.smoothDx || 0) + (tx - (bot.smoothDx || 0)) * sLerp;
      bot.smoothDz = (bot.smoothDz || 0) + (tz - (bot.smoothDz || 0)) * sLerp;

      if (!wantMine && this.mode === 'ffa' && (bot.mines || 0) > 0 && realD < 7.5 && Math.random() < cfg.mineP) {
        wantMine = true;
      }

      return {
        dx: bot.smoothDx,
        dz: bot.smoothDz,
        rocket: wantFire,
        dash: urgentDash && bot.aiBypassTimer <= 0,
        mine: wantMine,
        freeze: wantFreeze
      };
    }

    _spawnBurst(x, y, z, color, count, speed, skipRecord = false) {
      if (!skipRecord && count >= 4) {
        this._record(['b', +x.toFixed(1), +y.toFixed(1), +z.toFixed(1), color, count, +speed.toFixed(1)]);
      }
      for (let i = 0; i < count; i++) {
        if (this.particles.length > 130) break;
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.75);
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.18, 0.18),
          new THREE.MeshBasicMaterial({ color })
        );
        mesh.position.set(x, y, z);
        this.scene.add(mesh);
        this.particles.push({
          mesh,
          vx: Math.cos(ang) * spd,
          vy: 2 + Math.random() * 4.0,
          vz: Math.sin(ang) * spd,
          life: 0.34 + Math.random() * 0.24
        });
      }
    }

    _spawnRingWave(x, z, color, maxRadius, duration, skipRecord = false) {
      if (!skipRecord) {
        this._record(['r', +x.toFixed(1), +z.toFixed(1), color, +maxRadius.toFixed(1), +duration.toFixed(2)]);
      }
      const mat = new THREE.MeshBasicMaterial({
        color, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false
      });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 28), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.12, z);
      mesh.scale.setScalar(0.2);
      this.scene.add(mesh);
      this.fxList.push({ mesh, mat, type: 'ring', age: 0, dur: duration, maxScale: maxRadius });
      if (maxRadius >= 2.6) this._blast(x, z, Math.min(3, maxRadius));
    }

    _spawnLaserBeam(x1, z1, x2, z2, color, skipRecord = false) {
      if (!skipRecord) {
        this._record(['l', +x1.toFixed(1), +z1.toFixed(1), +x2.toFixed(1), +z2.toFixed(1), color]);
      }
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.max(0.2, Math.hypot(dx, dz));
      const grp = new THREE.Group();
      grp.position.set((x1 + x2) / 2, 0.88, (z1 + z2) / 2);
      grp.rotation.y = Math.atan2(dx, dz);

      const outerMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 });
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, len, 8), outerMat);
      outer.rotation.x = Math.PI / 2;

      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98 });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 6), coreMat);
      core.rotation.x = Math.PI / 2;

      grp.add(outer, core);
      this.scene.add(grp);
      this.fxList.push({ mesh: grp, mat: outerMat, coreMat, type: 'beam', age: 0, dur: 0.34 });
    }

    _updateVisuals(dt) {
      if (this.waterTexture) {
        this.waterTexture.offset.x = (this.clockElapsed * 0.06) % 1;
        this.waterTexture.offset.y = (this.clockElapsed * 0.04) % 1;
      }

      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.position.x += dt * (0.45 + (i % 3) * 0.18);
        if (c.position.x > 80) c.position.x = -80;
      }

      for (const pk of this.pickups) {
        const grp = this.pickupMeshes.get(pk.id);
        if (!grp) continue;
        const core = grp.getObjectByName('core');
        if (core) {
          core.rotation.y += dt * 1.9;
          core.position.y = 1.05 + Math.sin(this.clockElapsed * 3.2 + pk.x) * 0.18;
        }
      }

      // Pulse armed landmines (3x faster warning pulse during final 5 seconds!)
      for (const mn of this.mines) {
        const grp = this.mineMeshes.get(mn.id);
        if (!grp) continue;
        const led = grp.getObjectByName('led');
        const ring = grp.getObjectByName('ring');
        const urgent = typeof mn.ttl === 'number' && mn.ttl <= 5.0;
        const speed = urgent ? 25.0 : 9.0;
        const pulse = 0.5 + 0.5 * Math.sin(this.clockElapsed * speed + mn.x);
        if (led) led.scale.setScalar((urgent ? 1.0 : 0.85) + pulse * (urgent ? 0.5 : 0.3));
        if (ring) ring.material.opacity = (urgent ? 0.4 : 0.25) + pulse * 0.55;
      }

      // Animate pulsing CTF stone base rings
      if (this.mode === 'ctf' && this.flags) {
        for (const br of this.ctfBaseRings || []) {
          const fl = this.flags[br.team];
          const stolen = fl && fl.status !== 'home';
          const spd = stolen ? 9.5 : 3.2;
          const p = 0.5 + 0.5 * Math.sin(this.clockElapsed * spd + (br.team === 'A' ? 0 : 1.5));
          br.pulseMat.opacity = stolen ? (0.45 + p * 0.55) : (0.55 + p * 0.35);
          br.pulseRing.scale.setScalar(1.0 + p * (stolen ? 0.08 : 0.03));
          br.outerGlowMat.opacity = stolen ? (0.14 + p * 0.28) : (0.12 + p * 0.12);
        }

        for (const teamKey of ['A', 'B']) {
          const fl = this.flags[teamKey];
          const fm = this.flagMeshes[teamKey];
          if (!fl || !fm) continue;

          if (fl.status === 'carried') {
            const carrier = this.tanks.find(t => t.id === fl.carrierId);
            if (carrier) {
              fm.grp.position.set(
                carrier.x - Math.sin(carrier.hullRot) * 0.55,
                0.75,
                carrier.z - Math.cos(carrier.hullRot) * 0.55
              );
            }
            fm.beacon.visible = true;
          } else {
            fm.grp.position.set(fl.x, fl.status === 'dropped' ? 0.15 + Math.sin(this.clockElapsed * 5) * 0.12 : 0, fl.z);
            fm.beacon.visible = fl.status === 'dropped';
          }
          fm.cloth.rotation.y = Math.sin(this.clockElapsed * 6.5 + (teamKey === 'A' ? 0 : 1.5)) * 0.28;
        }

        if (this.objArrow) {
          const me = this.tanks.find(t => t.id === this.myId);
          if (me && me.alive && me.team) {
            const ownFl = this.flags[me.team];
            const enemyFl = this.flags[me.team === 'A' ? 'B' : 'A'];
            let gx, gz, arrowCol;
            if (me.carryingFlag) {
              gx = ownFl.homeX; gz = ownFl.homeZ; arrowCol = 0x22c55e;
            } else if (ownFl.status === 'dropped') {
              gx = ownFl.x; gz = ownFl.z; arrowCol = 0xfef08a;
            } else {
              gx = enemyFl.x; gz = enemyFl.z; arrowCol = me.team === 'A' ? 0xef4444 : 0x3b82f6;
            }
            this.objArrow.grp.visible = true;
            this.objArrow.grp.position.set(me.x, 0, me.z);
            this.objArrow.grp.rotation.y = Math.atan2(gx - me.x, gz - me.z);
            this.objArrow.mat.color.setHex(arrowCol);
          } else {
            this.objArrow.grp.visible = false;
          }
        }
      }

      // Update Nearest-Enemy Crimson Radar Pip & Manual 3D Aim Range Line around Local Player
      const meTank = this.tanks.find(t => t.id === this.myId);
      if (this.enemyPip) {
        if (meTank && meTank.alive) {
          let near = null, nearD = Infinity;
          for (const other of this.tanks) {
            if (!other.alive || !this._isEnemy(meTank, other)) continue;
            const d = Math.hypot(other.x - meTank.x, other.z - meTank.z);
            if (d < nearD) { nearD = d; near = other; }
          }
          if (near && nearD > 2.0) {
            this.enemyPip.grp.visible = true;
            this.enemyPip.grp.position.set(meTank.x, 0, meTank.z);
            this.enemyPip.grp.rotation.y = Math.atan2(near.x - meTank.x, near.z - meTank.z);
            this.enemyPip.mat.opacity = nearD < 14 ? 0.95 : 0.62;
          } else {
            this.enemyPip.grp.visible = false;
          }
        } else {
          this.enemyPip.grp.visible = false;
        }
      }

      if (this.aimLineMesh) {
        if (meTank && meTank.alive && this.input.aiming) {
          const wDef = WEAPONS[meTank.weapon] || WEAPONS.pistol;
          const aimLen = Math.min(11.5, (wDef.range || 16) * 0.55);
          this.aimLineMesh.visible = true;
          this.aimLineMesh.position.set(
            meTank.x + Math.sin(meTank.turretRot) * 1.4,
            0.24,
            meTank.z + Math.cos(meTank.turretRot) * 1.4
          );
          this.aimLineMesh.rotation.set(-Math.PI / 2, 0, meTank.turretRot);
          this.aimLineMesh.scale.set(1, aimLen, 1);
        } else {
          this.aimLineMesh.visible = false;
        }
      }

      // Fade pooled 3D tread marks smoothly
      for (const td of this.treadPool || []) {
        if (!td.mesh.visible) continue;
        td.age += dt;
        if (td.age >= td.maxAge) {
          td.mesh.visible = false;
          td.mat.opacity = 0;
        } else {
          td.mat.opacity = 0.42 * (1 - td.age / td.maxAge);
        }
      }

      // Smooth guest dead-reckoning + exponential interpolation (eliminates jitter & rubber-banding!)
      const gLerp = 1 - Math.exp(-13 * dt);
      const rLerp = 1 - Math.exp(-16 * dt);
      for (const t of this.tanks) {
        if (!this.isHost && t.alive && typeof t.tx === 'number') {
          t.snapAge = (t.snapAge || 0) + dt;
          if (t.snapAge < 0.22 && (t.vx || t.vz)) {
            t.tx += t.vx * dt;
            t.tz += t.vz * dt;
          }
          t.x += (t.tx - t.x) * gLerp;
          t.z += (t.tz - t.z) * gLerp;
          t.hullRot = lerpAngle(t.hullRot, t.tHullRot ?? t.hullRot, rLerp);
          t.turretRot = lerpAngle(t.turretRot, t.tTurretRot ?? t.turretRot, rLerp);
          t.muzzleFlashTimer = Math.max(0, (t.muzzleFlashTimer || 0) - dt);
        }

        const tm = this.tankMeshes.get(t.id);
        if (!tm) continue;
        tm.rootGroup.visible = t.alive;
        if (!t.alive) continue;

        tm.rootGroup.position.set(t.x, t.inWater ? -0.1 : 0, t.z);
        tm.hullGroup.rotation.y = t.hullRot;
        tm.turretGroup.rotation.y = t.turretRot;
        tm.barrelMount.position.z = -t.recoil;
        if (tm.hdBarrel) {
          tm.hdBarrel.position.z = (tm.hdBarrelBaseZ ?? 0.72) - t.recoil * 0.45;
        }

        // 3D Muzzle Flash cone visibility & jitter
        if (tm.muzzleFlash) {
          const showMf = (t.muzzleFlashTimer || 0) > 0;
          tm.muzzleFlash.visible = showMf;
          if (showMf) {
            const sc = 0.8 + Math.random() * 0.45;
            tm.muzzleFlash.scale.set(sc, sc, sc);
            tm.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
          }
        }

        const moved = Math.hypot(t.x - (t.lx ?? t.x), t.z - (t.lz ?? t.z));
        t.lx = t.x; t.lz = t.z;
        t.roll = ((t.roll || 0) + moved) % 1.62;
        for (const l of tm.links) {
          l.position.z = -0.72 + ((l.userData.z + 1.62 - t.roll) % 1.62);
        }

        // Stamp fading 3D tread marks behind moving tanks on dry ground
        if (!t.inWater && moved > 0.01) {
          t.treadDist = (t.treadDist || 0) + moved;
          if (t.treadDist >= 0.72) {
            t.treadDist = 0;
            this._stampTread(t.x - Math.sin(t.hullRot) * 0.55, t.z - Math.cos(t.hullRot) * 0.55, t.hullRot);
          }
        }

        if (t.id === this.myId) {
          window.soundFX?.engine?.(this.phase === 'playing' ? Math.min(1, moved / Math.max(dt, 0.001) / 6.5) : -1);
        }
        if (t.hp < t.maxHp * 0.35 && Math.random() < 0.12) {
          this._spawnBurst(t.x, 1.2, t.z, 0x4b5563, 2, 1.2, true);
        }

        const activeW = t.weapon || 'pistol';
        for (const [wKey, bObj] of Object.entries(tm.barrels)) {
          bObj.visible = tm.hdLoaded ? (wKey === activeW && activeW !== 'pistol') : (wKey === activeW);
        }
        if (tm.hdBarrel) {
          tm.hdBarrel.visible = (activeW === 'pistol');
        }

        if (t.hitFlash > 0) {
          tm.bodyMat.emissive.setHex(t.color);
          tm.bodyMat.emissiveIntensity = 1.4;
        } else if (t.freezeTimer > 0) {
          tm.bodyMat.emissive.setHex(0x38bdf8);
          tm.bodyMat.emissiveIntensity = 0.58;
          if (Math.random() < 0.25) {
            this._spawnBurst(
              t.x + (Math.random() - 0.5) * 1.1,
              0.7 + Math.random() * 0.7,
              t.z + (Math.random() - 0.5) * 1.1,
              0x7dd3fc, 1, 1.4, true
            );
          }
        } else if (t.invulnTimer > 0) {
          tm.bodyMat.emissive.setHex(t.color);
          tm.bodyMat.emissiveIntensity = 0.12 + Math.abs(Math.sin(this.clockElapsed * 12)) * 0.55;
        } else {
          tm.bodyMat.emissive.setHex(t.color);
          tm.bodyMat.emissiveIntensity = 0.05;
        }

        const showBubble = t.invulnTimer > 0 || t.shieldTimer > 0;
        tm.shieldBubble.visible = showBubble;
        if (showBubble) {
          tm.shieldBubble.rotation.y += dt * (t.invulnTimer > 0 ? 3.2 : 1.8);
          tm.shieldMat.color.setHex(t.invulnTimer > 0 ? 0xffffff : 0x3b82f6);
          tm.shieldMat.opacity = t.invulnTimer > 0
            ? (0.28 + Math.abs(Math.sin(this.clockElapsed * 10)) * 0.22)
            : 0.28;
        }

        if (tm.iceCage) {
          tm.iceCage.visible = t.freezeTimer > 0;
          if (t.freezeTimer > 0) {
            tm.iceCage.rotation.y += dt * 0.9;
          }
        }
      }

      // Advance projectiles, orient along flight velocity, flicker rocket flame + smoke trail!
      for (const pr of this.projectiles) {
        if (!this.isHost && (pr.vx || pr.vz)) {
          pr.x += pr.vx * dt;
          pr.z += pr.vz * dt;
        }
        const mesh = this.projMeshes.get(pr.id);
        if (mesh) {
          mesh.position.set(pr.x, 0.88, pr.z);
          if (pr.vx || pr.vz) mesh.rotation.y = Math.atan2(pr.vx, pr.vz);
          if (pr.kind === 'rocket') {
            const fl = mesh.getObjectByName('flame');
            if (fl) fl.scale.setScalar(0.45 + Math.random() * 0.3);
            if (Math.random() < 0.45) {
              this._spawnBurst(pr.x, 0.88, pr.z, 0xd1d5db, 1, 1.1, true);
            }
          } else if (pr.kind === 'cryo') {
            const cr = mesh.getObjectByName('crystal');
            if (cr) cr.rotation.z += dt * 9;
          }
        }
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.vy -= 12 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * dt);
        pt.mesh.position.z += pt.vz * dt;
        pt.mesh.scale.setScalar(Math.max(0.01, pt.life * 2.2));
        if (pt.life <= 0) {
          this.scene.remove(pt.mesh);
          this.particles.splice(i, 1);
        }
      }

      for (let i = this.fxList.length - 1; i >= 0; i--) {
        const fx = this.fxList[i];
        fx.age += dt;
        const t = Math.min(1, fx.age / fx.dur);
        if (fx.type === 'ring') {
          fx.mesh.scale.setScalar(0.2 + t * fx.maxScale);
          fx.mat.opacity = (1 - t) * 0.8;
        } else if (fx.type === 'beam') {
          fx.mesh.scale.set(1 - t * 0.78, 1 - t * 0.78, 1);
          fx.mat.opacity = (1 - t) * 0.72;
          if (fx.coreMat) fx.coreMat.opacity = 1 - t;
        }
        if (fx.type === 'blast') {
          fx.flash.material.opacity = Math.max(0, 1 - fx.age * 6);
          fx.smoke.material.opacity = Math.max(0, 0.7 * (1 - t));
          fx.smoke.scale.setScalar(fx.size * (1 + fx.age * 1.6));
          fx.smoke.position.y = 1 + fx.age * 1.2;
        }
        if (fx.age >= fx.dur) {
          if (fx.type === 'blast') { this.scene.remove(fx.flash); fx.flash.material.dispose(); fx.smoke.material.dispose(); }
          this.scene.remove(fx.mesh);
          this.fxList.splice(i, 1);
        }
      }

      this.shakeMag = Math.max(0, this.shakeMag - dt * 3.0);
      const sx = (Math.random() - 0.5) * this.shakeMag;
      const sy = (Math.random() - 0.5) * this.shakeMag;
      this._updateCameraPosition(sx, sy, dt);
    }

    _updateLabels() {
      this._selfHud(this.tanks.find(t => t.id === this.myId));
      if (!this.hudLayer || !this.camera) return;
      const w = this.container.clientWidth || 640;
      const h = this.container.clientHeight || 360;
      const vec = new THREE.Vector3();

      for (const t of this.tanks) {
        const el = this.labelEls.get(t.id);
        if (!el) continue;
        if (!t.alive) { el.style.display = 'none'; continue; }
        vec.set(t.x, 1.9, t.z);
        vec.project(this.camera);
        if (vec.z > 1) { el.style.display = 'none'; continue; }
        el.style.display = 'flex';
        const px = (vec.x * 0.5 + 0.5) * w;
        const py = (-vec.y * 0.5 + 0.5) * h;
        el.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -100%)`;

        const fill = el.querySelector('.nft-hp-fill');
        if (fill) fill.style.width = `${Math.max(0, (t.hp / t.maxHp) * 100)}%`;
      }

      const _me = this.tanks.find(x => x.id === this.myId);
      for (const pk of this.pickups) {
        const el = this.pickupLabels.get(pk.id);
        if (!el) continue;
        if (_me && Math.hypot(pk.x - _me.x, pk.z - _me.z) > 20) {
          el.style.display = 'none';
          continue;
        }
        vec.set(pk.x, 2.0, pk.z);
        vec.project(this.camera);
        if (vec.z > 1) { el.style.display = 'none'; continue; }
        el.style.display = 'inline-flex';
        const px = (vec.x * 0.5 + 0.5) * w;
        const py = (-vec.y * 0.5 + 0.5) * h;
        el.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -100%)`;
      }
    }

    _feed(text) {
      if (!this.hudLayer) return;
      const el = document.createElement('div');
      el.textContent = text;
      el.className = 'nk';
      el.style.cssText = `position:absolute;right:18px;top:${56 + 26 * this.hudLayer.querySelectorAll('.nk').length}px;padding:2px 10px;border-radius:999px;background:rgba(10,24,20,0.84);border:1px solid rgba(255,255,255,0.28);color:#fff;font-size:11px;font-weight:800`;
      this.hudLayer.appendChild(el);
      setTimeout(() => el.remove(), 3200);
    }

    // Minimal Low-HP Screen Vignette ONLY (Redundant bottom HP bar removed for clean viewport!)
    _selfHud(me) {
      if (!this.hudLayer || !me) return;
      let el = this.hudLayer.querySelector('.neon-self');
      if (!el) {
        el = document.createElement('div');
        el.className = 'neon-self';
        el.innerHTML = '<i class="ns-vig"></i>';
        this.hudLayer.appendChild(el);
      }
      const p = Math.max(0, me.hp / me.maxHp);
      el.querySelector('.ns-vig').style.opacity = me.alive && p < 0.35 ? 1 : 0;
    }

    _emitHud() {
      const me = this.tanks.find(t => t.id === this.myId) || this.tanks[0];
      const wDef = me ? (WEAPONS[me.weapon] || WEAPONS.pistol) : WEAPONS.pistol;
      const secs = Math.ceil(this.timeLeft);
      const mm = String(Math.floor(secs / 60)).padStart(2, '0');
      const ss = String(secs % 60).padStart(2, '0');

      this.onHudUpdate({
        mode: this.mode,
        arenaName: ARENAS[this.arena]?.name || '',
        timeText: `${mm}:${ss}`,
        timeLeft: secs,
        myAlive: me ? me.alive : true,
        myRespawn: me && !me.alive ? Math.ceil(me.respawnTimer) : 0,
        myInvuln: me ? Math.ceil(me.invulnTimer) : 0,
        myInWater: me ? Boolean(me.inWater) : false,
        myMines: me ? (me.mines || 0) : 0,
        myFreezes: me ? (me.freezes || 0) : 0,
        myRepairs: me ? (me.repairs || 0) : 0,
        myCooldowns: me ? {
          dash: +(me.dashCd || 0).toFixed(2),
          mine: +(me.mineCd || 0).toFixed(2),
          freeze: +(me.freezeCd || 0).toFixed(2),
          repair: +(me.repairCd || 0).toFixed(2)
        } : { dash: 0, mine: 0, freeze: 0, repair: 0 },
        myTeam: me ? (me.team || null) : null,
        camYaw: +(this.camYaw || 0).toFixed(3),
        minimap: {
          arena: this.arena,
          halfX: this.halfX,
          halfZ: this.halfZ,
          pond: ARENAS[this.arena]?.pond || 0,
          obs: this.obstacles,
          flags: this.mode === 'ctf' && this.flags ? {
            A: { x: this.flags.A.x, z: this.flags.A.z, homeX: this.flags.A.homeX, homeZ: this.flags.A.homeZ, status: this.flags.A.status },
            B: { x: this.flags.B.x, z: this.flags.B.z, homeX: this.flags.B.homeX, homeZ: this.flags.B.homeZ, status: this.flags.B.status }
          } : null
        },
        myWeapon: {
          id: wDef.id,
          svg: wDef.svg,
          name: wDef.name,
          color: wDef.css,
          ammo: me && Number.isFinite(me.ammo) ? me.ammo : '∞'
        },
        myBuffs: me ? {
          carryingFlag: Boolean(me.carryingFlag),
          frozen: Math.ceil(me.freezeTimer || 0),
          invuln: Math.ceil(me.invulnTimer),
          shield: Math.ceil(me.shieldTimer),
          turbo: Math.ceil(me.turboTimer),
          water: me.inWater
        } : { carryingFlag: false, frozen: 0, invuln: 0, shield: 0, turbo: 0, water: false },
        ctf: this.mode === 'ctf' && this.flags ? {
          winScore: CTF_WIN_SCORE,
          scores: { ...this.teamScores },
          flags: {
            A: { status: this.flags.A.status },
            B: { status: this.flags.B.status }
          }
        } : null,
        fighters: this.tanks.map(t => ({
          id: t.id, name: t.name, color: t.cssColor, team: t.team || null,
          x: +t.x.toFixed(1), z: +t.z.toFixed(1),
          alive: t.alive, kills: t.kills, deaths: t.deaths,
          hp: Math.round(t.hp), maxHp: t.maxHp, isMe: t.id === this.myId
        }))
      });
    }

    exportSnapshot() {
      const fx = (this.events || []).splice(0);
      return {
        fx,
        mode: this.mode,
        arena: this.arena,
        shots: this.projectiles.map(p => ({
          id: p.id,
          kind: p.kind || 'pistol',
          x: +p.x.toFixed(2), z: +p.z.toFixed(2),
          vx: +p.vx.toFixed(1), vz: +p.vz.toFixed(1),
          color: p.color, radius: p.radius
        })),
        mines: this.mines.map(m => ({
          id: m.id, x: +m.x.toFixed(2), z: +m.z.toFixed(2), color: m.color, ttl: +(m.ttl || 0).toFixed(1)
        })),
        ctf: this.mode === 'ctf' && this.flags ? {
          scores: { ...this.teamScores },
          flags: {
            A: { x: +this.flags.A.x.toFixed(2), z: +this.flags.A.z.toFixed(2), status: this.flags.A.status, carrierId: this.flags.A.carrierId },
            B: { x: +this.flags.B.x.toFixed(2), z: +this.flags.B.z.toFixed(2), status: this.flags.B.status, carrierId: this.flags.B.carrierId }
          }
        } : null,
        timeLeft: +this.timeLeft.toFixed(1),
        phase: this.phase,
        fighters: this.tanks.map(t => ({
          id: t.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2),
          vx: +(t.vx || 0).toFixed(2), vz: +(t.vz || 0).toFixed(2),
          hullRot: +t.hullRot.toFixed(2), turretRot: +t.turretRot.toFixed(2),
          rc: +t.recoil.toFixed(2), dc: +t.dashCd.toFixed(1),
          repCd: +(t.repairCd || 0).toFixed(1),
          mf: t.muzzleFlashTimer > 0 ? 1 : 0,
          hp: Math.round(t.hp), maxHp: t.maxHp, alive: t.alive, inWater: t.inWater,
          respawnTimer: +t.respawnTimer.toFixed(1),
          invulnTimer: +t.invulnTimer.toFixed(1),
          freezeTimer: +(t.freezeTimer || 0).toFixed(1),
          mines: t.mines || 0,
          freezes: t.freezes || 0,
          repairs: t.repairs || 0,
          carryingFlag: t.carryingFlag || null,
          kills: t.kills, deaths: t.deaths,
          weapon: t.weapon, ammo: Number.isFinite(t.ammo) ? t.ammo : -1,
          shieldTimer: +t.shieldTimer.toFixed(1), turboTimer: +t.turboTimer.toFixed(1)
        })),
        pickups: this.pickups.map(p => ({ id: p.id, type: p.type, x: p.x, z: p.z }))
      };
    }

    applySnapshot(snap) {
      if (this.isHost || !snap) return;
      if (typeof snap.timeLeft === 'number') this.timeLeft = snap.timeLeft;
      if (snap.arena !== undefined && snap.arena !== this.arena) this._setArena(snap.arena);

      // Sync active sculpted projectiles with velocity for 60fps guest flight
      const incomingShots = snap.shots || [];
      const ids = new Set(incomingShots.map(p => p.id));
      for (const [id, m] of this.projMeshes) {
        if (!ids.has(id)) {
          this.scene.remove(m);
          this.projMeshes.delete(id);
        }
      }
      const prevProjMap = new Map(this.projectiles.map(p => [p.id, p]));
      this.projectiles = incomingShots.map(p => {
        const prev = prevProjMap.get(p.id);
        if (prev && Math.hypot(p.x - prev.x, p.z - prev.z) < 2.2) {
          return { ...p, x: prev.x + (p.x - prev.x) * 0.45, z: prev.z + (p.z - prev.z) * 0.45 };
        }
        return { ...p };
      });
      for (const p of this.projectiles) {
        if (!this.projMeshes.has(p.id)) this._addShotMesh(p);
      }

      // Sync active landmines
      if (Array.isArray(snap.mines)) {
        const mIds = new Set(snap.mines.map(m => m.id));
        for (const [id] of this.mineMeshes) {
          if (!mIds.has(id)) this._removeMineMesh(id);
        }
        this.mines = snap.mines.map(m => ({ ...m }));
        for (const m of this.mines) {
          if (!this.mineMeshes.has(m.id)) this._addMineMesh(m);
        }
      }

      // Sync CTF scores & flags
      if (snap.ctf && this.flags) {
        if (snap.ctf.scores) this.teamScores = { ...snap.ctf.scores };
        if (snap.ctf.flags) {
          for (const k of ['A', 'B']) {
            if (snap.ctf.flags[k] && this.flags[k]) {
              Object.assign(this.flags[k], snap.ctf.flags[k]);
            }
          }
        }
      }

      // Replay synced spatial SFX, explosions, laser beams & kill feed
      for (const ev of snap.fx || []) {
        if (!Array.isArray(ev) || ev.length < 2) continue;
        const [k, ...a] = ev;
        if (k === 's') this._play(...a);
        else if (k === 'b') this._spawnBurst(a[0], a[1], a[2], a[3], a[4], a[5], true);
        else if (k === 'r') this._spawnRingWave(a[0], a[1], a[2], a[3], a[4], true);
        else if (k === 'l') this._spawnLaserBeam(a[0], a[1], a[2], a[3], a[4], true);
        else if (k === 'k') this._feed(a[0]);
      }

      for (const sf of snap.fighters || []) {
        const t = this.tanks.find(x => x.id === sf.id);
        if (!t) continue;
        const jump = Math.hypot(sf.x - t.x, sf.z - t.z);
        if (!t.alive || jump > 4.5) {
          t.x = sf.x; t.z = sf.z;
          t.hullRot = sf.hullRot || 0;
          t.turretRot = sf.turretRot || 0;
        }
        t.tx = sf.x; t.tz = sf.z;
        t.vx = sf.vx || 0; t.vz = sf.vz || 0;
        t.snapAge = 0;
        t.tHullRot = sf.hullRot || 0;
        t.tTurretRot = sf.turretRot || 0;
        t.recoil = sf.rc || 0;
        t.dashCd = sf.dc || 0;
        t.repairCd = sf.repCd || 0;
        if (sf.mf) t.muzzleFlashTimer = 0.08;
        t.hp = sf.hp; t.maxHp = sf.maxHp; t.alive = sf.alive;
        t.inWater = Boolean(sf.inWater);
        t.respawnTimer = sf.respawnTimer || 0;
        t.invulnTimer = sf.invulnTimer || 0;
        t.freezeTimer = sf.freezeTimer || 0;
        t.mines = sf.mines || 0;
        t.freezes = sf.freezes || 0;
        t.repairs = sf.repairs || 0;
        t.carryingFlag = sf.carryingFlag || null;
        t.kills = sf.kills || 0; t.deaths = sf.deaths || 0;
        t.weapon = sf.weapon || 'pistol';
        t.ammo = sf.ammo >= 0 ? sf.ammo : Infinity;
        t.shieldTimer = sf.shieldTimer || 0;
        t.turboTimer = sf.turboTimer || 0;
      }

      if (Array.isArray(snap.pickups)) {
        const incomingIds = new Set(snap.pickups.map(p => p.id));
        for (let i = this.pickups.length - 1; i >= 0; i--) {
          if (!incomingIds.has(this.pickups[i].id)) {
            this._removePickupVisual(this.pickups[i].id);
            this.pickups.splice(i, 1);
          }
        }
        for (const sp of snap.pickups) {
          if (!this.pickups.some(p => p.id === sp.id)) {
            const def = PICKUP_DEFS.find(d => d.type === sp.type) || PICKUP_DEFS[0];
            const pk = { id: sp.id, ...def, x: sp.x, z: sp.z };
            this.pickups.push(pk);
            this._createPickupVisual(pk);
          }
        }
      }
      const nowMs = performance.now();
      if (!this._lastGuestHudAt || nowMs - this._lastGuestHudAt >= 120) {
        this._lastGuestHudAt = nowMs;
        this._emitHud();
      }
    }

    resize() {
      if (!this.container || !this.renderer || !this.camera) return;
      const w = Math.max(240, this.container.clientWidth || 640);
      const h = Math.max(200, this.container.clientHeight || 360);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this._updateCameraPosition(0, 0, 1);
    }

    destroy() {
      window.soundFX?.engine?.(-1);
      this.running = false;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
      window.removeEventListener('resize', this._onResize);
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      this._keysUp = this._keysDown = this._keysLeft = this._keysRight = false;
      this.paused = false;
      if (this.renderer) {
        try { this.renderer.forceContextLoss?.(); } catch (_) {}
        try { this.renderer.dispose(); } catch (_) {}
        this.renderer = null;
      }
      if (this.container) this.container.innerHTML = '';
      if (this.hudLayer) this.hudLayer.innerHTML = '';
      this.tankMeshes.clear();
      this.projMeshes.clear();
      this.mineMeshes.clear();
      this.pickupMeshes.clear();
      this.pickupLabels.clear();
      this.labelEls.clear();
      this.crateTexCache.clear();
      this.scene = null;
      this.camera = null;
    }
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  window.NeonJam3D = NeonJam3D;
})();
