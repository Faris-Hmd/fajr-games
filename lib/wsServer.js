'use strict';

const crypto = require('crypto');
const { EventEmitter } = require('events');

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

/**
 * Lightweight, zero-dependency RFC 6455 WebSocket server for LAN play.
 * Handles masked client frames, 7/16/64-bit payload lengths, fragmented text frames,
 * ping/pong keepalive, and clean close handshakes.
 */
class WSClient extends EventEmitter {
  constructor(socket, req) {
    super();
    this.socket = socket;
    this.req = req;
    this.readyState = 1; // OPEN
    this._buffer = Buffer.alloc(0);
    this._fragments = [];
    this._fragmentOpcode = null;
    this.isAlive = true;

    socket.setNoDelay(true);

    socket.on('data', (chunk) => {
      this._buffer = Buffer.concat([this._buffer, chunk]);
      this._processBuffer();
    });

    socket.on('close', () => {
      if (this.readyState !== 3) {
        this.readyState = 3;
        this.emit('close');
      }
    });

    socket.on('error', (err) => {
      this.emit('error', err);
      this.terminate();
    });
  }

  _processBuffer() {
    while (this._buffer.length >= 2) {
      const byte1 = this._buffer[0];
      const byte2 = this._buffer[1];

      const fin = (byte1 & 0x80) !== 0;
      const opcode = byte1 & 0x0f;
      const masked = (byte2 & 0x80) !== 0;
      let payloadLen = byte2 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this._buffer.length < 4) return;
        payloadLen = this._buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this._buffer.length < 10) return;
        const high = this._buffer.readUInt32BE(2);
        const low = this._buffer.readUInt32BE(6);
        payloadLen = high * 0x100000000 + low;
        offset = 10;
      }

      // Guard against abusive payloads (> 256 KB)
      if (payloadLen > 262144) {
        this.close(1009, 'Message too large');
        return;
      }

      const maskLen = masked ? 4 : 0;
      if (this._buffer.length < offset + maskLen + payloadLen) return;

      let maskKey = null;
      if (masked) {
        maskKey = this._buffer.subarray(offset, offset + 4);
        offset += 4;
      }

      const payload = Buffer.allocUnsafe(payloadLen);
      this._buffer.copy(payload, 0, offset, offset + payloadLen);
      this._buffer = this._buffer.subarray(offset + payloadLen);

      if (masked && maskKey) {
        for (let i = 0; i < payloadLen; i++) {
          payload[i] ^= maskKey[i & 3];
        }
      }

      this._handleFrame(fin, opcode, payload);
    }
  }

  _handleFrame(fin, opcode, payload) {
    // Control frames
    if (opcode === 0x8) {
      // Close
      this.close(1000);
      return;
    }
    if (opcode === 0x9) {
      // Ping -> respond with Pong
      this._sendFrame(0xA, payload);
      return;
    }
    if (opcode === 0xA) {
      // Pong
      this.isAlive = true;
      return;
    }

    // Data frames (text 0x1, binary 0x2, continuation 0x0)
    if (opcode === 0x1 || opcode === 0x2) {
      if (fin) {
        this.emit('message', opcode === 0x1 ? payload.toString('utf8') : payload);
      } else {
        this._fragmentOpcode = opcode;
        this._fragments = [payload];
      }
    } else if (opcode === 0x0 && this._fragmentOpcode !== null) {
      this._fragments.push(payload);
      if (fin) {
        const combined = Buffer.concat(this._fragments);
        const op = this._fragmentOpcode;
        this._fragments = [];
        this._fragmentOpcode = null;
        this.emit('message', op === 0x1 ? combined.toString('utf8') : combined);
      }
    }
  }

  _sendFrame(opcode, data) {
    if (this.readyState !== 1 || this.socket.destroyed) return;
    const payload = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
    const len = payload.length;
    let header;

    if (len < 126) {
      header = Buffer.allocUnsafe(2);
      header[0] = 0x80 | opcode;
      header[1] = len;
    } else if (len < 65536) {
      header = Buffer.allocUnsafe(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.allocUnsafe(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeUInt32BE(Math.floor(len / 0x100000000), 2);
      header.writeUInt32BE(len >>> 0, 6);
    }

    try {
      this.socket.write(Buffer.concat([header, payload]));
    } catch (_) {
      this.terminate();
    }
  }

  send(text) {
    this._sendFrame(0x1, text);
  }

  sendJSON(obj) {
    this.send(JSON.stringify(obj));
  }

  ping() {
    this._sendFrame(0x9, Buffer.alloc(0));
  }

  close(code = 1000, reason = '') {
    if (this.readyState !== 1) return;
    this.readyState = 2;
    const reasonBuf = Buffer.from(reason, 'utf8');
    const buf = Buffer.allocUnsafe(2 + reasonBuf.length);
    buf.writeUInt16BE(code, 0);
    reasonBuf.copy(buf, 2);
    this._sendFrame(0x8, buf);
    this.readyState = 3;
    try {
      this.socket.end();
    } catch (_) {}
    this.emit('close');
  }

  terminate() {
    if (this.readyState !== 3) {
      this.readyState = 3;
      this.emit('close');
    }
    try {
      this.socket.destroy();
    } catch (_) {}
  }
}

class WSServer extends EventEmitter {
  constructor(httpServer) {
    super();
    this.clients = new Set();

    httpServer.on('upgrade', (req, socket, head) => {
      const upgradeHeader = (req.headers.upgrade || '').toLowerCase();
      const key = req.headers['sec-websocket-key'];
      if (upgradeHeader !== 'websocket' || !key) {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      const accept = crypto
        .createHash('sha1')
        .update(key + WS_GUID)
        .digest('base64');

      const headers = [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n'
      ];
      socket.write(headers.join('\r\n'));

      const client = new WSClient(socket, req);
      this.clients.add(client);
      client.on('close', () => {
        this.clients.delete(client);
      });

      this.emit('connection', client, req);

      if (head && head.length > 0) {
        client._buffer = Buffer.concat([client._buffer, head]);
        client._processBuffer();
      }
    });

    // Heartbeat keepalive every 25s
    this._heartbeat = setInterval(() => {
      for (const client of this.clients) {
        if (!client.isAlive) {
          client.terminate();
          continue;
        }
        client.isAlive = false;
        client.ping();
      }
    }, 25000);
    if (this._heartbeat.unref) this._heartbeat.unref();
  }

  close() {
    clearInterval(this._heartbeat);
    for (const client of this.clients) {
      client.close(1001, 'Server shutting down');
    }
    this.clients.clear();
  }
}

module.exports = { WSServer, WSClient };
