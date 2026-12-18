package app.ji.training;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/**
 * 组间休息倒计时广播接收器：到点启动前台响铃/震动服务，或响应通知栏关闭操作。
 */
public class RestTimerReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "ji_rest_timer";
    public static final int REST_NOTIFICATION_ID = 1001;
    public static final int DISMISS_REQUEST_CODE = 1002;
    public static final String ACTION_REST_TIMER_EXPIRED = "app.ji.training.ACTION_REST_TIMER_EXPIRED";
    public static final String ACTION_DISMISS_REST_ALERT = "app.ji.training.ACTION_DISMISS_REST_ALERT";
    public static final String EXTRA_EXERCISE_NAME = "exercise_name";
    private static final long[] VIBRATION_PATTERN = {0L, 220L, 100L, 220L};

    public static void ensureNotificationChannel(Context context) {
        RestAlertService.ensureNotificationChannel(context);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context == null) {
            return;
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) {
            return;
        }
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.restTimerChannelName),
                NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(context.getString(R.string.restTimerChannelDescription));
        channel.enableVibration(true);
        channel.setVibrationPattern(VIBRATION_PATTERN);
        manager.createNotificationChannel(channel);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null) {
            return;
        }
        String action = intent == null ? null : intent.getAction();
        if (ACTION_DISMISS_REST_ALERT.equals(action)) {
            RestAlertService.stop(context);
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.cancel(REST_NOTIFICATION_ID);
            }
            return;
        }

        if (MainActivity.isWorkoutForegroundVisible()) {
            return;
        }

        String rawName = intent == null ? null : intent.getStringExtra(EXTRA_EXERCISE_NAME);
        String exerciseName = rawName == null ? "" : rawName.trim();
        boolean soundEnabled =
                intent == null || intent.getBooleanExtra(RestAlertService.EXTRA_SOUND_ENABLED, true);
        String preset = intent == null ? "CHIME" : intent.getStringExtra(RestAlertService.EXTRA_PRESET);
        int volume = intent == null ? 75 : intent.getIntExtra(RestAlertService.EXTRA_VOLUME, 75);
        boolean vibrationEnabled =
                intent == null || intent.getBooleanExtra(RestAlertService.EXTRA_VIBRATION_ENABLED, true);
        String alertMode =
                intent == null ? "ONCE" : intent.getStringExtra(RestAlertService.EXTRA_ALERT_MODE);
        int alertDurationSeconds =
                intent == null
                        ? 15
                        : intent.getIntExtra(RestAlertService.EXTRA_ALERT_DURATION_SECONDS, 15);

        if (!soundEnabled && !vibrationEnabled) {
            return;
        }

        ensureNotificationChannel(context);

        Intent serviceIntent = new Intent(context, RestAlertService.class);
        serviceIntent.setAction(RestAlertService.ACTION_START_ALERT);
        serviceIntent.putExtra(RestAlertService.EXTRA_EXERCISE_NAME, exerciseName);
        serviceIntent.putExtra(RestAlertService.EXTRA_SOUND_ENABLED, soundEnabled);
        serviceIntent.putExtra(RestAlertService.EXTRA_PRESET, preset);
        serviceIntent.putExtra(RestAlertService.EXTRA_VOLUME, volume);
        serviceIntent.putExtra(RestAlertService.EXTRA_VIBRATION_ENABLED, vibrationEnabled);
        serviceIntent.putExtra(RestAlertService.EXTRA_ALERT_MODE, alertMode);
        serviceIntent.putExtra(RestAlertService.EXTRA_ALERT_DURATION_SECONDS, alertDurationSeconds);

        try {
            ContextCompat.startForegroundService(context, serviceIntent);
        } catch (RuntimeException ignored) {
            postFallbackNotification(context, exerciseName, soundEnabled, vibrationEnabled);
        }
    }

    private static void postFallbackNotification(
            Context context, String exerciseName, boolean soundEnabled, boolean vibrationEnabled) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) {
            return;
        }

        String title = exerciseName.isEmpty()
                ? context.getString(R.string.restTimerNotificationTitleDefault)
                : context.getString(R.string.restTimerNotificationTitle, exerciseName);

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setAction(Intent.ACTION_MAIN);
        launchIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        launchIntent.putExtra(MainActivity.EXTRA_DISMISS_ALERT, true);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                context,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        int defaults = NotificationCompat.DEFAULT_LIGHTS;
        if (soundEnabled) {
            defaults |= NotificationCompat.DEFAULT_SOUND;
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_ji)
                .setColor(ContextCompat.getColor(context, R.color.brandPrimary))
                .setContentTitle(title)
                .setContentText(context.getString(R.string.restTimerNotificationBody))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setDefaults(defaults)
                .setAutoCancel(true)
                .setContentIntent(contentIntent);

        if (vibrationEnabled) {
            builder.setVibrate(VIBRATION_PATTERN);
            RestAlertService.triggerVibration(context, VIBRATION_PATTERN);
        }

        manager.notify(REST_NOTIFICATION_ID, builder.build());
    }
}
