package com.tahaddi.mufradat;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import java.util.List;

/**
 * Foreground Service keeping the LAN multiplayer server alive while hosting on Wi-Fi or Hotspot.
 */
public class LanServerService extends Service {
    private static final String CHANNEL_ID = "tahaddi_lan_channel";
    private static final int NOTIF_ID = 1001;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            LanHttpWsServer srv = LanServerHolder.ensureStarted(this);
            startForegroundNotification(srv.getPort());
        } catch (Exception ignored) {}
        return START_STICKY;
    }

    private void startForegroundNotification(int port) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "تحدي المفردات — سيرفر LAN",
                    NotificationManager.IMPORTANCE_LOW
                );
                NotificationManager nm = getSystemService(NotificationManager.class);
                if (nm != null) nm.createNotificationChannel(ch);
            }

            List<String> ips = LanHttpWsServer.getLanIPs();
            String urlText = ips.isEmpty()
                ? ("السيرفر يعمل على المنفذ " + port)
                : ("رابط الشبكة: http://" + ips.get(0) + ":" + port);

            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int piFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                : PendingIntent.FLAG_UPDATE_CURRENT;
            PendingIntent pi = PendingIntent.getActivity(this, 0, openIntent, piFlags);

            Notification.Builder nb = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

            Notification notif = nb
                .setContentTitle("تحدي المفردات — استضافة LAN نشطة")
                .setContentText(urlText)
                .setSmallIcon(android.R.drawable.ic_menu_share)
                .setContentIntent(pi)
                .setOngoing(true)
                .build();

            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else {
                startForeground(NOTIF_ID, notif);
            }
        } catch (Exception ignored) {
            // Best-effort foreground promotion; server stays active inside process even without notification permission
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        LanServerHolder.stop();
        super.onDestroy();
    }
}
