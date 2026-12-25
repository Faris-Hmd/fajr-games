package com.tahaddi.mufradat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Embedded zero-dependency HTTP + RFC 6455 WebSocket server for Android LAN / Hotspot hosting,
 * with automatic UDP LAN discovery and Hotspot gateway room detection.
 */
public class LanHttpWsServer {
    public interface AssetProvider {
        byte[] openPublicFile(String relativePath) throws IOException;
    }

    public interface GatewayProvider {
        String getGatewayIp();
    }

    private static final String WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
    private static final int DISCOVERY_PORT = 3001;
    private static final long PEER_TTL_MS = 7000L;

    private static final Map<String, String> MIME_TYPES = new HashMap<>();
    static {
        MIME_TYPES.put(".html", "text/html; charset=utf-8");
        MIME_TYPES.put(".css", "text/css; charset=utf-8");
        MIME_TYPES.put(".js", "application/javascript; charset=utf-8");
        MIME_TYPES.put(".json", "application/json; charset=utf-8");
        MIME_TYPES.put(".webmanifest", "application/manifest+json; charset=utf-8");
        MIME_TYPES.put(".svg", "image/svg+xml");
        MIME_TYPES.put(".png", "image/png");
        MIME_TYPES.put(".jpg", "image/jpeg");
        MIME_TYPES.put(".ico", "image/x-icon");
        MIME_TYPES.put(".woff2", "font/woff2");
        MIME_TYPES.put(".woff", "font/woff");
        MIME_TYPES.put(".mp3", "audio/mpeg");
        MIME_TYPES.put(".ogg", "audio/ogg");
    }

    private static class RemotePeer {
        final long updatedAt;
        final List<JSONObject> rooms;
        RemotePeer(long updatedAt, List<JSONObject> rooms) {
            this.updatedAt = updatedAt;
            this.rooms = rooms;
        }
    }

    private final int port;
    private final AssetProvider assets;
    private final ArabicDictionary dictionary;
    private final GatewayProvider gatewayProvider;
    private final GameManager game;
    private final ExecutorService pool = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "LanConn");
        t.setDaemon(true);
        return t;
    });
    private final Set<WsClient> clients = ConcurrentHashMap.newKeySet();
    private final ConcurrentHashMap<String, RemotePeer> remotePeers = new ConcurrentHashMap<>();

    private volatile ServerSocket serverSocket;
    private volatile DatagramSocket discoverySocket;
    private volatile boolean running;

    public LanHttpWsServer(int port, AssetProvider assets, ArabicDictionary dictionary) {
        this(port, assets, dictionary, null);
    }

    public LanHttpWsServer(int port, AssetProvider assets, ArabicDictionary dictionary, GatewayProvider gatewayProvider) {
        this.port = port;
        this.assets = assets;
        this.dictionary = dictionary;
        this.gatewayProvider = gatewayProvider;
        this.game = new GameManager(dictionary);
    }

    public void start() throws IOException {
        if (running) return;
        ServerSocket ss = new ServerSocket();
        ss.setReuseAddress(true);
        ss.bind(new InetSocketAddress("0.0.0.0", port));
        this.serverSocket = ss;
        this.running = true;

        Thread acceptThread = new Thread(() -> {
            while (running) {
                try {
                    Socket sock = ss.accept();
                    sock.setTcpNoDelay(true);
                    pool.execute(() -> handleConnection(sock));
                } catch (IOException e) {
                    if (running) {
                        try { Thread.sleep(100); } catch (InterruptedException ignored) {}
                    }
                }
            }
        }, "LanAccept");
        acceptThread.setDaemon(true);
        acceptThread.start();

        startDiscoveryThreads();
    }

    private void startDiscoveryThreads() {
        // 1) UDP LAN listener on port 3001
        Thread udpRecv = new Thread(() -> {
            try {
                DatagramSocket ds = new DatagramSocket(null);
                ds.setReuseAddress(true);
                ds.setBroadcast(true);
                ds.bind(new InetSocketAddress("0.0.0.0", DISCOVERY_PORT));
                discoverySocket = ds;
                byte[] buf = new byte[4096];
                while (running) {
                    DatagramPacket pkt = new DatagramPacket(buf, buf.length);
                    ds.receive(pkt);
                    String text = new String(pkt.getData(), 0, pkt.getLength(), StandardCharsets.UTF_8);
                    String senderIp = pkt.getAddress() != null ? pkt.getAddress().getHostAddress() : "";
                    parseDiscoveryPayload(text, senderIp);
                }
            } catch (Exception ignored) {
                // Non-fatal if another socket holds UDP 3001
            }
        }, "LanUdpRecv");
        udpRecv.setDaemon(true);
        udpRecv.start();

        // 2) UDP broadcaster every 1.5s when hosting at least 1 public room
        Thread udpSend = new Thread(() -> {
            while (running) {
                try {
                    Thread.sleep(1500);
                    if (!running) break;
                    JSONArray myRooms = game.getPublicRoomsJson();
                    if (myRooms.length() == 0) continue;
                    List<String> ips = getLanIPs();
                    if (ips.isEmpty()) continue;

                    JSONObject payload = new JSONObject();
                    payload.put("app", "tahaddi");
                    payload.put("v", 2);
                    payload.put("ip", ips.get(0));
                    payload.put("port", getPort());
                    payload.put("rooms", myRooms);
                    byte[] data = payload.toString().getBytes(StandardCharsets.UTF_8);

                    Set<InetAddress> targets = getBroadcastAddresses();
                    try (DatagramSocket sender = new DatagramSocket()) {
                        sender.setBroadcast(true);
                        for (InetAddress target : targets) {
                            try {
                                sender.send(new DatagramPacket(data, data.length, target, DISCOVERY_PORT));
                            } catch (Exception ignored) {}
                        }
                    }
                } catch (InterruptedException e) {
                    break;
                } catch (Exception ignored) {}
            }
        }, "LanUdpSend");
        udpSend.setDaemon(true);
        udpSend.start();

        // 3) Hotspot / Wi-Fi gateway HTTP probe every 2.5s so Android-to-Android Hotspot joins work even if UDP is filtered
        Thread gwProbe = new Thread(() -> {
            while (running) {
                try {
                    Set<String> candidates = new HashSet<>();
                    List<String> ownIps = getLanIPs();
                    if (gatewayProvider != null) {
                        String gw = gatewayProvider.getGatewayIp();
                        if (gw != null && !gw.isEmpty() && !ownIps.contains(gw) && !"0.0.0.0".equals(gw)) {
                            candidates.add(gw);
                        }
                    }
                    // Also check typical .1 gateway on our active 192.168.x.y subnet
                    for (String ip : ownIps) {
                        int lastDot = ip.lastIndexOf('.');
                        if (lastDot > 0) {
                            String dotOne = ip.substring(0, lastDot) + ".1";
                            if (!ownIps.contains(dotOne)) candidates.add(dotOne);
                        }
                    }
                    for (String hostIp : candidates) {
                        if (!running) break;
                        probeHostHttp(hostIp, 3000);
                    }
                    Thread.sleep(2500);
                } catch (InterruptedException e) {
                    break;
                } catch (Exception ignored) {}
            }
        }, "LanGwProbe");
        gwProbe.setDaemon(true);
        gwProbe.start();
    }

    private void parseDiscoveryPayload(String jsonText, String fallbackIp) {
        try {
            JSONObject obj = new JSONObject(jsonText);
            if (!"tahaddi".equals(obj.optString("app"))) return;
            String peerIp = obj.optString("ip", fallbackIp);
            if (peerIp == null || peerIp.isEmpty()) peerIp = fallbackIp;
            int peerPort = obj.optInt("port", 3000);
            if (isSelf(peerIp, peerPort)) return;

            JSONArray arr = obj.optJSONArray("rooms");
            updateRemotePeerRooms(peerIp, peerPort, arr);
        } catch (Exception ignored) {}
    }

    public boolean probeHostHttp(String rawHost, int defaultPort) {
        if (rawHost == null || rawHost.trim().isEmpty()) return false;
        String clean = rawHost.trim().replaceFirst("^https?://", "").replaceAll("/.*$", "");
        String hostIp = clean;
        int targetPort = defaultPort;
        int colon = clean.lastIndexOf(':');
        if (colon > 0) {
            hostIp = clean.substring(0, colon);
            try { targetPort = Integer.parseInt(clean.substring(colon + 1)); } catch (Exception ignored) {}
        }
        if (hostIp.isEmpty() || isSelf(hostIp, targetPort)) return false;

        HttpURLConnection conn = null;
        try {
            URL url = new URL("http://" + hostIp + ":" + targetPort + "/api/info");
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(600);
            conn.setReadTimeout(700);
            conn.setRequestMethod("GET");
            if (conn.getResponseCode() == 200) {
                byte[] body = readAllStream(conn.getInputStream());
                JSONObject info = new JSONObject(new String(body, StandardCharsets.UTF_8));
                JSONArray rooms = info.optJSONArray("rooms");
                updateRemotePeerRooms(hostIp, targetPort, rooms);
                return true;
            }
        } catch (Exception ignored) {
            // Host unreachable or not running Tahaddi
        } finally {
            if (conn != null) conn.disconnect();
        }
        return false;
    }

    private void updateRemotePeerRooms(String peerIp, int peerPort, JSONArray arr) {
        String key = peerIp + ":" + peerPort;
        if (arr == null || arr.length() == 0) {
            remotePeers.remove(key);
            return;
        }
        List<JSONObject> list = new ArrayList<>();
        for (int i = 0; i < arr.length(); i++) {
            JSONObject r = arr.optJSONObject(i);
            if (r == null) continue;
            try {
                JSONObject copy = new JSONObject(r.toString());
                copy.put("hostIp", peerIp);
                copy.put("hostPort", peerPort);
                copy.put("hostUrl", "http://" + peerIp + ":" + peerPort);
                copy.put("wsUrl", "ws://" + peerIp + ":" + peerPort);
                list.add(copy);
            } catch (Exception ignored) {}
        }
        if (list.isEmpty()) {
            remotePeers.remove(key);
        } else {
            remotePeers.put(key, new RemotePeer(System.currentTimeMillis(), list));
        }
    }

    private JSONArray getRemoteRoomsJson() {
        long now = System.currentTimeMillis();
        JSONArray out = new JSONArray();
        for (Map.Entry<String, RemotePeer> entry : remotePeers.entrySet()) {
            RemotePeer peer = entry.getValue();
            if (now - peer.updatedAt > PEER_TTL_MS) {
                remotePeers.remove(entry.getKey());
                continue;
            }
            for (JSONObject r : peer.rooms) {
                out.put(r);
            }
        }
        return out;
    }

    private boolean isSelf(String ip, int peerPort) {
        if (peerPort != getPort()) return false;
        if ("127.0.0.1".equals(ip) || "localhost".equalsIgnoreCase(ip)) return true;
        return getLanIPs().contains(ip);
    }

    private static Set<InetAddress> getBroadcastAddresses() {
        Set<InetAddress> addrs = new HashSet<>();
        try { addrs.add(InetAddress.getByName("255.255.255.255")); } catch (Exception ignored) {}
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface ni = ifaces.nextElement();
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) {
                    InetAddress b = ia.getBroadcast();
                    if (b instanceof Inet4Address) addrs.add(b);
                }
            }
        } catch (Exception ignored) {}
        return addrs;
    }

    private static byte[] readAllStream(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int n;
        while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
        return out.toByteArray();
    }

    public int getPort() {
        return serverSocket != null ? serverSocket.getLocalPort() : port;
    }

    public boolean isRunning() {
        return running;
    }

    public void stop() {
        running = false;
        try { if (serverSocket != null) serverSocket.close(); } catch (IOException ignored) {}
        try { if (discoverySocket != null) discoverySocket.close(); } catch (Exception ignored) {}
        for (WsClient c : clients) c.close();
        clients.clear();
        remotePeers.clear();
        game.shutdown();
        pool.shutdownNow();
    }

    public static List<String> getLanIPs() {
        List<String> ips = new ArrayList<>();
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface ni = ifaces.nextElement();
                if (!ni.isUp() || ni.isLoopback()) continue;
                Enumeration<InetAddress> addrs = ni.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                        ips.add(addr.getHostAddress());
                    }
                }
            }
        } catch (Exception ignored) {}
        Collections.sort(ips, (a, b) -> Integer.compare(ipScore(a), ipScore(b)));
        return ips;
    }

    private static int ipScore(String ip) {
        if (ip.startsWith("192.168.")) return 0;
        if (ip.startsWith("10.")) return 1;
        if (ip.startsWith("172.")) return 2;
        return 3;
    }

    private void handleConnection(Socket socket) {
        try {
            BufferedInputStream in = new BufferedInputStream(socket.getInputStream());
            OutputStream out = socket.getOutputStream();

            String requestLine = readLine(in);
            if (requestLine == null || requestLine.isEmpty()) {
                socket.close();
                return;
            }

            Map<String, String> headers = new HashMap<>();
            String line;
            while ((line = readLine(in)) != null && !line.isEmpty()) {
                int idx = line.indexOf(':');
                if (idx > 0) {
                    headers.put(line.substring(0, idx).trim().toLowerCase(Locale.US), line.substring(idx + 1).trim());
                }
            }

            String upgrade = headers.get("upgrade");
            String wsKey = headers.get("sec-websocket-key");
            if (upgrade != null && upgrade.equalsIgnoreCase("websocket") && wsKey != null) {
                handleWebSocket(socket, in, out, wsKey);
                return;
            }

            // HTTP GET handler
            String[] parts = requestLine.split(" ");
            String rawTarget = parts.length >= 2 ? parts[1] : "/";
            String path = rawTarget;
            String query = "";
            int qIdx = rawTarget.indexOf('?');
            if (qIdx >= 0) {
                path = rawTarget.substring(0, qIdx);
                query = rawTarget.substring(qIdx + 1);
            }

            if ("/api/info".equals(path)) {
                byte[] body = buildLanInfoJson().toString().getBytes(StandardCharsets.UTF_8);
                writeHttp(out, 200, "application/json; charset=utf-8", body, "no-store");
            } else if ("/api/qr".equals(path)) {
                String roomCode = extractQueryParam(query, "room").toUpperCase(Locale.US).replaceAll("[^A-Z0-9]", "");
                if (roomCode.length() > 6) roomCode = roomCode.substring(0, 6);
                String joinUrl = buildJoinUrl(roomCode);
                byte[] svg = QrSvgGenerator.generateSVG(joinUrl, 190).getBytes(StandardCharsets.UTF_8);
                writeHttp(out, 200, "image/svg+xml; charset=utf-8", svg, "no-store");
            } else {
                serveStatic(out, path);
            }
            socket.close();
        } catch (Exception ignored) {
            try { socket.close(); } catch (IOException ignored2) {}
        }
    }

    private void serveStatic(OutputStream out, String rawPath) throws IOException {
        String p = "/".equals(rawPath) ? "index.html" : rawPath.replaceFirst("^/+", "");
        if (p.contains("..")) {
            writeHttp(out, 403, "text/plain", "Forbidden".getBytes(StandardCharsets.UTF_8), "no-store");
            return;
        }
        byte[] data = assets.openPublicFile(p);
        if (data == null) {
            data = assets.openPublicFile("index.html");
            p = "index.html";
        }
        if (data == null) {
            writeHttp(out, 404, "text/plain", "Not Found".getBytes(StandardCharsets.UTF_8), "no-store");
            return;
        }
        String mime = "application/octet-stream";
        int dot = p.lastIndexOf('.');
        if (dot >= 0) {
            String ext = p.substring(dot).toLowerCase(Locale.US);
            if (MIME_TYPES.containsKey(ext)) mime = MIME_TYPES.get(ext);
        }
        String cache = (p.startsWith("fonts/") || p.startsWith("icons/")) ? "public, max-age=86400" : "no-cache";
        writeHttp(out, 200, mime, data, cache);
    }

    private void writeHttp(OutputStream out, int status, String contentType, byte[] body, String cacheControl) throws IOException {
        String statusText = status == 200 ? "OK" : status == 403 ? "Forbidden" : "Not Found";
        String header = "HTTP/1.1 " + status + " " + statusText + "\r\n"
            + "Content-Type: " + contentType + "\r\n"
            + "Content-Length: " + body.length + "\r\n"
            + "Access-Control-Allow-Origin: *\r\n"
            + "Cache-Control: " + cacheControl + "\r\n"
            + "Connection: close\r\n\r\n";
        out.write(header.getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    private void handleWebSocket(Socket socket, InputStream in, OutputStream out, String wsKey) throws Exception {
        MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
        byte[] hash = sha1.digest((wsKey + WS_GUID).getBytes(StandardCharsets.US_ASCII));
        String accept = android.util.Base64.encodeToString(hash, android.util.Base64.NO_WRAP);

        String resp = "HTTP/1.1 101 Switching Protocols\r\n"
            + "Upgrade: websocket\r\n"
            + "Connection: Upgrade\r\n"
            + "Sec-WebSocket-Accept: " + accept + "\r\n\r\n";
        out.write(resp.getBytes(StandardCharsets.US_ASCII));
        out.flush();

        WsClient client = new WsClient(socket, out);
        clients.add(client);

        // Send initial lan_info just like Node server.js
        sendLanInfo(client);

        try {
            ByteArrayOutputStream fragBuf = new ByteArrayOutputStream();
            boolean inFrag = false;

            while (running && client.isOpen()) {
                int b1 = in.read();
                if (b1 == -1) break;
                int b2 = in.read();
                if (b2 == -1) break;

                boolean fin = (b1 & 0x80) != 0;
                int opcode = b1 & 0x0f;
                boolean masked = (b2 & 0x80) != 0;
                long payloadLen = b2 & 0x7f;

                if (payloadLen == 126) {
                    int hi = in.read(), lo = in.read();
                    if (hi == -1 || lo == -1) break;
                    payloadLen = ((hi & 0xff) << 8) | (lo & 0xff);
                } else if (payloadLen == 127) {
                    payloadLen = 0;
                    for (int i = 0; i < 8; i++) {
                        int x = in.read();
                        if (x == -1) { payloadLen = -1; break; }
                        payloadLen = (payloadLen << 8) | (x & 0xff);
                    }
                    if (payloadLen < 0) break;
                }

                if (payloadLen > 262144) break;

                byte[] mask = null;
                if (masked) {
                    mask = readFully(in, 4);
                    if (mask == null) break;
                }
                byte[] payload = readFully(in, (int) payloadLen);
                if (payload == null) break;

                if (masked && mask != null) {
                    for (int i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
                }

                if (opcode == 0x8) {
                    client.sendFrame(0x8, new byte[0]);
                    break;
                } else if (opcode == 0x9) {
                    client.sendFrame(0xA, payload);
                } else if (opcode == 0xA) {
                    // Pong
                } else if (opcode == 0x1) {
                    if (fin) {
                        onWsMessage(client, new String(payload, StandardCharsets.UTF_8));
                    } else {
                        fragBuf.reset();
                        fragBuf.write(payload);
                        inFrag = true;
                    }
                } else if (opcode == 0x0 && inFrag) {
                    fragBuf.write(payload);
                    if (fin) {
                        inFrag = false;
                        onWsMessage(client, new String(fragBuf.toByteArray(), StandardCharsets.UTF_8));
                    }
                }
            }
        } finally {
            clients.remove(client);
            client.close();
            game.handleDisconnect(client);
        }
    }

    private void onWsMessage(WsClient client, String text) {
        try {
            JSONObject msg = new JSONObject(text);
            String type = msg.optString("type", "");
            if ("list_rooms".equals(type)) {
                sendLanInfo(client);
            } else if ("probe_host".equals(type)) {
                final String target = msg.optString("host", "").trim();
                pool.execute(() -> {
                    probeHostHttp(target, 3000);
                    sendLanInfo(client);
                });
            } else if ("get_qr".equals(type)) {
                String roomCode = msg.optString("roomCode", "").toUpperCase(Locale.US).replaceAll("[^A-Z0-9]", "");
                if (roomCode.length() > 6) roomCode = roomCode.substring(0, 6);
                String joinUrl = buildJoinUrl(roomCode);
                JSONObject res = new JSONObject();
                res.put("type", "qr_svg");
                res.put("roomCode", roomCode);
                res.put("joinUrl", joinUrl);
                res.put("svg", QrSvgGenerator.generateSVG(joinUrl, 144));
                client.sendText(res.toString());
            } else {
                game.handleMessage(client, msg);
            }
        } catch (Exception ignored) {}
    }

    private void sendLanInfo(WsClient client) {
        try {
            JSONObject info = buildLanInfoJson();
            info.put("type", "lan_info");
            client.sendText(info.toString());
        } catch (Exception ignored) {}
    }

    private JSONObject buildLanInfoJson() {
        JSONObject info = new JSONObject();
        try {
            List<String> ips = getLanIPs();
            int actualPort = getPort();
            String primaryIp = ips.isEmpty() ? "127.0.0.1" : ips.get(0);
            JSONArray lanUrls = new JSONArray();
            for (String ip : ips) lanUrls.put("http://" + ip + ":" + actualPort);
            info.put("port", actualPort);
            info.put("primaryUrl", "http://" + primaryIp + ":" + actualPort);
            info.put("lanUrls", lanUrls);
            info.put("dictionarySize", dictionary.size());
            info.put("rooms", game.getPublicRoomsJson());
            info.put("remoteRooms", getRemoteRoomsJson());
            if (gatewayProvider != null) {
                String gw = gatewayProvider.getGatewayIp();
                if (gw != null && !gw.isEmpty() && !"0.0.0.0".equals(gw)) {
                    info.put("gatewayIp", gw);
                }
            }
        } catch (Exception ignored) {}
        return info;
    }

    private String buildJoinUrl(String roomCode) {
        List<String> ips = getLanIPs();
        String host = ips.isEmpty() ? "127.0.0.1" : ips.get(0);
        String base = "http://" + host + ":" + getPort();
        return (roomCode != null && !roomCode.isEmpty()) ? (base + "/?room=" + roomCode) : (base + "/");
    }

    private static String extractQueryParam(String query, String key) {
        if (query == null || query.isEmpty()) return "";
        for (String pair : query.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0 && pair.substring(0, eq).equals(key)) {
                return pair.substring(eq + 1);
            }
        }
        return "";
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        int b;
        while ((b = in.read()) != -1) {
            if (b == '\n') break;
            if (b != '\r') buf.write(b);
            if (buf.size() > 8192) break;
        }
        if (b == -1 && buf.size() == 0) return null;
        return new String(buf.toByteArray(), StandardCharsets.US_ASCII);
    }

    private static byte[] readFully(InputStream in, int len) throws IOException {
        byte[] data = new byte[len];
        int off = 0;
        while (off < len) {
            int n = in.read(data, off, len - off);
            if (n < 0) return null;
            off += n;
        }
        return data;
    }

    private static class WsClient implements GameManager.ClientSession {
        private final Socket socket;
        private final OutputStream out;
        private volatile boolean open = true;
        private final Object sendLock = new Object();

        WsClient(Socket socket, OutputStream out) {
            this.socket = socket;
            this.out = out;
        }

        @Override
        public boolean isOpen() {
            return open && !socket.isClosed();
        }

        @Override
        public void sendText(String text) {
            sendFrame(0x1, text.getBytes(StandardCharsets.UTF_8));
        }

        void sendFrame(int opcode, byte[] payload) {
            if (!isOpen()) return;
            synchronized (sendLock) {
                try {
                    int len = payload.length;
                    byte[] header;
                    if (len < 126) {
                        header = new byte[] { (byte) (0x80 | opcode), (byte) len };
                    } else if (len < 65536) {
                        header = new byte[] {
                            (byte) (0x80 | opcode), 126,
                            (byte) ((len >> 8) & 0xff), (byte) (len & 0xff)
                        };
                    } else {
                        header = new byte[10];
                        header[0] = (byte) (0x80 | opcode);
                        header[1] = 127;
                        long l = len;
                        for (int i = 0; i < 8; i++) header[9 - i] = (byte) ((l >> (8 * i)) & 0xff);
                    }
                    out.write(header);
                    out.write(payload);
                    out.flush();
                } catch (IOException e) {
                    close();
                }
            }
        }

        void close() {
            open = false;
            try { socket.close(); } catch (IOException ignored) {}
        }
    }
}
