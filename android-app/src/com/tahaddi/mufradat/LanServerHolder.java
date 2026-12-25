package com.tahaddi.mufradat;

import android.content.Context;
import android.content.res.AssetManager;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Thread-safe singleton owning the embedded LAN HTTP + WebSocket server on port 3000.
 */
public final class LanServerHolder {
    public static final int DEFAULT_PORT = 3000;
    private static volatile LanHttpWsServer server;
    private static final ConcurrentHashMap<String, byte[]> assetCache = new ConcurrentHashMap<>();

    private LanServerHolder() {}

    public static synchronized LanHttpWsServer ensureStarted(Context context) throws IOException {
        if (server != null && server.isRunning()) {
            return server;
        }
        final AssetManager am = context.getApplicationContext().getAssets();
        ArabicDictionary dict;
        try (InputStream is = am.open("words.txt")) {
            InputStream commonIs = null;
            InputStream meaningsIs = null;
            try { commonIs = am.open("common_words.txt"); } catch (IOException ignored) {}
            try { meaningsIs = am.open("meanings.txt"); } catch (IOException ignored) {}
            try {
                dict = new ArabicDictionary(is, commonIs, meaningsIs);
                dict.setApprovedWordsFile(new java.io.File(context.getApplicationContext().getFilesDir(), "approved_words.txt"));
            } finally {
                if (commonIs != null) { try { commonIs.close(); } catch (IOException ignored) {} }
                if (meaningsIs != null) { try { meaningsIs.close(); } catch (IOException ignored) {} }
            }
        }

        LanHttpWsServer.AssetProvider provider = relativePath -> {
            byte[] cached = assetCache.get(relativePath);
            if (cached != null) return cached;
            try (InputStream in = am.open("public/" + relativePath)) {
                byte[] bytes = readAll(in);
                assetCache.put(relativePath, bytes);
                return bytes;
            } catch (IOException e) {
                return null;
            }
        };

        LanHttpWsServer.GatewayProvider gwProvider = () -> {
            try {
                android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager)
                    context.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null && wm.getDhcpInfo() != null) {
                    int gw = wm.getDhcpInfo().gateway;
                    if (gw != 0) {
                        return (gw & 0xff) + "." + ((gw >> 8) & 0xff) + "."
                            + ((gw >> 16) & 0xff) + "." + ((gw >> 24) & 0xff);
                    }
                }
            } catch (Exception ignored) {}
            return null;
        };

        LanHttpWsServer srv = new LanHttpWsServer(DEFAULT_PORT, provider, dict, gwProvider);
        try {
            srv.start();
        } catch (IOException bindErr) {
            // Fallback to ephemeral port if 3000 is busy
            srv = new LanHttpWsServer(0, provider, dict, gwProvider);
            srv.start();
        }
        server = srv;
        return server;
    }

    public static int getPort() {
        return server != null ? server.getPort() : DEFAULT_PORT;
    }

    public static synchronized void stop() {
        if (server != null) {
            server.stop();
            server = null;
        }
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
        return out.toByteArray();
    }
}
