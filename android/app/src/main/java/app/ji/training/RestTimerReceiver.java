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
 * 组间休息倒计时结束后的广播接收器：发送高优先级本地通知并支持点按回到训练页。
 */
public class RestTimerReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "ji_rest_timer";
    public static final int REST_NOTIFICATION_ID = 1001;
    public static final String ACTION_REST_TIMER_EXPIRED = "app.ji.training.ACTION_REST_TIMER_EXPIRED";
    public static final String EXTRA_EXERCISE_NAME = "exercise_name";
    private static final long[] VIBRATION_PATTERN = {0L, 250L, 120L, 250L};

    public static void ensureNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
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
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
            return;
        }

        ensureNotificationChannel(context);

        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) {
            return;
        }

        String rawName = intent == null ? null : intent.getStringExtra(EXTRA_EXERCISE_NAME);
        String exerciseName = rawName == null ? "" : rawName.trim();
        String title = exerciseName.isEmpty()
                ? context.getString(R.string.restTimerNotificationTitleDefault)
                : context.getString(R.string.restTimerNotificationTitle, exerciseName);

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setAction(Intent.ACTION_MAIN);
        launchIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                context,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_ji)
                .setColor(ContextCompat.getColor(context, R.color.brandPrimary))
                .setContentTitle(title)
                .setContentText(context.getString(R.string.restTimerNotificationBody))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setDefaults(NotificationCompat.DEFAULT_SOUND | NotificationCompat.DEFAULT_LIGHTS)
                .setVibrate(VIBRATION_PATTERN)
                .setAutoCancel(true)
                .setContentIntent(contentIntent);

        manager.notify(REST_NOTIFICATION_ID, builder.build());
    }
}
