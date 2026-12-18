package app.ji.training;

import android.Manifest;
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
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.KeyEvent;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.IntentCompat;

/**
 * 后台/锁屏组间休息提醒前台服务：按用户所选音色、音量、震动与循环策略播报，并监听手机快捷键停止。
 */
public class RestAlertService extends Service {

    public static final String CHANNEL_ID = "ji_rest_alert_v2";
    public static final String ACTION_START_ALERT = "app.ji.training.ACTION_START_ALERT";
    public static final String ACTION_STOP_ALERT = "app.ji.training.ACTION_STOP_ALERT";

    public static final String EXTRA_EXERCISE_NAME = "exercise_name";
    public static final String EXTRA_SOUND_ENABLED = "sound_enabled";
    public static final String EXTRA_PRESET = "preset";
    public static final String EXTRA_VOLUME = "volume";
    public static final String EXTRA_VIBRATION_ENABLED = "vibration_enabled";
    public static final String EXTRA_ALERT_MODE = "alert_mode";
    public static final String EXTRA_ALERT_DURATION_SECONDS = "alert_duration_seconds";

    private static final String ACTION_VOLUME_CHANGED = "android.media.VOLUME_CHANGED_ACTION";
    private static final long[] REST_VIBRATION_PATTERN = {0L, 220L, 100L, 220L};
    private static final long MAX_UNBOUNDED_DURATION_MS = 180_000L;
    private static final long ONCE_HOLD_MS = 1_400L;

    private static volatile boolean active;

    private HandlerThread audioThread;
    private Handler audioHandler;
    private AudioTrack activeTrack;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private final AudioManager.OnAudioFocusChangeListener legacyFocusListener = focusChange -> {};
    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock;
    private BroadcastReceiver hardwareKeyReceiver;
    private boolean receiverRegistered;

    private final Object stateLock = new Object();
    private short[] pcmBuffer;
    private String currentExerciseName = "";
    private boolean soundEnabled;
    private boolean vibrationEnabled;
    private String alertMode = "ONCE";
    private long startedElapsedMs;
    private boolean stopped;

    private final Runnable pulseRunnable = new Runnable() {
        @Override
        public void run() {
            if (stopped) {
                return;
            }
            playSinglePulse();
            long periodMs = "LOOP".equals(alertMode) ? 1_500L : 5_000L;
            if (("LOOP".equals(alertMode) || "INTERVAL".equals(alertMode)) && audioHandler != null) {
                audioHandler.postDelayed(this, periodMs);
            }
        }
    };

    private final Runnable autoStopRunnable = this::finishAfterTimeout;

    public static boolean isActive() {
        return active;
    }

    public static void stop(Context context) {
        if (context == null) {
            return;
        }
        cancelVibration(context);
        if (!active) {
            return;
        }
        Intent stopIntent = new Intent(context, RestAlertService.class);
        stopIntent.setAction(ACTION_STOP_ALERT);
        try {
            context.startService(stopIntent);
        } catch (RuntimeException ignored) {
            // 服务尚未启动或已被系统清理时忽略。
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
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.restAlertChannelName),
                NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(context.getString(R.string.restAlertChannelDescription));
        channel.setSound(null, null);
        channel.enableVibration(false);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(channel);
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
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1));
            } else {
                vibrator.vibrate(pattern, -1);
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

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (ACTION_STOP_ALERT.equals(action)) {
            dismissAndStop();
            return START_NOT_STICKY;
        }

        ensureNotificationChannel(this);

        String rawName = intent == null ? null : intent.getStringExtra(EXTRA_EXERCISE_NAME);
        String exerciseName = rawName == null ? "" : rawName.trim();
        boolean nextSoundEnabled = intent == null || intent.getBooleanExtra(EXTRA_SOUND_ENABLED, true);
        String preset = intent == null ? "CHIME" : intent.getStringExtra(EXTRA_PRESET);
        int volume = intent == null ? 75 : intent.getIntExtra(EXTRA_VOLUME, 75);
        boolean nextVibrationEnabled =
                intent == null || intent.getBooleanExtra(EXTRA_VIBRATION_ENABLED, true);
        String rawMode = intent == null ? "ONCE" : intent.getStringExtra(EXTRA_ALERT_MODE);
        String nextAlertMode = normalizeMode(rawMode);
        int durationSeconds = intent == null ? 15 : intent.getIntExtra(EXTRA_ALERT_DURATION_SECONDS, 15);

        if (!nextSoundEnabled && !nextVibrationEnabled) {
            stopSelf();
            return START_NOT_STICKY;
        }

        boolean looping = !"ONCE".equals(nextAlertMode);
        Notification notification = buildNotification(exerciseName, looping);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                        RestTimerReceiver.REST_NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(RestTimerReceiver.REST_NOTIFICATION_ID, notification);
            }
        } catch (RuntimeException e) {
            active = false;
            stopSelf();
            return START_NOT_STICKY;
        }

        long maxDurationMs;
        if ("ONCE".equals(nextAlertMode)) {
            maxDurationMs = ONCE_HOLD_MS;
        } else if (durationSeconds <= 0) {
            maxDurationMs = MAX_UNBOUNDED_DURATION_MS;
        } else {
            int clamped = Math.max(5, Math.min(120, durationSeconds));
            maxDurationMs = clamped * 1_000L;
        }

        synchronized (stateLock) {
            resetRuntimeState();
            currentExerciseName = exerciseName;
            soundEnabled = nextSoundEnabled;
            vibrationEnabled = nextVibrationEnabled;
            alertMode = nextAlertMode;
            stopped = false;
            active = true;
            startedElapsedMs = SystemClock.elapsedRealtime();

            acquireWakeLock(maxDurationMs + 5_000L);
            if (soundEnabled) {
                requestAlarmAudioFocus();
            }
            setupHardwareKeyDismissal();

            ensureAudioHandler();
            final String finalPreset = preset;
            final int finalVolume = volume;
            audioHandler.post(() -> {
                synchronized (stateLock) {
                    if (stopped) {
                        return;
                    }
                    if (soundEnabled) {
                        pcmBuffer = RestToneSynthesizer.synthesizeRestEnd(finalPreset, finalVolume);
                    } else {
                        pcmBuffer = null;
                    }
                }
                pulseRunnable.run();
                synchronized (stateLock) {
                    if (!stopped && audioHandler != null) {
                        audioHandler.postDelayed(autoStopRunnable, maxDurationMs);
                    }
                }
            });
        }

        return START_NOT_STICKY;
    }

    private static String normalizeMode(String rawMode) {
        if ("LOOP".equals(rawMode) || "INTERVAL".equals(rawMode)) {
            return rawMode;
        }
        return "ONCE";
    }

    private Notification buildNotification(String exerciseName, boolean looping) {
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

    private void ensureAudioHandler() {
        if (audioThread == null) {
            audioThread = new HandlerThread("JiRestAlertAudio");
            audioThread.start();
            audioHandler = new Handler(audioThread.getLooper());
        }
    }

    private void playSinglePulse() {
        synchronized (stateLock) {
            if (stopped) {
                return;
            }
            if (soundEnabled && pcmBuffer != null && pcmBuffer.length > 0) {
                playPcmBuffer(pcmBuffer);
            }
            if (vibrationEnabled) {
                triggerVibration(this, REST_VIBRATION_PATTERN);
            }
        }
    }

    private void playPcmBuffer(short[] pcm) {
        releaseActiveTrack();
        try {
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
            AudioFormat format = new AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(RestToneSynthesizer.SAMPLE_RATE)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build();
            AudioTrack track = new AudioTrack.Builder()
                    .setAudioAttributes(attrs)
                    .setAudioFormat(format)
                    .setBufferSizeInBytes(pcm.length * 2)
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .build();
            track.write(pcm, 0, pcm.length);
            track.play();
            activeTrack = track;
        } catch (RuntimeException ignored) {
            releaseActiveTrack();
        }
    }

    private void releaseActiveTrack() {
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

    @SuppressWarnings("deprecation")
    private void requestAlarmAudioFocus() {
        audioManager = getSystemService(AudioManager.class);
        if (audioManager == null) {
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
            focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(attrs)
                    .build();
            audioManager.requestAudioFocus(focusRequest);
        } else {
            audioManager.requestAudioFocus(
                    legacyFocusListener,
                    AudioManager.STREAM_ALARM,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
        }
    }

    @SuppressWarnings("deprecation")
    private void abandonAlarmAudioFocus() {
        if (audioManager == null) {
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && focusRequest != null) {
            audioManager.abandonAudioFocusRequest(focusRequest);
            focusRequest = null;
        } else {
            audioManager.abandonAudioFocus(legacyFocusListener);
        }
    }

    private void setupHardwareKeyDismissal() {
        if (mediaSession == null) {
            mediaSession = new MediaSession(this, "JiRestAlertSession");
            VolumeProvider volumeProvider =
                    new VolumeProvider(VolumeProvider.VOLUME_CONTROL_RELATIVE, 100, 50) {
                        @Override
                        public void onAdjustVolume(int direction) {
                            if (direction != 0) {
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

        if (!receiverRegistered) {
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
                            && SystemClock.elapsedRealtime() - startedElapsedMs > 350L) {
                        dismissAndStop();
                    }
                }
            };
            IntentFilter filter = new IntentFilter();
            filter.addAction(Intent.ACTION_SCREEN_OFF);
            filter.addAction(ACTION_VOLUME_CHANGED);
            ContextCompat.registerReceiver(
                    this, hardwareKeyReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
            receiverRegistered = true;
        }
    }

    private void teardownHardwareKeyDismissal() {
        if (receiverRegistered && hardwareKeyReceiver != null) {
            try {
                unregisterReceiver(hardwareKeyReceiver);
            } catch (IllegalArgumentException ignored) {
                // 未注册或已注销时忽略。
            }
            receiverRegistered = false;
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

    private void resetRuntimeState() {
        if (audioHandler != null) {
            audioHandler.removeCallbacks(pulseRunnable);
            audioHandler.removeCallbacks(autoStopRunnable);
        }
        releaseActiveTrack();
        cancelVibration(this);
        abandonAlarmAudioFocus();
        teardownHardwareKeyDismissal();
        releaseWakeLock();
    }

    private void finishAfterTimeout() {
        String finishedName;
        boolean wasRepeating;
        synchronized (stateLock) {
            if (stopped) {
                return;
            }
            stopped = true;
            active = false;
            finishedName = currentExerciseName;
            wasRepeating = "LOOP".equals(alertMode) || "INTERVAL".equals(alertMode);
            resetRuntimeState();
        }
        stopForeground(STOP_FOREGROUND_DETACH);
        if (wasRepeating
                && (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                        || ContextCompat.checkSelfPermission(
                                        this, Manifest.permission.POST_NOTIFICATIONS)
                                == PackageManager.PERMISSION_GRANTED)) {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.notify(
                        RestTimerReceiver.REST_NOTIFICATION_ID,
                        buildNotification(finishedName, false));
            }
        }
        stopSelf();
    }

    private void dismissAndStop() {
        synchronized (stateLock) {
            if (stopped && !active) {
                return;
            }
            stopped = true;
            active = false;
            resetRuntimeState();
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) {
            manager.cancel(RestTimerReceiver.REST_NOTIFICATION_ID);
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        synchronized (stateLock) {
            stopped = true;
            active = false;
            resetRuntimeState();
            if (audioThread != null) {
                audioThread.quitSafely();
                audioThread = null;
                audioHandler = null;
            }
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
