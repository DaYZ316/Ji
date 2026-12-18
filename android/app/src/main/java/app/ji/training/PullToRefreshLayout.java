package app.ji.training;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.Interpolator;
import android.view.animation.LinearInterpolator;
import android.view.animation.PathInterpolator;
import android.widget.FrameLayout;

import androidx.core.content.ContextCompat;
import androidx.core.graphics.ColorUtils;

/**
 * 手机端原生顶部下拉刷新容器：
 * - 跟随页面明暗主题与品牌活力橙（对齐 tokens.css / PullToRefresh.module.css）；
 * - 适配 Edge-to-Edge 顶部安全区，44dp 纯圆形浮标与「一慢两快」轨道环由 GPU 合成绘制；
 * - 结合 WebView 滚动与 DOM 状态守卫，避免在弹窗、抽屉、输入框或子滚动区域内误触。
 */
public class PullToRefreshLayout extends FrameLayout {

    public interface CanChildScrollUpCallback {
        boolean canChildScrollUp();
    }

    public interface OnRefreshListener {
        void onRefresh();
    }

    private enum State {
        IDLE,
        PULLING,
        READY,
        REFRESHING,
        DONE
    }

    private static final float THRESHOLD_DP = 64f;
    private static final float MAX_PULL_DP = 98f;
    private static final float RESISTANCE_DP = 132f;
    private static final float REST_GAP_DP = 14f;
    private static final float HIDDEN_OFFSET_DP = 56f;
    private static final float BADGE_SIZE_DP = 44f;
    private static final float PULL_SCALE_BASE = 0.84f;
    private static final float PULL_SCALE_DELTA = 0.16f;
    private static final long MIN_REFRESH_MS = 420L;
    private static final long MAX_REFRESH_MS = 12000L;
    private static final long DONE_HOLD_MS = 360L;
    private static final long DONE_HOLD_REDUCED_MS = 160L;
    private static final long SETTLE_DURATION_MS = 220L;
    private static final long SPIN_CYCLE_MS = 1800L;

    private final int touchSlop;
    private final float thresholdPx;
    private final float maxPullPx;
    private final float resistancePx;
    private final float restGapPx;
    private final float hiddenOffsetPx;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final FrameLayout badge;
    private final RefreshEmblemView emblemView;

    private CanChildScrollUpCallback canChildScrollUpCallback;
    private OnRefreshListener onRefreshListener;

    private State state = State.IDLE;
    private boolean reducedMotion;
    private int safeTopPx;

    private int activePointerId = MotionEvent.INVALID_POINTER_ID;
    private float startX;
    private float startY;
    private float currentDistance;
    private boolean isDragging;
    private boolean gestureRejected;
    private long refreshStartedAtMs;
    private int runToken;

    private final Runnable maxRefreshTimeoutRunnable = () -> finishRefresh(false);

    public PullToRefreshLayout(Context context) {
        super(context);
        touchSlop = ViewConfiguration.get(context).getScaledTouchSlop();
        thresholdPx = dpFloat(THRESHOLD_DP);
        maxPullPx = dpFloat(MAX_PULL_DP);
        resistancePx = dpFloat(RESISTANCE_DP);
        restGapPx = dpFloat(REST_GAP_DP);
        hiddenOffsetPx = dpFloat(HIDDEN_OFFSET_DP);

        int badgeSizePx = Math.round(dpFloat(BADGE_SIZE_DP));
        badge = new FrameLayout(context);
        badge.setElevation(dpFloat(8f));
        badge.setVisibility(View.INVISIBLE);
        badge.setAlpha(0f);

        emblemView = new RefreshEmblemView(context);
        FrameLayout.LayoutParams emblemParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        badge.addView(emblemView, emblemParams);

        LayoutParams badgeParams = new LayoutParams(badgeSizePx, badgeSizePx);
        badgeParams.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        addView(badge, badgeParams);
        badge.setTranslationY(getHiddenTranslationY());

        applyTheme(false);
    }

    @Override
    public void addView(View child, int index, ViewGroup.LayoutParams params) {
        super.addView(child, index, params);
        // 保证刷新浮标始终位于内容视图（如 WebView）上方。
        if (badge != null && child != badge) {
            badge.bringToFront();
        }
    }

    public void setCanChildScrollUpCallback(CanChildScrollUpCallback callback) {
        this.canChildScrollUpCallback = callback;
    }

    public void setOnRefreshListener(OnRefreshListener listener) {
        this.onRefreshListener = listener;
    }

    public void setSafeTopPx(int safeTopPx) {
        this.safeTopPx = Math.max(0, safeTopPx);
        if (state == State.REFRESHING || state == State.DONE) {
            badge.setTranslationY(getRestTranslationY());
        } else if (state == State.IDLE) {
            badge.setTranslationY(getHiddenTranslationY());
        }
    }

    public void setReducedMotion(boolean reducedMotion) {
        this.reducedMotion = reducedMotion;
        emblemView.setReducedMotion(reducedMotion);
        if (reducedMotion) {
            emblemView.animate().cancel();
            emblemView.setScaleX(1f);
            emblemView.setScaleY(1f);
        }
    }

    public void applyTheme(boolean dark) {
        Context ctx = getContext();
        int surface = ContextCompat.getColor(ctx, dark ? R.color.surfaceDark : R.color.surfaceLight);
        int border = ContextCompat.getColor(ctx, dark ? R.color.borderStrongDark : R.color.borderStrongLight);
        int ink = ContextCompat.getColor(ctx, dark ? R.color.inkDark : R.color.inkLight);
        int primary = ContextCompat.getColor(ctx, dark ? R.color.brandPrimaryDark : R.color.brandPrimaryLight);

        GradientDrawable circle = new GradientDrawable();
        circle.setShape(GradientDrawable.OVAL);
        circle.setColor(surface);
        circle.setStroke(Math.max(1, dp(1)), ColorUtils.setAlphaComponent(border, dark ? 204 : 178));
        badge.setBackground(circle);

        emblemView.applyColors(
                ColorUtils.setAlphaComponent(ink, 36),
                primary,
                ink);
    }

    public boolean isRefreshing() {
        return state == State.REFRESHING || state == State.DONE;
    }

    public void finishRefresh(boolean success) {
        if (state != State.REFRESHING) {
            return;
        }
        mainHandler.removeCallbacks(maxRefreshTimeoutRunnable);
        final int token = runToken;
        long elapsed = SystemClock.uptimeMillis() - refreshStartedAtMs;
        long waitMs = success ? Math.max(0L, MIN_REFRESH_MS - elapsed) : 0L;

        Runnable completeAction = () -> {
            if (runToken != token || state != State.REFRESHING) {
                return;
            }
            if (!success) {
                collapseToIdle();
                return;
            }
            setState(State.DONE);
            long holdMs = reducedMotion ? DONE_HOLD_REDUCED_MS : DONE_HOLD_MS;
            mainHandler.postDelayed(() -> {
                if (runToken == token && state == State.DONE) {
                    collapseToIdle();
                }
            }, holdMs);
        };

        if (waitMs > 0L) {
            mainHandler.postDelayed(completeAction, waitMs);
        } else {
            completeAction.run();
        }
    }

    public void release() {
        runToken++;
        mainHandler.removeCallbacksAndMessages(null);
        emblemView.stopSpin();
        emblemView.animate().cancel();
        badge.animate().cancel();
    }

    @Override
    public boolean onInterceptTouchEvent(MotionEvent ev) {
        if (!isEnabled() || state == State.REFRESHING || state == State.DONE) {
            return false;
        }
        switch (ev.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                activePointerId = ev.getPointerId(0);
                startX = ev.getX();
                startY = ev.getY();
                currentDistance = 0f;
                isDragging = false;
                gestureRejected = false;
                return false;

            case MotionEvent.ACTION_MOVE:
                if (gestureRejected || activePointerId == MotionEvent.INVALID_POINTER_ID) {
                    return false;
                }
                int pointerIndex = ev.findPointerIndex(activePointerId);
                if (pointerIndex < 0) {
                    return false;
                }
                float dx = ev.getX(pointerIndex) - startX;
                float dy = ev.getY(pointerIndex) - startY;

                if (dy < -touchSlop || Math.abs(dx) > touchSlop && Math.abs(dx) > dy * 0.85f) {
                    gestureRejected = true;
                    return false;
                }
                if (dy > touchSlop && dy > Math.abs(dx) * 1.15f) {
                    if (canChildScrollUp()) {
                        gestureRejected = true;
                        return false;
                    }
                    isDragging = true;
                    startY = ev.getY(pointerIndex);
                    runToken++;
                    badge.animate().cancel();
                    badge.setVisibility(View.VISIBLE);
                    setState(State.PULLING);
                    applyPullVisuals(0f, 0f);
                    if (getParent() != null) {
                        getParent().requestDisallowInterceptTouchEvent(true);
                    }
                    return true;
                }
                return false;

            case MotionEvent.ACTION_POINTER_UP:
                onSecondaryPointerUp(ev);
                return false;

            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                activePointerId = MotionEvent.INVALID_POINTER_ID;
                isDragging = false;
                gestureRejected = false;
                return false;

            default:
                return false;
        }
    }

    @Override
    public boolean onTouchEvent(MotionEvent ev) {
        if (!isDragging || state == State.REFRESHING || state == State.DONE) {
            return super.onTouchEvent(ev);
        }
        switch (ev.getActionMasked()) {
            case MotionEvent.ACTION_MOVE: {
                int pointerIndex = ev.findPointerIndex(activePointerId);
                if (pointerIndex < 0) {
                    return false;
                }
                float rawDy = ev.getY(pointerIndex) - startY;
                if (rawDy <= 0f) {
                    currentDistance = 0f;
                    applyPullVisuals(0f, 0f);
                    setState(State.PULLING);
                    return true;
                }
                float distance = (float) (maxPullPx * (1.0 - Math.exp(-rawDy / resistancePx)));
                float progress = Math.min(1f, distance / thresholdPx);
                currentDistance = distance;
                applyPullVisuals(distance, progress);

                State next = distance >= thresholdPx ? State.READY : State.PULLING;
                if (next != state) {
                    if (next == State.READY) {
                        performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                    }
                    setState(next);
                }
                return true;
            }

            case MotionEvent.ACTION_POINTER_DOWN: {
                int index = ev.getActionIndex();
                if (index >= 0) {
                    activePointerId = ev.getPointerId(index);
                }
                return true;
            }

            case MotionEvent.ACTION_POINTER_UP:
                onSecondaryPointerUp(ev);
                return true;

            case MotionEvent.ACTION_UP: {
                boolean shouldRefresh = currentDistance >= thresholdPx;
                resetDragTracking();
                if (shouldRefresh) {
                    beginRefreshing();
                } else {
                    collapseToIdle();
                }
                return true;
            }

            case MotionEvent.ACTION_CANCEL:
                resetDragTracking();
                collapseToIdle();
                return true;

            default:
                return true;
        }
    }

    private void onSecondaryPointerUp(MotionEvent ev) {
        int pointerIndex = ev.getActionIndex();
        int pointerId = ev.getPointerId(pointerIndex);
        if (pointerId == activePointerId) {
            int newIndex = pointerIndex == 0 ? 1 : 0;
            if (newIndex < ev.getPointerCount()) {
                activePointerId = ev.getPointerId(newIndex);
            } else {
                activePointerId = MotionEvent.INVALID_POINTER_ID;
            }
        }
    }

    private void resetDragTracking() {
        isDragging = false;
        gestureRejected = false;
        activePointerId = MotionEvent.INVALID_POINTER_ID;
        currentDistance = 0f;
    }

    private boolean canChildScrollUp() {
        return canChildScrollUpCallback != null && canChildScrollUpCallback.canChildScrollUp();
    }

    private float getHiddenTranslationY() {
        return safeTopPx - hiddenOffsetPx;
    }

    private float getRestTranslationY() {
        return safeTopPx + restGapPx;
    }

    private void applyPullVisuals(float distance, float progress) {
        float clamped = Math.max(0f, Math.min(1f, progress));
        float targetY = getHiddenTranslationY()
                + (getRestTranslationY() - getHiddenTranslationY()) * clamped
                + Math.max(0f, distance - thresholdPx) * 0.45f;
        badge.setTranslationY(targetY);
        badge.setAlpha(Math.min(1f, 0.25f + clamped * 0.75f));
        float scale = PULL_SCALE_BASE + clamped * PULL_SCALE_DELTA;
        badge.setScaleX(scale);
        badge.setScaleY(scale);
        emblemView.setProgress(clamped);
    }

    private void beginRefreshing() {
        runToken++;
        refreshStartedAtMs = SystemClock.uptimeMillis();
        setState(State.REFRESHING);
        long duration = reducedMotion ? 0L : SETTLE_DURATION_MS;
        badge.animate().cancel();
        if (duration == 0L) {
            badge.setTranslationY(getRestTranslationY());
            badge.setAlpha(1f);
            badge.setScaleX(1f);
            badge.setScaleY(1f);
        } else {
            badge.animate()
                    .translationY(getRestTranslationY())
                    .alpha(1f)
                    .scaleX(1f)
                    .scaleY(1f)
                    .setDuration(duration)
                    .setInterpolator(new DecelerateInterpolator())
                    .start();
        }
        mainHandler.removeCallbacks(maxRefreshTimeoutRunnable);
        mainHandler.postDelayed(maxRefreshTimeoutRunnable, MAX_REFRESH_MS);
        if (onRefreshListener != null) {
            onRefreshListener.onRefresh();
        }
    }

    private void collapseToIdle() {
        final int token = ++runToken;
        mainHandler.removeCallbacks(maxRefreshTimeoutRunnable);
        emblemView.stopSpin();
        long duration = reducedMotion ? 0L : SETTLE_DURATION_MS;
        badge.animate().cancel();
        if (duration == 0L) {
            badge.setTranslationY(getHiddenTranslationY());
            badge.setAlpha(0f);
            badge.setScaleX(PULL_SCALE_BASE);
            badge.setScaleY(PULL_SCALE_BASE);
            badge.setVisibility(View.INVISIBLE);
            setState(State.IDLE);
            return;
        }
        badge.animate()
                .translationY(getHiddenTranslationY())
                .alpha(0f)
                .scaleX(PULL_SCALE_BASE)
                .scaleY(PULL_SCALE_BASE)
                .setDuration(duration)
                .setInterpolator(new DecelerateInterpolator())
                .withEndAction(() -> {
                    if (runToken == token) {
                        badge.setVisibility(View.INVISIBLE);
                        setState(State.IDLE);
                    }
                })
                .start();
    }

    private void setState(State next) {
        if (state == next) {
            return;
        }
        state = next;
        emblemView.setState(next);
        float targetScale = next == State.READY && !reducedMotion ? 1.06f : 1f;
        emblemView.animate().cancel();
        if (reducedMotion) {
            emblemView.setScaleX(1f);
            emblemView.setScaleY(1f);
        } else {
            emblemView.animate()
                    .scaleX(targetScale)
                    .scaleY(targetScale)
                    .setDuration(180L)
                    .setInterpolator(new DecelerateInterpolator())
                    .start();
        }
        Context ctx = getContext();
        switch (next) {
            case PULLING:
                badge.setContentDescription(ctx.getString(R.string.pullToRefreshPull));
                break;
            case READY:
                badge.setContentDescription(ctx.getString(R.string.pullToRefreshRelease));
                break;
            case REFRESHING:
                badge.setContentDescription(ctx.getString(R.string.pullToRefreshRefreshing));
                break;
            case DONE:
                badge.setContentDescription(ctx.getString(R.string.pullToRefreshDone));
                break;
            case IDLE:
            default:
                badge.setContentDescription(null);
                break;
        }
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private float dpFloat(float value) {
        return value * getResources().getDisplayMetrics().density;
    }

    /**
     * 复刻网页 PullToRefresh 圆形轨道环：外环底轨 + 一慢两快伸缩弧段 + 完成对勾。
     */
    private static final class RefreshEmblemView extends View {

        private static final Interpolator SLOW_INTERPOLATOR =
                new PathInterpolator(0.45f, 0.36f, 0.80f, 0.65f);
        private static final Interpolator FAST_ONE_INTERPOLATOR =
                new PathInterpolator(0.40f, 0.30f, 0.60f, 0.55f);
        private static final Interpolator FAST_TWO_INTERPOLATOR =
                new PathInterpolator(0.32f, 0.36f, 0.48f, 0.82f);

        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        private final RectF ringBounds = new RectF();
        private final Path checkPath = new Path();

        private State state = State.IDLE;
        private int primaryColor;
        private int inkColor;
        private float progress;
        private float cyclePhase;
        private boolean reducedMotion;
        private ValueAnimator spinAnimator;

        RefreshEmblemView(Context context) {
            super(context);
            trackPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
        }

        void applyColors(int trackColor, int primaryColor, int inkColor) {
            this.primaryColor = primaryColor;
            this.inkColor = inkColor;
            trackPaint.setColor(trackColor);
            checkPaint.setColor(primaryColor);
            invalidate();
        }

        void setProgress(float progress) {
            this.progress = Math.max(0f, Math.min(1f, progress));
            invalidate();
        }

        void setReducedMotion(boolean reducedMotion) {
            this.reducedMotion = reducedMotion;
            if (reducedMotion) {
                stopSpin();
            } else if (state == State.REFRESHING) {
                startSpin();
            }
            invalidate();
        }

        void setState(State next) {
            this.state = next;
            if (next == State.REFRESHING) {
                if (!reducedMotion) {
                    startSpin();
                } else {
                    stopSpin();
                }
            } else {
                stopSpin();
            }
            invalidate();
        }

        private void startSpin() {
            if (spinAnimator != null && spinAnimator.isRunning()) {
                return;
            }
            spinAnimator = ValueAnimator.ofFloat(0f, 1f);
            spinAnimator.setDuration(SPIN_CYCLE_MS);
            spinAnimator.setRepeatCount(ValueAnimator.INFINITE);
            spinAnimator.setInterpolator(new LinearInterpolator());
            spinAnimator.addUpdateListener(anim -> {
                cyclePhase = (float) anim.getAnimatedValue();
                invalidate();
            });
            spinAnimator.start();
        }

        void stopSpin() {
            if (spinAnimator != null) {
                spinAnimator.cancel();
                spinAnimator = null;
            }
            cyclePhase = 0f;
        }

        @Override
        protected void onDetachedFromWindow() {
            stopSpin();
            super.onDetachedFromWindow();
        }

        private static float smoothLerp(float start, float end, float t) {
            float clamped = Math.max(0f, Math.min(1f, t));
            float eased = 0.5f - 0.5f * (float) Math.cos(Math.PI * clamped);
            return start + (end - start) * eased;
        }

        @Override
        protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float w = getWidth();
            float h = getHeight();
            if (w <= 0f || h <= 0f) {
                return;
            }
            float size = Math.min(w, h);
            float unit = size / 44f;
            float cx = w * 0.5f;
            float cy = h * 0.5f;
            float ringRadius = 16f * unit;

            trackPaint.setStrokeWidth(1.8f * unit);
            arcPaint.setStrokeWidth(2.6f * unit);
            ringBounds.set(cx - ringRadius, cy - ringRadius, cx + ringRadius, cy + ringRadius);

            canvas.drawCircle(cx, cy, ringRadius, trackPaint);

            if (state == State.DONE) {
                arcPaint.setColor(primaryColor);
                canvas.drawArc(ringBounds, -90f, 360f, false, arcPaint);

                checkPaint.setStrokeWidth(2.4f * unit);
                checkPath.reset();
                checkPath.moveTo(15.5f * unit, 22.5f * unit);
                checkPath.lineTo(19.8f * unit, 26.8f * unit);
                checkPath.lineTo(28.8f * unit, 17.5f * unit);
                canvas.drawPath(checkPath, checkPaint);
                return;
            }

            if (state == State.REFRESHING) {
                if (reducedMotion) {
                    arcPaint.setColor(primaryColor);
                    canvas.drawArc(ringBounds, -90f + 43.2f, 230.4f, false, arcPaint);
                    return;
                }

                float t = cyclePhase;
                float angle;
                float lenPct;
                float offPct;
                int arcColor;

                if (t < 0.54f) {
                    float u = t / 0.54f;
                    angle = 360f * SLOW_INTERPOLATOR.getInterpolation(u);
                    if (u < 0.5f) {
                        float k = u * 2f;
                        lenPct = smoothLerp(28f, 68f, k);
                        offPct = smoothLerp(0f, 12f, k);
                    } else {
                        float k = (u - 0.5f) * 2f;
                        lenPct = smoothLerp(68f, 24f, k);
                        offPct = smoothLerp(12f, 24f, k);
                    }
                    arcColor = t < 0.50f
                            ? primaryColor
                            : ColorUtils.blendARGB(primaryColor, inkColor, (t - 0.50f) / 0.04f);
                } else if (t < 0.77f) {
                    float u = (t - 0.54f) / 0.23f;
                    angle = 360f + 360f * FAST_ONE_INTERPOLATOR.getInterpolation(u);
                    if (u < 0.5f) {
                        float k = u * 2f;
                        lenPct = smoothLerp(24f, 56f, k);
                        offPct = smoothLerp(24f, 36f, k);
                    } else {
                        float k = (u - 0.5f) * 2f;
                        lenPct = smoothLerp(56f, 22f, k);
                        offPct = smoothLerp(36f, 50f, k);
                    }
                    arcColor = inkColor;
                } else {
                    float u = (t - 0.77f) / 0.23f;
                    angle = 720f + 360f * FAST_TWO_INTERPOLATOR.getInterpolation(u);
                    if (u < 0.5f) {
                        float k = u * 2f;
                        lenPct = smoothLerp(22f, 56f, k);
                        offPct = smoothLerp(50f, 74f, k);
                    } else {
                        float k = (u - 0.5f) * 2f;
                        lenPct = smoothLerp(56f, 28f, k);
                        offPct = smoothLerp(74f, 100f, k);
                    }
                    arcColor = t > 0.96f
                            ? ColorUtils.blendARGB(inkColor, primaryColor, (t - 0.96f) / 0.04f)
                            : inkColor;
                }

                arcPaint.setColor(arcColor);
                float startAngle = -90f + angle + 360f * (offPct / 100f);
                float sweepDeg = 360f * (lenPct / 100f);
                canvas.drawArc(ringBounds, startAngle, sweepDeg, false, arcPaint);
                return;
            }

            if (state == State.READY) {
                arcPaint.setColor(primaryColor);
                canvas.drawArc(ringBounds, 90f, 360f * 0.68f, false, arcPaint);
                return;
            }

            if (progress > 0.01f || state == State.PULLING) {
                arcPaint.setColor(inkColor);
                float startAngle = -90f + progress * 180f;
                float sweepDeg = 360f * (0.06f + progress * 0.62f);
                canvas.drawArc(ringBounds, startAngle, sweepDeg, false, arcPaint);
            }
        }
    }
}
