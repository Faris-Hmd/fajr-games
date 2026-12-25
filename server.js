'use strict';

const http = require('http');
const dgram = require('dgram');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { URL } = require('url');

const { WSServer } = require('./lib/wsServer');
const { GameManager } = require('./lib/gameEngine');
const { generateQRSVG } = require('./lib/qr');
const { DICTIONARY_SET } = require('./lib/dictionary');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const DISCOVERY_PORT = 3001;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg'
};

function getLanIPs() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push({ iface: name, address: iface.address, netmask: iface.netmask || '255.255.255.0' });
      }
    }
  }
  // Prefer typical private LAN ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
  ips.sort((a, b) => {
    const score = (ip) => {
      if (ip.startsWith('192.168.')) return 0;
      if (ip.startsWith('10.')) return 1;
      if (ip.startsWith('172.')) return 2;
      return 3;
    };
    return score(a.address) - score(b.address);
  });
  return ips;
}

function computeBroadcastAddr(ip, netmask) {
  const ipParts = ip.split('.').map(Number);
  const maskParts = (netmask || '255.255.255.0').split('.').map(Number);
  if (ipParts.length !== 4 || maskParts.length !== 4) return '255.255.255.255';
  return ipParts.map((b, i) => ((b | (~maskParts[i] & 255)) & 255)).join('.');
}

function createServer(port = PORT, host = HOST) {
  const game = new GameManager();
  const remotePeers = new Map(); // key "ip:port" -> { rooms, updatedAt }

  function getRemoteRooms() {
    const now = Date.now();
    const out = [];
    for (const [key, peer] of remotePeers.entries()) {
      if (now - peer.updatedAt > 6500) {
        remotePeers.delete(key);
        continue;
      }
      for (const r of peer.rooms) {
        out.push(r);
      }
    }
    return out;
  }

  function buildInfoPayload(actualPort) {
    const ips = getLanIPs();
    const primaryIp = ips[0]?.address || 'localhost';
    const lanUrls = ips.map(item => `http://${item.address}:${actualPort}`);
    return {
      port: actualPort,
      primaryUrl: `http://${primaryIp}:${actualPort}`,
      lanUrls,
      dictionarySize: DICTIONARY_SET.size,
      rooms: game.getPublicRooms(),
      remoteRooms: getRemoteRooms()
    };
  }

  const httpServer = http.createServer((req, res) => {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

    // API: LAN network info & open rooms (with CORS so cross-phone Android apps can probe)
    if (pathname === '/api/info') {
      const actualPort = httpServer.address()?.port || port;
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store'
      });
      res.end(JSON.stringify(buildInfoPayload(actualPort)));
      return;
    }

    // API: QR Code SVG for joining a room on LAN
    if (pathname === '/api/qr') {
      const roomCode = (urlObj.searchParams.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      const ips = getLanIPs();
      const actualPort = httpServer.address()?.port || port;
      const targetHost = ips[0]?.address ? `${ips[0].address}:${actualPort}` : (req.headers.host || `localhost:${actualPort}`);
      const joinUrl = roomCode
        ? `http://${targetHost}/?room=${roomCode}`
        : `http://${targetHost}/`;

      try {
        const svg = generateQRSVG(joinUrl, 190);
        res.writeHead(200, {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store'
        });
        res.end(svg);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('QR generation error');
      }
      return;
    }

    // Serve static files from /public
    let filePath = pathname === '/' ? '/index.html' : pathname;
    const safePath = path.normalize(filePath).replace(/^(\.\.[/\\])+/, '');
    const fullPath = path.join(PUBLIC_DIR, safePath);

    if (!fullPath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.readFile(fullPath, (err, data) => {
      if (err) {
        if (err.code === 'ENOENT') {
          // Fallback to index.html for clean URLs
          fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (err2, html) => {
            if (err2) {
              res.writeHead(404);
              res.end('Not found');
              return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(html);
          });
          return;
        }
        res.writeHead(500);
        res.end('Internal Server Error');
        return;
      }

      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache'
      });
      res.end(data);
    });
  });

  // Lightweight UDP LAN beacon (port 3001) so Android APKs & PCs auto-discover each other's rooms
  let udpSocket = null;
  let udpTimer = null;
  function startDiscoveryBeacon() {
    try {
      udpSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      udpSocket.on('error', () => {
        try { udpSocket.close(); } catch (_) {}
        udpSocket = null;
      });
      udpSocket.on('message', (buf, rinfo) => {
        try {
          const data = JSON.parse(buf.toString('utf8'));
          if (!data || data.app !== 'tahaddi' || !Array.isArray(data.rooms)) return;
          const actualPort = httpServer.address()?.port || port;
          const peerIp = data.ip || rinfo.address;
          const peerPort = Number(data.port) || 3000;
          const ownIps = new Set(getLanIPs().map(x => x.address));
          if (ownIps.has(peerIp) && peerPort === actualPort) return;

          const key = `${peerIp}:${peerPort}`;
          if (data.rooms.length === 0) {
            remotePeers.delete(key);
            return;
          }
          remotePeers.set(key, {
            updatedAt: Date.now(),
            rooms: data.rooms.map(r => ({
              ...r,
              hostIp: peerIp,
              hostPort: peerPort,
              hostUrl: `http://${peerIp}:${peerPort}`,
              wsUrl: `ws://${peerIp}:${peerPort}`
            }))
          });
        } catch (_) {}
      });
      udpSocket.bind(DISCOVERY_PORT, () => {
        try { udpSocket.setBroadcast(true); } catch (_) {}
      });

      udpTimer = setInterval(() => {
        if (!udpSocket) return;
        const rooms = game.getPublicRooms();
        if (rooms.length === 0) return;
        const ips = getLanIPs();
        if (ips.length === 0) return;
        const actualPort = httpServer.address()?.port || port;
        const payload = Buffer.from(JSON.stringify({
          app: 'tahaddi',
          v: 2,
          ip: ips[0].address,
          port: actualPort,
          rooms
        }));
        const targets = new Set(['255.255.255.255']);
        for (const item of ips) targets.add(computeBroadcastAddr(item.address, item.netmask));
        for (const t of targets) {
          try { udpSocket.send(payload, 0, payload.length, DISCOVERY_PORT, t); } catch (_) {}
        }
      }, 1500);
      if (udpTimer.unref) udpTimer.unref();
    } catch (_) {}
  }

  httpServer.on('listening', () => {
    if (process.env.DISABLE_LAN_BEACON !== '1') startDiscoveryBeacon();
  });
  httpServer.on('close', () => {
    if (udpTimer) { clearInterval(udpTimer); udpTimer = null; }
    if (udpSocket) { try { udpSocket.close(); } catch (_) {} udpSocket = null; }
  });

  const wss = new WSServer(httpServer);

  wss.on('connection', (ws) => {
    const sendLanInfo = () => {
      const actualPort = httpServer.address()?.port || port;
      ws.sendJSON({
        type: 'lan_info',
        ...buildInfoPayload(actualPort)
      });
    };

    sendLanInfo();

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch (_) {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'list_rooms':
          sendLanInfo();
          break;
        case 'probe_host': {
          const rawHost = String(msg.host || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
          if (!rawHost) { sendLanInfo(); break; }
          const [hostIp, rawPort] = rawHost.split(':');
          const targetPort = Number(rawPort) || 3000;
          const req = http.get({ host: hostIp, port: targetPort, path: '/api/info', timeout: 1200 }, (res) => {
            let body = '';
            res.on('data', chunk => { body += chunk; });
            res.on('end', () => {
              try {
                const info = JSON.parse(body);
                if (Array.isArray(info.rooms) && info.rooms.length > 0) {
                  remotePeers.set(`${hostIp}:${targetPort}`, {
                    updatedAt: Date.now(),
                    rooms: info.rooms.map(r => ({
                      ...r,
                      hostIp,
                      hostPort: targetPort,
                      hostUrl: `http://${hostIp}:${targetPort}`,
                      wsUrl: `ws://${hostIp}:${targetPort}`
                    }))
                  });
                }
              } catch (_) {}
              sendLanInfo();
            });
          });
          req.on('error', () => sendLanInfo());
          req.on('timeout', () => { req.destroy(); sendLanInfo(); });
          break;
        }
        case 'get_qr': {
          const roomCode = String(msg.roomCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
          const ips = getLanIPs();
          const actualPort = httpServer.address()?.port || port;
          const targetHost = ips[0]?.address ? `${ips[0].address}:${actualPort}` : `localhost:${actualPort}`;
          const joinUrl = roomCode ? `http://${targetHost}/?room=${roomCode}` : `http://${targetHost}/`;
          try {
            ws.sendJSON({ type: 'qr_svg', roomCode, joinUrl, svg: generateQRSVG(joinUrl, 144) });
          } catch (_) {}
          break;
        }
        case 'create_room':
          game.createRoom(ws, msg.name, msg.settings || {}, { gameType: msg.gameType });
          break;
        case 'start_solo':
          game.startSoloGame(ws, msg.name, {
            botCount: msg.botCount,
            botDifficulty: msg.botDifficulty,
            gameType: msg.gameType,
            settings: msg.settings || {}
          });
          break;
        case 'join_room':
          game.joinRoom(ws, msg.roomCode, msg.name, msg.token || null);
          break;
        case 'rename_player':
          game.renamePlayer(ws, msg.name);
          break;
        case 'set_player_team':
          game.setPlayerTeam(ws, msg.playerId, msg.team);
          break;
        case 'add_bot':
          game.addBot(ws);
          break;
        case 'remove_player':
          game.removePlayer(ws, msg.playerId);
          break;
        case 'update_settings':
          game.updateSettings(ws, msg.settings || {});
          break;
        case 'start_round':
          game.startRound(ws);
          break;
        case 'return_to_lobby':
          game.returnToLobby(ws);
          break;
        case 'stage_card':
          game.stageCard(ws, msg);
          break;
        case 'unstage_card':
          game.unstageCard(ws);
          break;
        case 'press_buzzer':
          game.pressBuzzer(ws);
          break;
        case 'pass_turn':
          game.passTurn(ws);
          break;
        case 'start_challenge':
          game.startChallenge(ws);
          break;
        case 'judge_challenge':
          game.judgeChallenge(ws, msg.verdict);
          break;
        case 'vote_challenge':
          game.voteChallenge(ws, msg.vote);
          break;
        case 'fruits_pass':
          game.fruitsPass(ws, msg.cardId);
          break;
        case 'fruits_claim':
          game.fruitsClaim(ws);
          break;
        case 'cards_play':
          game.cardsPlay(ws, msg.cardId, msg.chosenSuit || null);
          break;
        case 'cards_draw':
          game.cardsDraw(ws);
          break;
        case 'neon_state':
        case 'neon_input':
        case 'neon_perk':
          game.relayNeonMessage(ws, msg);
          break;
        case 'leave_room':
          game.leaveRoom(ws);
          break;
        default:
          break;
      }
    });

    ws.on('close', () => {
      game.handleDisconnect(ws);
    });
  });

  return { httpServer, wss, game };
}

if (require.main === module) {
  const { httpServer } = createServer(PORT, HOST);
  httpServer.listen(PORT, HOST, () => {
    const ips = getLanIPs();
    console.log('\n================================================');
    console.log('  🎲 تحدي المفردات — LAN Multiplayer Server');
    console.log('================================================');
    console.log(`  Local:  http://localhost:${PORT}`);
    if (ips.length > 0) {
      for (const item of ips) {
        console.log(`  LAN:    http://${item.address}:${PORT}  (${item.iface})`);
      }
    } else {
      console.log('  LAN:    (No external IPv4 interface detected)');
    }
    console.log(`  Arabic Dictionary Loaded: ${DICTIONARY_SET.size} 3-letter words`);
    console.log('================================================\n');
  });
}

module.exports = { createServer, getLanIPs };
