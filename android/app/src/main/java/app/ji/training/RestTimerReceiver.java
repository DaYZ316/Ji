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
 * 组间休息倒计时广播接收器：到点或进入最后 3 秒窗口时持有过渡 WakeLock 交接给 RestAlertService，
 * 或响应通知栏关闭操作。
 */
public class RestTimerReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "ji_rest_timer";
    public static final int REST_NOTIFICATION_ID = 1001;
    public static final int DISMISS_REQUEST_CODE = 1002;
    public static final String ACTION_REST_TIMER_WAKE = "app.ji.training.ACTION_REST_TIMER_WAKE";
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
        channel.setSound(null, null);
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

        if (!ACTION_REST_TIMER_WAKE.equals(action) && !ACTION_REST_TIMER_EXPIRED.equals(action)) {
            return;
        }

        // 第一时间持有过渡 WakeLock，防止熄屏 Doze 下 CPU 在服务启动前重新休眠。
        RestAlertService.acquireTransitionWakeLock(context);

        long scheduleToken = intent.getLongExtra(RestAlertService.EXTRA_SCHEDULE_TOKEN, 0L);
        long endAtEpochMs = intent.getLongExtra(RestAlertService.EXTRA_END_AT_EPOCH_MS, 0L);
        String rawName = intent.getStringExtra(EXTRA_EXERCISE_NAME);
        String exerciseName = rawName == null ? "" : rawName.trim();
        boolean soundEnabled = intent.getBooleanExtra(RestAlertService.EXTRA_SOUND_ENABLED, true);
        String preset = intent.getStringExtra(RestAlertService.EXTRA_PRESET);
        int volume = intent.getIntExtra(RestAlertService.EXTRA_VOLUME, 75);
        boolean vibrationEnabled =
                intent.getBooleanExtra(RestAlertService.EXTRA_VIBRATION_ENABLED, true);
        boolean restEndEnabled =
                intent.getBooleanExtra(RestAlertService.EXTRA_REST_END_ENABLED, true);
        boolean countdownEnabled =
                intent.getBooleanExtra(RestAlertService.EXTRA_COUNTDOWN_ENABLED, false);
        int targetSeconds = intent.getIntExtra(RestAlertService.EXTRA_TARGET_SECONDS, 0);
        String alertMode = intent.getStringExtra(RestAlertService.EXTRA_ALERT_MODE);
        int alertDurationSeconds =
                intent.getIntExtra(RestAlertService.EXTRA_ALERT_DURATION_SECONDS, 15);

        if (!soundEnabled && !vibrationEnabled) {
            RestAlertService.releaseTransitionWakeLock();
            return;
        }

        ensureNotificationChannel(context);

        boolean serviceRunning = RestAlertService.isRunning();
        String serviceAction = ACTION_REST_TIMER_WAKE.equals(action)
                ? RestAlertService.ACTION_WAKE_FINISH
                : RestAlertService.ACTION_START_ALERT;

        Intent serviceIntent = new Intent(context, RestAlertService.class);
        serviceIntent.setAction(serviceAction);
        serviceIntent.putExtra(RestAlertService.EXTRA_SCHEDULE_TOKEN, scheduleToken);
        serviceIntent.putExtra(RestAlertService.EXTRA_END_AT_EPOCH_MS, endAtEpochMs);
        serviceIntent.putExtra(RestAlertService.EXTRA_EXERCISE_NAME, exerciseName);
        serviceIntent.putExtra(RestAlertService.EXTRA_SOUND_ENABLED, soundEnabled);
        serviceIntent.putExtra(RestAlertService.EXTRA_PRESET, preset);
        serviceIntent.putExtra(RestAlertService.EXTRA_VOLUME, volume);
        serviceIntent.putExtra(RestAlertService.EXTRA_VIBRATION_ENABLED, vibrationEnabled);
        serviceIntent.putExtra(RestAlertService.EXTRA_REST_END_ENABLED, restEndEnabled);
        serviceIntent.putExtra(RestAlertService.EXTRA_COUNTDOWN_ENABLED, countdownEnabled);
        serviceIntent.putExtra(RestAlertService.EXTRA_TARGET_SECONDS, targetSeconds);
        serviceIntent.putExtra(RestAlertService.EXTRA_ALERT_MODE, alertMode);
        serviceIntent.putExtra(
                RestAlertService.EXTRA_ALERT_DURATION_SECONDS, alertDurationSeconds);
        serviceIntent.putExtra(RestAlertService.EXTRA_STARTED_AS_FGS, !serviceRunning);

        try {
            if (serviceRunning) {
                context.startService(serviceIntent);
            } else {
                ContextCompat.startForegroundService(context, serviceIntent);
            }
        } catch (RuntimeException ignored) {
            postFallbackAlert(
                    context,
                    exerciseName,
                    soundEnabled,
                    preset,
                    volume,
                    vibrationEnabled,
                    restEndEnabled);
        }
    }

    private void postFallbackAlert(
            Context context,
            String exerciseName,
            boolean soundEnabled,
            String preset,
            int volume,
            boolean vibrationEnabled,
            boolean restEndEnabled) {
        if (restEndEnabled) {
            postSilentFallbackNotification(context, exerciseName);
        }
        if (vibrationEnabled) {
            RestAlertService.triggerVibration(context, VIBRATION_PATTERN);
        }
        if (!soundEnabled || !restEndEnabled) {
            RestAlertService.releaseTransitionWakeLock();
            return;
        }
        final PendingResult pendingResult = goAsync();
        final Context appContext = context.getApplicationContext();
        Thread fallbackThread = new Thread(() -> {
            try {
                RestAlertService.playFallbackToneOnce(appContext, preset, volume);
            } finally {
                RestAlertService.releaseTransitionWakeLock();
                pendingResult.finish();
            }
        }, "JiRestFallbackTone");
        fallbackThread.start();
    }

    private static void postSilentFallbackNotification(Context context, String exerciseName) {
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

        // 兜底通知保持严格静音，避免系统通知音在佩戴耳机时通过手机扬声器外放。
        NotificationCompat.Builder builder = new NotificationCompat.Builder(
                        context, RestAlertService.CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_ji)
                .setColor(ContextCompat.getColor(context, R.color.brandPrimary))
                .setContentTitle(title)
                .setContentText(context.getString(R.string.restTimerNotificationBody))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setSilent(true)
                .setAutoCancel(true)
                .setContentIntent(contentIntent);

        manager.notify(REST_NOTIFICATION_ID, builder.build());
    }
}
