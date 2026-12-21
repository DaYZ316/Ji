package app.ji.training;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.VolumeProvider;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.KeyEvent;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.IntentCompat;

import java.util.Arrays;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 后台/锁屏组间休息定时与播报前台服务：
 * - 休息期间以静默低优先级通知保活，配合 AlarmManager.setAlarmClock 与服务内 Handler 双重唤醒；
 * - 统一播报 3-2-1 倒数与到点音效、震动（Android 13+ 使用 VibrationAttributes.USAGE_ALARM）；
 * - 佩戴耳机时自动切换 USAGE_MEDIA 独占耳机路由（蓝牙附加前导静音缓冲防吞音），未连耳机保持 USAGE_ALARM。
 */
public class RestAlertService extends Service {

    public static final String COUNTDOWN_CHANNEL_ID = "ji_rest_countdown_v1";
    public static final String CHANNEL_ID = "ji_rest_alert_v2";

    public static final String ACTION_START_COUNTDOWN = "app.ji.training.ACTION_START_COUNTDOWN";
    public static final String ACTION_WAKE_FINISH = "app.ji.training.ACTION_WAKE_FINISH";
    public static final String ACTION_START_ALERT = "app.ji.training.ACTION_START_ALERT";
    public static final String ACTION_STOP_ALERT = "app.ji.training.ACTION_STOP_ALERT";
    public static final String ACTION_CANCEL_ALL = "app.ji.training.ACTION_CANCEL_ALL";

    public static final String EXTRA_SCHEDULE_TOKEN = "schedule_token";
    public static final String EXTRA_END_AT_EPOCH_MS = "end_at_epoch_ms";
    public static final String EXTRA_EXERCISE_NAME = "exercise_name";
    public static final String EXTRA_SOUND_ENABLED = "sound_enabled";
    public static final String EXTRA_PRESET = "preset";
    public static final String EXTRA_VOLUME = "volume";
    public static final String EXTRA_VIBRATION_ENABLED = "vibration_enabled";
    public static final String EXTRA_REST_END_ENABLED = "rest_end_enabled";
    public static final String EXTRA_COUNTDOWN_ENABLED = "countdown_enabled";
    public static final String EXTRA_TARGET_SECONDS = "target_seconds";
    public static final String EXTRA_ALERT_MODE = "alert_mode";
    public static final String EXTRA_ALERT_DURATION_SECONDS = "alert_duration_seconds";
    public static final String EXTRA_STARTED_AS_FGS = "started_as_fgs";

    public static final int REST_ALARM_REQUEST_CODE = 1001;
    public static final int REST_ALARM_SHOW_REQUEST_CODE = 1003;
    public static final int REST_WAKE_ALARM_REQUEST_CODE = 1004;

    private static final String ACTION_VOLUME_CHANGED = "android.media.VOLUME_CHANGED_ACTION";
    private static final long[] COUNTDOWN_VIBRATION_PATTERN = {0L, 35L};
    private static final long[] REST_VIBRATION_PATTERN = {0L, 220L, 100L, 220L};
    private static final long MAX_UNBOUNDED_DURATION_MS = 180_000L;
    private static final long ONCE_HOLD_MS = 1_800L;
    private static final long TRANSITION_WAKELOCK_TIMEOUT_MS = 15_000L;
    private static final long FINAL_WINDOW_MS = 4_200L;
    private static final long PRE_WAKE_LEAD_MS = 3_500L;
    private static final int BT_LEAD_IN_MS = 220;
    private static final int BT_TAIL_MS = 120;
    private static final long HARDWARE_KEY_GUARD_MS = 350L;

    private enum Phase {
        IDLE,
        COUNTDOWN,
        FINAL_SECONDS,
        ALERTING
    }

    public interface AlertStateListener {
        void onAlertStateChanged(boolean alerting);
    }

    private static final AtomicLong SCHEDULE_SEQ = new AtomicLong(1L);
    private static final Object TRANSITION_LOCK = new Object();
    private static PowerManager.WakeLock transitionWakeLock;
    private static volatile Phase currentPhase = Phase.IDLE;
    private static volatile AlertStateListener alertStateListener;

    private HandlerThread audioThread;
    private Handler audioHandler;
    private AudioTrack activeTrack;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private final AudioManager.OnAudioFocusChangeListener legacyFocusListener = focusChange -> {};
    private boolean audioFocusHeld;
    private boolean focusHeadphoneOnly;
    private boolean activeTrackHeadphoneOnly;
    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock;
    private BroadcastReceiver hardwareKeyReceiver;
    private boolean hardwareKeyReceiverRegistered;
    private BroadcastReceiver noisyReceiver;
    private boolean noisyReceiverRegistered;
    private AudioDeviceCallback audioDeviceCallback;
    private boolean deviceCallbackRegistered;

    private final Object stateLock = new Object();
    private long currentScheduleToken;
    private long alertedScheduleToken;
    private long currentEndAtEpochMs;
    private String currentExerciseName = "";
    private boolean soundEnabled = true;
    private String currentPreset = "CHIME";
    private int currentVolume = 75;
    private boolean vibrationEnabled = true;
    private boolean restEndEnabled = true;
    private boolean countdownEnabled;
    private int targetSeconds;
    private String alertMode = "ONCE";
    private long maxAlertDurationMs = ONCE_HOLD_MS;
    private long alertingStartedElapsedMs;
    private boolean alertingInForeground;
    private boolean notifiedAlertState;
    private boolean stopped = true;

    private final Runnable pulseRunnable = new Runnable() {
        @Override
        public void run() {
            synchronized (stateLock) {
                if (stopped || currentPhase != Phase.ALERTING) {
                    return;
                }
                playRestEndPulseLocked();
                long periodMs = "LOOP".equals(alertMode) ? 1_500L : 5_000L;
                if (("LOOP".equals(alertMode) || "INTERVAL".equals(alertMode))
                        && audioHandler != null) {
                    audioHandler.postDelayed(this, periodMs);
                }
            }
        }
    };

    private final Runnable autoStopRunnable = this::finishAfterTimeout;

    public static void setAlertStateListener(AlertStateListener listener) {
        alertStateListener = listener;
    }

    public static boolean isRunning() {
        return currentPhase != Phase.IDLE;
    }

    public static boolean isAlerting() {
        return currentPhase == Phase.ALERTING;
    }

    public static boolean isActive() {
        return isAlerting();
    }

    public static void startCountdown(
            Context context,
            long endAtEpochMs,
            String exerciseName,
            boolean soundEnabled,
            String preset,
            int volume,
            boolean vibrationEnabled,
            boolean restEndEnabled,
            boolean countdownEnabled,
            int targetSeconds,
            String alertMode,
            int alertDurationSeconds) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        cancelScheduledAlarms(appContext);
        if ((!soundEnabled && !vibrationEnabled)
                || (!restEndEnabled && !countdownEnabled)
                || endAtEpochMs <= System.currentTimeMillis()) {
            cancelAll(appContext);
            return;
        }
        ensureNotificationChannel(appContext);

        long token = SCHEDULE_SEQ.incrementAndGet();
        String safeName = exerciseName == null ? "" : exerciseName.trim();
        String safePreset = preset == null ? "CHIME" : preset;
        String safeMode = normalizeMode(alertMode);

        Intent intent = new Intent(appContext, RestAlertService.class);
        intent.setAction(ACTION_START_COUNTDOWN);
        intent.putExtra(EXTRA_SCHEDULE_TOKEN, token);
        intent.putExtra(EXTRA_END_AT_EPOCH_MS, endAtEpochMs);
        intent.putExtra(EXTRA_EXERCISE_NAME, safeName);
        intent.putExtra(EXTRA_SOUND_ENABLED, soundEnabled);
        intent.putExtra(EXTRA_PRESET, safePreset);
        intent.putExtra(EXTRA_VOLUME, volume);
        intent.putExtra(EXTRA_VIBRATION_ENABLED, vibrationEnabled);
        intent.putExtra(EXTRA_REST_END_ENABLED, restEndEnabled);
        intent.putExtra(EXTRA_COUNTDOWN_ENABLED, countdownEnabled);
        intent.putExtra(EXTRA_TARGET_SECONDS, targetSeconds);
        intent.putExtra(EXTRA_ALERT_MODE, safeMode);
        intent.putExtra(EXTRA_ALERT_DURATION_SECONDS, alertDurationSeconds);
        intent.putExtra(EXTRA_STARTED_AS_FGS, true);

        try {
            ContextCompat.startForegroundService(appContext, intent);
        } catch (RuntimeException ignored) {
            // 极端情况下前台服务启动失败时，仍确保注册 AlarmManager 精确唤醒作为兜底。
            scheduleWakeAlarm(
                    appContext,
                    token,
                    endAtEpochMs,
                    safeName,
                    soundEnabled,
                    safePreset,
                    volume,
                    vibrationEnabled,
                    restEndEnabled,
                    countdownEnabled,
                    targetSeconds,
                    safeMode,
                    alertDurationSeconds);
        }
    }

    public static void stop(Context context) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        cancelVibration(appContext);
        if (!isAlerting()) {
            return;
        }
        Intent stopIntent = new Intent(appContext, RestAlertService.class);
        stopIntent.setAction(ACTION_STOP_ALERT);
        try {
            appContext.startService(stopIntent);
        } catch (RuntimeException ignored) {
            // 服务尚未启动或已被系统清理时忽略。
        }
    }

    public static void cancelAll(Context context) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        cancelScheduledAlarms(appContext);
        cancelVibration(appContext);
        NotificationManager manager = appContext.getSystemService(NotificationManager.class);
        if (manager != null) {
            manager.cancel(RestTimerReceiver.REST_NOTIFICATION_ID);
        }
        if (!isRunning()) {
            return;
        }
        Intent cancelIntent = new Intent(appContext, RestAlertService.class);
        cancelIntent.setAction(ACTION_CANCEL_ALL);
        try {
            appContext.startService(cancelIntent);
        } catch (RuntimeException ignored) {
            // 服务已被系统清理时忽略。
        }
    }

    public static void ensureNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context == null) {
            return;
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) {
            return;
        }
        NotificationChannel countdownChannel = new NotificationChannel(
                COUNTDOWN_CHANNEL_ID,
                context.getString(R.string.restCountdownChannelName),
                NotificationManager.IMPORTANCE_LOW);
        countdownChannel.setDescription(context.getString(R.string.restCountdownChannelDescription));
        countdownChannel.setSound(null, null);
        countdownChannel.enableVibration(false);
        countdownChannel.setShowBadge(false);
        countdownChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(countdownChannel);

        NotificationChannel alertChannel = new NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.restAlertChannelName),
                NotificationManager.IMPORTANCE_HIGH);
        alertChannel.setDescription(context.getString(R.string.restAlertChannelDescription));
        alertChannel.setSound(null, null);
        alertChannel.enableVibration(false);
        alertChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(alertChannel);
    }

    static void acquireTransitionWakeLock(Context context) {
        if (context == null) {
            return;
        }
        synchronized (TRANSITION_LOCK) {
            if (transitionWakeLock == null) {
                PowerManager powerManager = context.getApplicationContext()
                        .getSystemService(PowerManager.class);
                if (powerManager == null) {
                    return;
                }
                transitionWakeLock = powerManager.newWakeLock(
                        PowerManager.PARTIAL_WAKE_LOCK, "ji:rest_transition");
                transitionWakeLock.setReferenceCounted(false);
            }
            try {
                transitionWakeLock.acquire(TRANSITION_WAKELOCK_TIMEOUT_MS);
            } catch (RuntimeException ignored) {
                // 部分系统限制 WakeLock 时不影响主流程。
            }
        }
    }

    static void releaseTransitionWakeLock() {
        synchronized (TRANSITION_LOCK) {
            if (transitionWakeLock != null && transitionWakeLock.isHeld()) {
                try {
                    transitionWakeLock.release();
                } catch (RuntimeException ignored) {
                    // 忽略重复释放。
                }
            }
        }
    }

    static void scheduleWakeAlarm(
            Context context,
            long scheduleToken,
            long endAtEpochMs,
            String exerciseName,
            boolean soundEnabled,
            String preset,
            int volume,
            boolean vibrationEnabled,
            boolean restEndEnabled,
            boolean countdownEnabled,
            int targetSeconds,
            String alertMode,
            int alertDurationSeconds) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        cancelScheduledAlarms(appContext);
        long now = System.currentTimeMillis();
        long remainingMs = endAtEpochMs - now;
        if ((!soundEnabled && !vibrationEnabled)
                || (!restEndEnabled && !countdownEnabled)
                || remainingMs <= 0L) {
            return;
        }
        AlarmManager alarmManager = appContext.getSystemService(AlarmManager.class);
        if (alarmManager == null) {
            return;
        }
        boolean usePreWake = countdownEnabled && remainingMs > FINAL_WINDOW_MS;
        long wakeAtEpochMs = usePreWake ? (endAtEpochMs - PRE_WAKE_LEAD_MS) : endAtEpochMs;
        String action = usePreWake
                ? RestTimerReceiver.ACTION_REST_TIMER_WAKE
                : RestTimerReceiver.ACTION_REST_TIMER_EXPIRED;
        int requestCode = usePreWake ? REST_WAKE_ALARM_REQUEST_CODE : REST_ALARM_REQUEST_CODE;

        Intent intent = new Intent(appContext, RestTimerReceiver.class);
        intent.setAction(action);
        intent.putExtra(EXTRA_SCHEDULE_TOKEN, scheduleToken);
        intent.putExtra(EXTRA_END_AT_EPOCH_MS, endAtEpochMs);
        intent.putExtra(
                RestTimerReceiver.EXTRA_EXERCISE_NAME, exerciseName == null ? "" : exerciseName);
        intent.putExtra(EXTRA_SOUND_ENABLED, soundEnabled);
        intent.putExtra(EXTRA_PRESET, preset == null ? "CHIME" : preset);
        intent.putExtra(EXTRA_VOLUME, volume);
        intent.putExtra(EXTRA_VIBRATION_ENABLED, vibrationEnabled);
        intent.putExtra(EXTRA_REST_END_ENABLED, restEndEnabled);
        intent.putExtra(EXTRA_COUNTDOWN_ENABLED, countdownEnabled);
        intent.putExtra(EXTRA_TARGET_SECONDS, targetSeconds);
        intent.putExtra(EXTRA_ALERT_MODE, normalizeMode(alertMode));
        intent.putExtra(EXTRA_ALERT_DURATION_SECONDS, alertDurationSeconds);

        PendingIntent pendingIntent = PendingIntent.getBroadcast(
                appContext,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                || alarmManager.canScheduleExactAlarms();
        if (canExact) {
            try {
                PendingIntent showIntent = buildShowAppPendingIntent(appContext);
                alarmManager.setAlarmClock(
                        new AlarmManager.AlarmClockInfo(wakeAtEpochMs, showIntent), pendingIntent);
                return;
            } catch (SecurityException ignored) {
                // 部分设备限制 AlarmClock 时回退到精确休眠闹钟。
            }
            try {
                alarmManager.setExactAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP, wakeAtEpochMs, pendingIntent);
                return;
            } catch (SecurityException ignored) {
                // 回退到宽松唤醒闹钟。
            }
        }
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, wakeAtEpochMs, pendingIntent);
    }

    static void cancelScheduledAlarms(Context context) {
        if (context == null) {
            return;
        }
        Context appContext = context.getApplicationContext();
        AlarmManager alarmManager = appContext.getSystemService(AlarmManager.class);
        cancelSingleAlarm(
                appContext,
                alarmManager,
                RestTimerReceiver.ACTION_REST_TIMER_WAKE,
                REST_WAKE_ALARM_REQUEST_CODE);
        cancelSingleAlarm(
                appContext,
                alarmManager,
                RestTimerReceiver.ACTION_REST_TIMER_EXPIRED,
                REST_ALARM_REQUEST_CODE);
    }

    private static void cancelSingleAlarm(
            Context context, AlarmManager alarmManager, String action, int requestCode) {
        Intent intent = new Intent(context, RestTimerReceiver.class);
        intent.setAction(action);
        PendingIntent existing = PendingIntent.getBroadcast(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (existing == null) {
            return;
        }
        if (alarmManager != null) {
            alarmManager.cancel(existing);
        }
        existing.cancel();
    }

    private static PendingIntent buildShowAppPendingIntent(Context context) {
        Intent showIntent = new Intent(context, MainActivity.class);
        showIntent.setAction(Intent.ACTION_MAIN);
        showIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        showIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
                context,
                REST_ALARM_SHOW_REQUEST_CODE,
                showIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @SuppressWarnings("deprecation")
    public static void triggerVibration(Context context, long[] pattern) {
        if (context == null || pattern == null || pattern.length == 0) {
            return;
        }
        Vibrator vibrator = resolveVibrator(context);
        if (vibrator == null || !vibrator.hasVibrator()) {
            return;
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                VibrationAttributes attrs = new VibrationAttributes.Builder()
                        .setUsage(VibrationAttributes.USAGE_ALARM)
                        .build();
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1), attrs);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1), attrs);
            } else {
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                vibrator.vibrate(pattern, -1, attrs);
            }
        } catch (RuntimeException ignored) {
            // 部分系统省电模式限制震动时静默降级。
        }
    }

    public static void cancelVibration(Context context) {
        if (context == null) {
            return;
        }
        Vibrator vibrator = resolveVibrator(context);
        if (vibrator == null) {
            return;
        }
        try {
            vibrator.cancel();
        } catch (RuntimeException ignored) {
            // 忽略系统震动服务异常。
        }
    }

    @SuppressWarnings("deprecation")
    private static Vibrator resolveVibrator(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager manager = context.getSystemService(VibratorManager.class);
            return manager == null ? null : manager.getDefaultVibrator();
        }
        return context.getSystemService(Vibrator.class);
    }

    static boolean isHeadphoneOutputConnected(AudioManager audioManager) {
        if (audioManager == null) {
            return false;
        }
        try {
            AudioDeviceInfo[] outputs = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
            for (AudioDeviceInfo device : outputs) {
                int type = device.getType();
                if (type == AudioDeviceInfo.TYPE_WIRED_HEADSET
                        || type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES
                        || type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
                        || type == AudioDeviceInfo.TYPE_USB_DEVICE) {
                    return true;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                        && type == AudioDeviceInfo.TYPE_USB_HEADSET) {
                    return true;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                        && type == AudioDeviceInfo.TYPE_HEARING_AID) {
                    return true;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                        && type == AudioDeviceInfo.TYPE_BLE_HEADSET) {
                    return true;
                }
            }
        } catch (RuntimeException ignored) {
            return false;
        }
        return false;
    }

    static boolean isBluetoothHeadphoneConnected(AudioManager audioManager) {
        if (audioManager == null) {
            return false;
        }
        try {
            AudioDeviceInfo[] outputs = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
            for (AudioDeviceInfo device : outputs) {
                int type = device.getType();
                if (type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP) {
                    return true;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                        && type == AudioDeviceInfo.TYPE_BLE_HEADSET) {
                    return true;
                }
            }
        } catch (RuntimeException ignored) {
            return false;
        }
        return false;
    }

    static AudioAttributes buildAlertAudioAttributes(boolean headphoneOnly) {
        return new AudioAttributes.Builder()
                .setUsage(headphoneOnly ? AudioAttributes.USAGE_MEDIA : AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
    }

    static void playFallbackToneOnce(Context context, String preset, int volume) {
        if (context == null) {
            return;
        }
        AudioManager manager = context.getSystemService(AudioManager.class);
        boolean headphoneOnly = isHeadphoneOutputConnected(manager);
        boolean bluetooth = isBluetoothHeadphoneConnected(manager);
        short[] pcm = RestToneSynthesizer.synthesizeRestEnd(
                preset, volume, bluetooth ? BT_LEAD_IN_MS : 0, bluetooth ? BT_TAIL_MS : 0);
        if (pcm.length == 0) {
            return;
        }
        AudioAttributes attrs = buildAlertAudioAttributes(headphoneOnly);
        AudioFocusRequest request = null;
        AudioManager.OnAudioFocusChangeListener listener = focusChange -> {};
        if (manager != null) {
            request = requestFocusForManager(manager, attrs, headphoneOnly, listener);
        }
        AudioTrack track = null;
        try {
            track = createAndPlayTrack(pcm, attrs);
            if (track == null) {
                return;
            }
            long durationMs = Math.min(
                    2_200L, Math.max(400L, (pcm.length * 1_000L) / RestToneSynthesizer.SAMPLE_RATE + 150L));
            Thread.sleep(durationMs);
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException ignored) {
            // 兜底播放失败时静默忽略。
        } finally {
            if (track != null) {
                try {
                    track.stop();
                } catch (IllegalStateException ignored) {
                    // 忽略未播放或已停止。
                }
                track.release();
            }
            if (manager != null) {
                abandonFocusForManager(manager, request, listener);
            }
        }
    }

    @SuppressWarnings("deprecation")
    private static AudioFocusRequest requestFocusForManager(
            AudioManager manager,
            AudioAttributes attrs,
            boolean headphoneOnly,
            AudioManager.OnAudioFocusChangeListener legacyListener) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioFocusRequest request = new AudioFocusRequest.Builder(
                        AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(attrs)
                        .build();
                manager.requestAudioFocus(request);
                return request;
            }
            manager.requestAudioFocus(
                    legacyListener,
                    headphoneOnly ? AudioManager.STREAM_MUSIC : AudioManager.STREAM_ALARM,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
        } catch (RuntimeException ignored) {
            // 忽略焦点请求异常。
        }
        return null;
    }

    @SuppressWarnings("deprecation")
    private static void abandonFocusForManager(
            AudioManager manager,
            AudioFocusRequest request,
            AudioManager.OnAudioFocusChangeListener legacyListener) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && request != null) {
                manager.abandonAudioFocusRequest(request);
            } else {
                manager.abandonAudioFocus(legacyListener);
            }
        } catch (RuntimeException ignored) {
            // 忽略焦点释放异常。
        }
    }

    private static AudioTrack createAndPlayTrack(short[] pcm, AudioAttributes attrs) {
        int minBytes = AudioTrack.getMinBufferSize(
                RestToneSynthesizer.SAMPLE_RATE,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT);
        short[] samples = pcm;
        int minSamples = minBytes > 0 ? (minBytes + 1) / 2 : 0;
        if (minSamples > samples.length) {
            samples = Arrays.copyOf(pcm, minSamples);
        }
        AudioFormat format = new AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(RestToneSynthesizer.SAMPLE_RATE)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build();
        AudioTrack track = new AudioTrack.Builder()
                .setAudioAttributes(attrs)
                .setAudioFormat(format)
                .setBufferSizeInBytes(samples.length * 2)
                .setTransferMode(AudioTrack.MODE_STATIC)
                .build();
        if (track.getState() != AudioTrack.STATE_INITIALIZED) {
            track.release();
            return null;
        }
        track.write(samples, 0, samples.length);
        track.play();
        return track;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (ACTION_STOP_ALERT.equals(action)) {
            releaseTransitionWakeLock();
            dismissAndStop();
            return START_NOT_STICKY;
        }
        if (ACTION_CANCEL_ALL.equals(action)) {
            releaseTransitionWakeLock();
            cancelAndStopService();
            return START_NOT_STICKY;
        }

        ensureNotificationChannel(this);

        if (ACTION_START_COUNTDOWN.equals(action)) {
            handleStartCountdown(intent);
            return START_NOT_STICKY;
        }

        if (ACTION_WAKE_FINISH.equals(action) || ACTION_START_ALERT.equals(action)) {
            handleWakeOrStartAlert(intent);
            return START_NOT_STICKY;
        }

        releaseTransitionWakeLock();
        return START_NOT_STICKY;
    }

    private void handleStartCountdown(Intent intent) {
        long token = intent.getLongExtra(EXTRA_SCHEDULE_TOKEN, SCHEDULE_SEQ.incrementAndGet());
        long endAtEpochMs = intent.getLongExtra(EXTRA_END_AT_EPOCH_MS, 0L);
        String rawName = intent.getStringExtra(EXTRA_EXERCISE_NAME);
        String exerciseName = rawName == null ? "" : rawName.trim();
        boolean nextSound = intent.getBooleanExtra(EXTRA_SOUND_ENABLED, true);
        String preset = intent.getStringExtra(EXTRA_PRESET);
        int volume = intent.getIntExtra(EXTRA_VOLUME, 75);
        boolean nextVibration = intent.getBooleanExtra(EXTRA_VIBRATION_ENABLED, true);
        boolean nextRestEnd = intent.getBooleanExtra(EXTRA_REST_END_ENABLED, true);
        boolean nextCountdown = intent.getBooleanExtra(EXTRA_COUNTDOWN_ENABLED, false);
        int nextTargetSeconds = intent.getIntExtra(EXTRA_TARGET_SECONDS, 0);
        String nextMode = normalizeMode(intent.getStringExtra(EXTRA_ALERT_MODE));
        int durationSeconds = intent.getIntExtra(EXTRA_ALERT_DURATION_SECONDS, 15);

        if ((!nextSound && !nextVibration)
                || (!nextRestEnd && !nextCountdown)
                || endAtEpochMs <= System.currentTimeMillis()) {
            releaseTransitionWakeLock();
            cancelAndStopService();
            return;
        }

        Notification countdownNotification = buildCountdownNotification(exerciseName, endAtEpochMs);
        boolean fgStarted = startForegroundCompat(countdownNotification);
        if (!fgStarted) {
            // 极端系统限制无法进入前台服务时，依然注册精确闹钟保障后台提醒。
            scheduleWakeAlarm(
                    this,
                    token,
                    endAtEpochMs,
                    exerciseName,
                    nextSound,
                    preset,
                    volume,
                    nextVibration,
                    nextRestEnd,
                    nextCountdown,
                    nextTargetSeconds,
                    nextMode,
                    durationSeconds);
            releaseTransitionWakeLock();
            if (!isRunning()) {
                stopSelf();
            }
            return;
        }

        boolean notifyOff = false;
        synchronized (stateLock) {
            if (token > 0L && token < currentScheduleToken) {
                releaseTransitionWakeLock();
                return;
            }
            notifyOff = resetRuntimeStateLocked();
            applyScheduleParamsLocked(
                    token,
                    endAtEpochMs,
                    exerciseName,
                    nextSound,
                    preset,
                    volume,
                    nextVibration,
                    nextRestEnd,
                    nextCountdown,
                    nextTargetSeconds,
                    nextMode,
                    durationSeconds);
            ensureAudioHandler();

            long remainingMs = endAtEpochMs - System.currentTimeMillis();
            if (remainingMs <= 0L) {
                enterAlertingLocked(token);
            } else if (remainingMs <= FINAL_WINDOW_MS) {
                enterFinalSecondsLocked(token, remainingMs);
            } else {
                currentPhase = Phase.COUNTDOWN;
                stopped = false;
                releaseWakeLock();
                scheduleWakeAlarm(
                        this,
                        token,
                        endAtEpochMs,
                        exerciseName,
                        nextSound,
                        currentPreset,
                        currentVolume,
                        nextVibration,
                        nextRestEnd,
                        nextCountdown,
                        nextTargetSeconds,
                        nextMode,
                        durationSeconds);
                long wakeDelayMs = Math.max(
                        0L,
                        (nextCountdown ? endAtEpochMs - PRE_WAKE_LEAD_MS : endAtEpochMs)
                                - System.currentTimeMillis());
                audioHandler.postDelayed(() -> handleScheduledWake(token), wakeDelayMs);
            }
        }
        releaseTransitionWakeLock();
        if (notifyOff) {
            notifyAlertState(false);
        }
    }

    private void handleWakeOrStartAlert(Intent intent) {
        long intentToken = intent.getLongExtra(EXTRA_SCHEDULE_TOKEN, 0L);
        long intentEndAt = intent.getLongExtra(EXTRA_END_AT_EPOCH_MS, 0L);
        String rawName = intent.getStringExtra(EXTRA_EXERCISE_NAME);
        String exerciseName = rawName == null ? "" : rawName.trim();
        boolean nextSound = intent.getBooleanExtra(EXTRA_SOUND_ENABLED, true);
        String preset = intent.getStringExtra(EXTRA_PRESET);
        int volume = intent.getIntExtra(EXTRA_VOLUME, 75);
        boolean nextVibration = intent.getBooleanExtra(EXTRA_VIBRATION_ENABLED, true);
        boolean nextRestEnd = intent.getBooleanExtra(EXTRA_REST_END_ENABLED, true);
        boolean nextCountdown = intent.getBooleanExtra(EXTRA_COUNTDOWN_ENABLED, false);
        int nextTargetSeconds = intent.getIntExtra(EXTRA_TARGET_SECONDS, 0);
        String nextMode = normalizeMode(intent.getStringExtra(EXTRA_ALERT_MODE));
        int durationSeconds = intent.getIntExtra(EXTRA_ALERT_DURATION_SECONDS, 15);
        boolean startedAsFgs = intent.getBooleanExtra(EXTRA_STARTED_AS_FGS, false);

        if (!nextSound && !nextVibration) {
            releaseTransitionWakeLock();
            if (!isRunning()) {
                stopSelf();
            }
            return;
        }

        if (startedAsFgs || currentPhase == Phase.IDLE) {
            Notification initialNotification = intentEndAt > System.currentTimeMillis()
                    ? buildCountdownNotification(exerciseName, intentEndAt)
                    : buildAlertNotification(exerciseName, !"ONCE".equals(nextMode));
            if (!startForegroundCompat(initialNotification) && currentPhase == Phase.IDLE) {
                releaseTransitionWakeLock();
                if (nextVibration) {
                    triggerVibration(this, REST_VIBRATION_PATTERN);
                }
                if (nextSound && nextRestEnd) {
                    ensureAudioHandler();
                    audioHandler.post(() -> playFallbackToneOnce(this, preset, volume));
                }
                stopSelf();
                return;
            }
        }

        boolean notifyOff = false;
        synchronized (stateLock) {
            if (intentToken > 0L) {
                if (intentToken == alertedScheduleToken) {
                    releaseTransitionWakeLock();
                    return;
                }
                if (currentScheduleToken > 0L && intentToken < currentScheduleToken) {
                    releaseTransitionWakeLock();
                    return;
                }
            }
            if (currentPhase == Phase.ALERTING && intentToken == currentScheduleToken) {
                releaseTransitionWakeLock();
                return;
            }
            if (currentPhase == Phase.FINAL_SECONDS
                    && intentToken > 0L
                    && intentToken == currentScheduleToken) {
                releaseTransitionWakeLock();
                return;
            }

            long effectiveToken = intentToken > 0L ? intentToken : SCHEDULE_SEQ.incrementAndGet();
            long effectiveEndAt = intentEndAt > 0L ? intentEndAt : System.currentTimeMillis();
            notifyOff = resetRuntimeStateLocked();
            applyScheduleParamsLocked(
                    effectiveToken,
                    effectiveEndAt,
                    exerciseName,
                    nextSound,
                    preset,
                    volume,
                    nextVibration,
                    nextRestEnd,
                    nextCountdown,
                    nextTargetSeconds,
                    nextMode,
                    durationSeconds);
            ensureAudioHandler();

            long remainingMs = effectiveEndAt - System.currentTimeMillis();
            if (ACTION_WAKE_FINISH.equals(intent.getAction()) && remainingMs > 250L) {
                enterFinalSecondsLocked(effectiveToken, remainingMs);
            } else {
                enterAlertingLocked(effectiveToken);
            }
        }
        releaseTransitionWakeLock();
        if (notifyOff) {
            notifyAlertState(false);
        }
    }

    private void handleScheduledWake(long token) {
        synchronized (stateLock) {
            if (stopped || token != currentScheduleToken || currentPhase != Phase.COUNTDOWN) {
                return;
            }
            long remainingMs = currentEndAtEpochMs - System.currentTimeMillis();
            if (remainingMs <= 150L) {
                enterAlertingLocked(token);
            } else {
                enterFinalSecondsLocked(token, remainingMs);
            }
        }
    }

    private void applyScheduleParamsLocked(
            long token,
            long endAtEpochMs,
            String exerciseName,
            boolean nextSound,
            String preset,
            int volume,
            boolean nextVibration,
            boolean nextRestEnd,
            boolean nextCountdown,
            int nextTargetSeconds,
            String nextMode,
            int durationSeconds) {
        currentScheduleToken = token;
        currentEndAtEpochMs = endAtEpochMs;
        currentExerciseName = exerciseName == null ? "" : exerciseName;
        soundEnabled = nextSound;
        currentPreset = preset == null ? "CHIME" : preset;
        currentVolume = volume;
        vibrationEnabled = nextVibration;
        restEndEnabled = nextRestEnd;
        countdownEnabled = nextCountdown;
        targetSeconds = nextTargetSeconds;
        alertMode = normalizeMode(nextMode);
        if ("ONCE".equals(alertMode)) {
            maxAlertDurationMs = ONCE_HOLD_MS;
        } else if (durationSeconds <= 0) {
            maxAlertDurationMs = MAX_UNBOUNDED_DURATION_MS;
        } else {
            int clamped = Math.max(5, Math.min(120, durationSeconds));
            maxAlertDurationMs = clamped * 1_000L;
        }
    }

    private void enterFinalSecondsLocked(long token, long remainingMs) {
        currentPhase = Phase.FINAL_SECONDS;
        stopped = false;
        acquireWakeLock(remainingMs + maxAlertDurationMs + 8_000L);
        registerAudioRoutingObserversLocked();

        long nowElapsed = SystemClock.elapsedRealtime();
        long endAtElapsed = nowElapsed + Math.max(0L, remainingMs);

        if (countdownEnabled) {
            boolean bluetoothNow = isBluetoothHeadphoneConnected(resolveAudioManager());
            int leadInMs = bluetoothNow ? BT_LEAD_IN_MS : 0;
            for (int sec = 3; sec >= 1; sec--) {
                if (targetSeconds > 0 && targetSeconds < sec) {
                    continue;
                }
                long tickElapsed = endAtElapsed - sec * 1_000L;
                if (tickElapsed < nowElapsed - 400L) {
                    continue;
                }
                final int finalSec = sec;
                long audioDelayMs = Math.max(0L, tickElapsed - leadInMs - nowElapsed);
                long vibDelayMs = Math.max(0L, tickElapsed - nowElapsed);
                if (soundEnabled) {
                    audioHandler.postDelayed(
                            () -> playCountdownAudio(token, finalSec), audioDelayMs);
                }
                if (vibrationEnabled) {
                    audioHandler.postDelayed(
                            () -> playCountdownVibration(token), vibDelayMs);
                }
            }
        }

        long finishDelayMs = Math.max(0L, endAtElapsed - nowElapsed);
        audioHandler.postDelayed(() -> enterAlertingPhase(token), finishDelayMs);
    }

    private void playCountdownAudio(long token, int countdownSecond) {
        synchronized (stateLock) {
            if (stopped || token != currentScheduleToken || currentPhase != Phase.FINAL_SECONDS) {
                return;
            }
            if (!soundEnabled) {
                return;
            }
            AudioManager manager = resolveAudioManager();
            boolean headphoneOnly = isHeadphoneOutputConnected(manager);
            boolean bluetooth = isBluetoothHeadphoneConnected(manager);
            short[] pcm = RestToneSynthesizer.synthesizeCountdown(
                    currentPreset,
                    currentVolume,
                    countdownSecond,
                    bluetooth ? BT_LEAD_IN_MS : 0,
                    bluetooth ? BT_TAIL_MS : 0);
            if (pcm.length > 0) {
                ensureAudioFocusLocked(headphoneOnly);
                playPcmBufferLocked(pcm, headphoneOnly);
            }
        }
    }

    private void playCountdownVibration(long token) {
        synchronized (stateLock) {
            if (stopped || token != currentScheduleToken || currentPhase != Phase.FINAL_SECONDS) {
                return;
            }
            if (vibrationEnabled) {
                triggerVibration(this, COUNTDOWN_VIBRATION_PATTERN);
            }
        }
    }

    private void enterAlertingPhase(long token) {
        boolean shouldNotifyLoop = false;
        synchronized (stateLock) {
            if (stopped || token != currentScheduleToken) {
                return;
            }
            shouldNotifyLoop = enterAlertingLocked(token);
        }
        if (shouldNotifyLoop) {
            notifyAlertState(true);
        }
    }

    private boolean enterAlertingLocked(long token) {
        if (token > 0L && token == alertedScheduleToken) {
            return false;
        }
        alertedScheduleToken = token;
        cancelScheduledAlarms(this);

        if (!restEndEnabled) {
            currentPhase = Phase.FINAL_SECONDS;
            stopped = false;
            audioHandler.postDelayed(this::finishCountdownOnly, 700L);
            return false;
        }

        currentPhase = Phase.ALERTING;
        stopped = false;
        alertingStartedElapsedMs = SystemClock.elapsedRealtime();
        alertingInForeground = MainActivity.isWorkoutForegroundVisible() && isScreenInteractive();
        boolean looping = !"ONCE".equals(alertMode);

        acquireWakeLock(maxAlertDurationMs + 5_000L);
        registerAudioRoutingObserversLocked();

        Notification notification = alertingInForeground
                ? buildQuietForegroundAlertNotification(currentExerciseName)
                : buildAlertNotification(currentExerciseName, looping);
        updateNotification(notification);

        boolean notifyLoop = false;
        if (looping) {
            setupHardwareKeyDismissal();
            notifiedAlertState = true;
            notifyLoop = true;
        }

        pulseRunnable.run();
        if (audioHandler != null) {
            audioHandler.postDelayed(autoStopRunnable, maxAlertDurationMs);
        }
        return notifyLoop;
    }

    private void finishCountdownOnly() {
        synchronized (stateLock) {
            if (stopped || currentPhase == Phase.ALERTING) {
                return;
            }
            stopped = true;
            currentPhase = Phase.IDLE;
            resetRuntimeStateLocked();
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) {
            manager.cancel(RestTimerReceiver.REST_NOTIFICATION_ID);
        }
        stopSelf();
    }

    private void playRestEndPulseLocked() {
        if (stopped || currentPhase != Phase.ALERTING) {
            return;
        }
        if (soundEnabled) {
            AudioManager manager = resolveAudioManager();
            boolean headphoneOnly = isHeadphoneOutputConnected(manager);
            boolean bluetooth = isBluetoothHeadphoneConnected(manager);
            short[] pcm = RestToneSynthesizer.synthesizeRestEnd(
                    currentPreset,
                    currentVolume,
                    bluetooth ? BT_LEAD_IN_MS : 0,
                    bluetooth ? BT_TAIL_MS : 0);
            if (pcm.length > 0) {
                ensureAudioFocusLocked(headphoneOnly);
                playPcmBufferLocked(pcm, headphoneOnly);
            }
        }
        if (vibrationEnabled) {
            triggerVibration(this, REST_VIBRATION_PATTERN);
        }
    }

    private boolean startForegroundCompat(Notification notification) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                        RestTimerReceiver.REST_NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(RestTimerReceiver.REST_NOTIFICATION_ID, notification);
            }
            return true;
        } catch (RuntimeException ignored) {
            return false;
        }
    }

    private void updateNotification(Notification notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) {
            try {
                manager.notify(RestTimerReceiver.REST_NOTIFICATION_ID, notification);
            } catch (RuntimeException ignored) {
                // 忽略通知权限异常。
            }
        }
    }

    private Notification buildCountdownNotification(String exerciseName, long endAtEpochMs) {
        String title = exerciseName.isEmpty()
                ? getString(R.string.restCountdownNotificationTitleDefault)
                : getString(R.string.restCountdownNotificationTitle, exerciseName);
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setAction(Intent.ACTION_MAIN);
        launchIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                this,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        return new NotificationCompat.Builder(this, COUNTDOWN_CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_ji)
                .setColor(ContextCompat.getColor(this, R.color.brandPrimary))
                .setContentTitle(title)
                .setContentText(getString(R.string.restCountdownNotificationBody))
                .setWhen(endAtEpochMs)
                .setShowWhen(true)
                .setUsesChronometer(true)
                .setChronometerCountDown(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setSilent(true)
                .setOnlyAlertOnce(true)
                .setOngoing(true)
                .setContentIntent(contentIntent)
                .build();
    }

    private Notification buildQuietForegroundAlertNotification(String exerciseName) {
        String title = exerciseName.isEmpty()
                ? getString(R.string.restTimerNotificationTitleDefault)
                : getString(R.string.restTimerNotificationTitle, exerciseName);
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setAction(Intent.ACTION_MAIN);
        launchIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        launchIntent.putExtra(MainActivity.EXTRA_DISMISS_ALERT, true);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                this,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        return new NotificationCompat.Builder(this, COUNTDOWN_CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_ji)
                .setColor(ContextCompat.getColor(this, R.color.brandPrimary))
                .setContentTitle(title)
                .setContentText(getString(R.string.restTimerNotificationBody))
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setSilent(true)
                .setOnlyAlertOnce(true)
                .setOngoing(true)
                .setContentIntent(contentIntent)
                .build();
    }

    private Notification buildAlertNotification(String exerciseName, boolean looping) {
        String title = exerciseName.isEmpty()
                ? getString(R.string.restTimerNotificationTitleDefault)
                : getString(R.string.restTimerNotificationTitle, exerciseName);
        String body = looping
                ? getString(R.string.restTimerNotificationBodyLoop)
                : getString(R.string.restTimerNotificationBody);

        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setAction(Intent.ACTION_MAIN);
        launchIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        launchIntent.putExtra(MainActivity.EXTRA_DISMISS_ALERT, true);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                this,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent dismissIntent = new Intent(this, RestTimerReceiver.class);
        dismissIntent.setAction(RestTimerReceiver.ACTION_DISMISS_REST_ALERT);
        PendingIntent dismissPendingIntent = PendingIntent.getBroadcast(
                this,
                RestTimerReceiver.DISMISS_REQUEST_CODE,
                dismissIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_ji)
                .setColor(ContextCompat.getColor(this, R.color.brandPrimary))
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setSilent(true)
                .setOngoing(looping)
                .setAutoCancel(!looping)
                .setContentIntent(contentIntent)
                .setDeleteIntent(dismissPendingIntent)
                .addAction(0, getString(R.string.restTimerDismissAction), dismissPendingIntent)
                .build();
    }

    private static String normalizeMode(String rawMode) {
        if ("LOOP".equals(rawMode) || "INTERVAL".equals(rawMode)) {
            return rawMode;
        }
        return "ONCE";
    }

    private boolean isScreenInteractive() {
        PowerManager powerManager = getSystemService(PowerManager.class);
        return powerManager == null || powerManager.isInteractive();
    }

    private AudioManager resolveAudioManager() {
        if (audioManager == null) {
            audioManager = getSystemService(AudioManager.class);
        }
        return audioManager;
    }

    private void ensureAudioHandler() {
        if (audioThread == null) {
            audioThread = new HandlerThread("JiRestAlertAudio");
            audioThread.start();
            audioHandler = new Handler(audioThread.getLooper());
        }
    }

    private void playPcmBufferLocked(short[] pcm, boolean headphoneOnly) {
        releaseActiveTrackLocked();
        try {
            AudioAttributes attrs = buildAlertAudioAttributes(headphoneOnly);
            AudioTrack track = createAndPlayTrack(pcm, attrs);
            if (track != null) {
                activeTrack = track;
                activeTrackHeadphoneOnly = headphoneOnly;
            }
        } catch (RuntimeException ignored) {
            releaseActiveTrackLocked();
        }
    }

    private void releaseActiveTrackLocked() {
        AudioTrack track = activeTrack;
        activeTrack = null;
        if (track != null) {
            try {
                track.stop();
            } catch (IllegalStateException ignored) {
                // 未播放或已停止时忽略。
            }
            track.release();
        }
    }

    private void ensureAudioFocusLocked(boolean headphoneOnly) {
        AudioManager manager = resolveAudioManager();
        if (manager == null) {
            return;
        }
        if (audioFocusHeld && focusHeadphoneOnly == headphoneOnly) {
            return;
        }
        if (audioFocusHeld) {
            abandonAudioFocusLocked();
        }
        AudioAttributes attrs = buildAlertAudioAttributes(headphoneOnly);
        focusRequest = requestFocusForManager(manager, attrs, headphoneOnly, legacyFocusListener);
        audioFocusHeld = true;
        focusHeadphoneOnly = headphoneOnly;
    }

    private void abandonAudioFocusLocked() {
        if (!audioFocusHeld) {
            return;
        }
        AudioManager manager = resolveAudioManager();
        if (manager != null) {
            abandonFocusForManager(manager, focusRequest, legacyFocusListener);
        }
        focusRequest = null;
        audioFocusHeld = false;
    }

    private void registerAudioRoutingObserversLocked() {
        AudioManager manager = resolveAudioManager();
        if (manager != null && !deviceCallbackRegistered) {
            audioDeviceCallback = new AudioDeviceCallback() {
                @Override
                public void onAudioDevicesAdded(AudioDeviceInfo[] addedDevices) {
                    synchronized (stateLock) {
                        if (activeTrack != null
                                && !activeTrackHeadphoneOnly
                                && isHeadphoneOutputConnected(resolveAudioManager())) {
                            // 播放外放途中刚连上耳机时立即停外放，后续脉冲切回仅耳机路线。
                            releaseActiveTrackLocked();
                        }
                    }
                }

                @Override
                public void onAudioDevicesRemoved(AudioDeviceInfo[] removedDevices) {
                    synchronized (stateLock) {
                        if (activeTrack != null
                                && activeTrackHeadphoneOnly
                                && !isHeadphoneOutputConnected(resolveAudioManager())) {
                            releaseActiveTrackLocked();
                        }
                    }
                }
            };
            try {
                manager.registerAudioDeviceCallback(audioDeviceCallback, audioHandler);
                deviceCallbackRegistered = true;
            } catch (RuntimeException ignored) {
                audioDeviceCallback = null;
            }
        }
        if (!noisyReceiverRegistered) {
            noisyReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (intent != null
                            && AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                        synchronized (stateLock) {
                            if (activeTrack != null && activeTrackHeadphoneOnly) {
                                releaseActiveTrackLocked();
                            }
                        }
                    }
                }
            };
            IntentFilter filter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
            ContextCompat.registerReceiver(
                    this, noisyReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
            noisyReceiverRegistered = true;
        }
    }

    private void unregisterAudioRoutingObserversLocked() {
        if (deviceCallbackRegistered && audioDeviceCallback != null) {
            AudioManager manager = resolveAudioManager();
            if (manager != null) {
                try {
                    manager.unregisterAudioDeviceCallback(audioDeviceCallback);
                } catch (RuntimeException ignored) {
                    // 忽略注销异常。
                }
            }
            audioDeviceCallback = null;
            deviceCallbackRegistered = false;
        }
        if (noisyReceiverRegistered && noisyReceiver != null) {
            try {
                unregisterReceiver(noisyReceiver);
            } catch (IllegalArgumentException ignored) {
                // 未注册或已注销时忽略。
            }
            noisyReceiver = null;
            noisyReceiverRegistered = false;
        }
    }

    private void acquireWakeLock(long timeoutMs) {
        PowerManager powerManager = getSystemService(PowerManager.class);
        if (powerManager == null) {
            return;
        }
        if (wakeLock == null) {
            wakeLock = powerManager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ji:rest_alert");
            wakeLock.setReferenceCounted(false);
        }
        try {
            wakeLock.acquire(timeoutMs);
        } catch (RuntimeException ignored) {
            // 部分系统限制 WakeLock 时不影响主流程。
        }
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (RuntimeException ignored) {
                // 忽略重复释放。
            }
        }
    }

    private void setupHardwareKeyDismissal() {
        if (mediaSession == null) {
            mediaSession = new MediaSession(this, "JiRestAlertSession");
            VolumeProvider volumeProvider =
                    new VolumeProvider(VolumeProvider.VOLUME_CONTROL_RELATIVE, 100, 50) {
                        @Override
                        public void onAdjustVolume(int direction) {
                            if (direction != 0
                                    && SystemClock.elapsedRealtime() - alertingStartedElapsedMs
                                            > HARDWARE_KEY_GUARD_MS) {
                                dismissAndStop();
                            }
                        }
                    };
            mediaSession.setPlaybackToRemote(volumeProvider);
            mediaSession.setPlaybackState(new PlaybackState.Builder()
                    .setState(PlaybackState.STATE_PLAYING, 0L, 1.0f)
                    .setActions(PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP)
                    .build());
            mediaSession.setCallback(new MediaSession.Callback() {
                @Override
                public boolean onMediaButtonEvent(Intent mediaButtonIntent) {
                    KeyEvent keyEvent = mediaButtonIntent == null
                            ? null
                            : IntentCompat.getParcelableExtra(
                                    mediaButtonIntent, Intent.EXTRA_KEY_EVENT, KeyEvent.class);
                    if (keyEvent != null && keyEvent.getAction() == KeyEvent.ACTION_DOWN) {
                        int code = keyEvent.getKeyCode();
                        if (code == KeyEvent.KEYCODE_HEADSETHOOK
                                || code == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE
                                || code == KeyEvent.KEYCODE_MEDIA_STOP
                                || code == KeyEvent.KEYCODE_VOLUME_UP
                                || code == KeyEvent.KEYCODE_VOLUME_DOWN) {
                            dismissAndStop();
                            return true;
                        }
                    }
                    return super.onMediaButtonEvent(mediaButtonIntent);
                }

                @Override
                public void onPause() {
                    dismissAndStop();
                }

                @Override
                public void onStop() {
                    dismissAndStop();
                }
            });
            mediaSession.setActive(true);
        }

        if (!hardwareKeyReceiverRegistered) {
            hardwareKeyReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (intent == null) {
                        return;
                    }
                    String action = intent.getAction();
                    if (Intent.ACTION_SCREEN_OFF.equals(action)) {
                        dismissAndStop();
                    } else if (ACTION_VOLUME_CHANGED.equals(action)
                            && SystemClock.elapsedRealtime() - alertingStartedElapsedMs
                                    > HARDWARE_KEY_GUARD_MS) {
                        dismissAndStop();
                    }
                }
            };
            IntentFilter filter = new IntentFilter();
            filter.addAction(Intent.ACTION_SCREEN_OFF);
            filter.addAction(ACTION_VOLUME_CHANGED);
            ContextCompat.registerReceiver(
                    this, hardwareKeyReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
            hardwareKeyReceiverRegistered = true;
        }
    }

    private void teardownHardwareKeyDismissalLocked() {
        if (hardwareKeyReceiverRegistered && hardwareKeyReceiver != null) {
            try {
                unregisterReceiver(hardwareKeyReceiver);
            } catch (IllegalArgumentException ignored) {
                // 未注册或已注销时忽略。
            }
            hardwareKeyReceiverRegistered = false;
            hardwareKeyReceiver = null;
        }
        if (mediaSession != null) {
            try {
                mediaSession.setActive(false);
                mediaSession.release();
            } catch (RuntimeException ignored) {
                // 忽略重复释放。
            }
            mediaSession = null;
        }
    }

    private boolean resetRuntimeStateLocked() {
        if (audioHandler != null) {
            audioHandler.removeCallbacksAndMessages(null);
        }
        releaseActiveTrackLocked();
        cancelVibration(this);
        abandonAudioFocusLocked();
        unregisterAudioRoutingObserversLocked();
        teardownHardwareKeyDismissalLocked();
        releaseWakeLock();
        boolean wasNotified = notifiedAlertState;
        notifiedAlertState = false;
        return wasNotified;
    }

    private void finishAfterTimeout() {
        String finishedName;
        boolean wasLooping;
        boolean wasInForeground;
        boolean notifyOff;
        synchronized (stateLock) {
            if (stopped || currentPhase != Phase.ALERTING) {
                return;
            }
            stopped = true;
            currentPhase = Phase.IDLE;
            finishedName = currentExerciseName;
            wasLooping = "LOOP".equals(alertMode) || "INTERVAL".equals(alertMode);
            wasInForeground = alertingInForeground;
            notifyOff = resetRuntimeStateLocked();
        }
        if (notifyOff) {
            notifyAlertState(false);
        }
        if (wasInForeground) {
            stopForeground(STOP_FOREGROUND_REMOVE);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.cancel(RestTimerReceiver.REST_NOTIFICATION_ID);
            }
        } else {
            stopForeground(STOP_FOREGROUND_DETACH);
            if (wasLooping) {
                updateNotification(buildAlertNotification(finishedName, false));
            }
        }
        stopSelf();
    }

    private void dismissAndStop() {
        boolean notifyOff;
        synchronized (stateLock) {
            if (stopped && currentPhase == Phase.IDLE) {
                return;
            }
            stopped = true;
            currentPhase = Phase.IDLE;
            notifyOff = resetRuntimeStateLocked();
        }
        if (notifyOff) {
            notifyAlertState(false);
        }
        cancelScheduledAlarms(this);
        stopForeground(STOP_FOREGROUND_REMOVE);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) {
            manager.cancel(RestTimerReceiver.REST_NOTIFICATION_ID);
        }
        stopSelf();
    }

    private void cancelAndStopService() {
        boolean notifyOff;
        synchronized (stateLock) {
            stopped = true;
            currentPhase = Phase.IDLE;
            notifyOff = resetRuntimeStateLocked();
        }
        if (notifyOff) {
            notifyAlertState(false);
        }
        cancelScheduledAlarms(this);
        stopForeground(STOP_FOREGROUND_REMOVE);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) {
            manager.cancel(RestTimerReceiver.REST_NOTIFICATION_ID);
        }
        stopSelf();
    }

    private static void notifyAlertState(boolean alerting) {
        AlertStateListener listener = alertStateListener;
        if (listener != null) {
            listener.onAlertStateChanged(alerting);
        }
    }

    @Override
    public void onDestroy() {
        boolean notifyOff;
        synchronized (stateLock) {
            stopped = true;
            currentPhase = Phase.IDLE;
            notifyOff = resetRuntimeStateLocked();
            if (audioThread != null) {
                audioThread.quitSafely();
                audioThread = null;
                audioHandler = null;
            }
        }
        if (notifyOff) {
            notifyAlertState(false);
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
