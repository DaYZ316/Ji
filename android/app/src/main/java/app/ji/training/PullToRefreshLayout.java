package app.ji.training;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.LinearInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.content.ContextCompat;
import androidx.core.graphics.ColorUtils;

/**
 * 手机端原生顶部下拉刷新容器：
 * - 跟随页面明暗主题与品牌活力橙（对齐 tokens.css / PullToRefresh.module.css）；
 * - 适配 Edge-to-Edge 顶部安全区，悬停胶囊与双弧进度徽标由 GPU 合成绘制，不触发 WebView 整屏重排；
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
    private static final long MIN_REFRESH_MS = 420L;
    private static final long MAX_REFRESH_MS = 12000L;
    private static final long DONE_HOLD_MS = 360L;
    private static final long DONE_HOLD_REDUCED_MS = 160L;
    private static final long SETTLE_DURATION_MS = 220L;
    private static final long SPIN_DURATION_MS = 960L;

    private final int touchSlop;
    private final float thresholdPx;
    private final float maxPullPx;
    private final float resistancePx;
    private final float restGapPx;
    private final float hiddenOffsetPx;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final LinearLayout capsule;
    private final RefreshEmblemView emblemView;
    private final TextView labelView;

    private CanChildScrollUpCallback canChildScrollUpCallback;
    private OnRefreshListener onRefreshListener;

    private State state = State.IDLE;
    private boolean darkTheme;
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

        capsule = new LinearLayout(context);
        capsule.setOrientation(LinearLayout.HORIZONTAL);
        capsule.setGravity(Gravity.CENTER_VERTICAL);
        capsule.setPadding(dp(14), dp(8), dp(16), dp(8));
        capsule.setElevation(dpFloat(8f));
        capsule.setVisibility(View.INVISIBLE);
        capsule.setAlpha(0f);

        emblemView = new RefreshEmblemView(context);
        LinearLayout.LayoutParams emblemParams = new LinearLayout.LayoutParams(dp(24), dp(24));
        capsule.addView(emblemView, emblemParams);

        labelView = new TextView(context);
        labelView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f);
        labelView.setTypeface(Typeface.DEFAULT_BOLD);
        labelView.setLetterSpacing(0.02f);
        labelView.setSingleLine(true);
        LinearLayout.LayoutParams labelParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        labelParams.leftMargin = dp(8);
        capsule.addView(labelView, labelParams);

        LayoutParams capsuleParams = new LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        capsuleParams.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        addView(capsule, capsuleParams);
        capsule.setTranslationY(getHiddenTranslationY());

        applyTheme(false);
    }

    @Override
    public void addView(View child, int index, ViewGroup.LayoutParams params) {
        super.addView(child, index, params);
        // 保证刷新胶囊始终位于内容视图（如 WebView）上方。
        if (capsule != null && child != capsule) {
            capsule.bringToFront();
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
            capsule.setTranslationY(getRestTranslationY());
        } else if (state == State.IDLE) {
            capsule.setTranslationY(getHiddenTranslationY());
        }
    }

    public void setReducedMotion(boolean reducedMotion) {
        this.reducedMotion = reducedMotion;
        emblemView.setReducedMotion(reducedMotion);
    }

    public void applyTheme(boolean dark) {
        this.darkTheme = dark;
        Context ctx = getContext();
        int surface = ContextCompat.getColor(ctx, dark ? R.color.surfaceDark : R.color.surfaceLight);
        int border = ContextCompat.getColor(ctx, dark ? R.color.borderStrongDark : R.color.borderStrongLight);
        int ink = ContextCompat.getColor(ctx, dark ? R.color.inkDark : R.color.inkLight);
        int primary = ContextCompat.getColor(ctx, dark ? R.color.brandPrimaryDark : R.color.brandPrimaryLight);

        GradientDrawable pill = new GradientDrawable();
        pill.setShape(GradientDrawable.RECTANGLE);
        pill.setCornerRadius(dpFloat(999f));
        pill.setColor(surface);
        pill.setStroke(Math.max(1, dp(1)), ColorUtils.setAlphaComponent(border, dark ? 204 : 178));
        capsule.setBackground(pill);

        emblemView.applyColors(
                ColorUtils.setAlphaComponent(border, 115),
                primary,
                ink);
        updateLabelStyle();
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
        capsule.animate().cancel();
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
                    capsule.animate().cancel();
                    capsule.setVisibility(View.VISIBLE);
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
        capsule.setTranslationY(targetY);
        capsule.setAlpha(Math.min(1f, 0.2f + clamped * 0.8f));
        float scale = 0.92f + clamped * 0.08f;
        capsule.setScaleX(scale);
        capsule.setScaleY(scale);
        emblemView.setProgress(clamped);
    }

    private void beginRefreshing() {
        runToken++;
        refreshStartedAtMs = SystemClock.uptimeMillis();
        setState(State.REFRESHING);
        long duration = reducedMotion ? 0L : SETTLE_DURATION_MS;
        capsule.animate().cancel();
        if (duration == 0L) {
            capsule.setTranslationY(getRestTranslationY());
            capsule.setAlpha(1f);
            capsule.setScaleX(1f);
            capsule.setScaleY(1f);
        } else {
            capsule.animate()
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
        capsule.animate().cancel();
        if (duration == 0L) {
            capsule.setTranslationY(getHiddenTranslationY());
            capsule.setAlpha(0f);
            capsule.setScaleX(0.92f);
            capsule.setScaleY(0.92f);
            capsule.setVisibility(View.INVISIBLE);
            setState(State.IDLE);
            return;
        }
        capsule.animate()
                .translationY(getHiddenTranslationY())
                .alpha(0f)
                .scaleX(0.92f)
                .scaleY(0.92f)
                .setDuration(duration)
                .setInterpolator(new DecelerateInterpolator())
                .withEndAction(() -> {
                    if (runToken == token) {
                        capsule.setVisibility(View.INVISIBLE);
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
        switch (next) {
            case PULLING:
                labelView.setText(R.string.pullToRefreshPull);
                break;
            case READY:
                labelView.setText(R.string.pullToRefreshRelease);
                break;
            case REFRESHING:
                labelView.setText(R.string.pullToRefreshRefreshing);
                break;
            case DONE:
                labelView.setText(R.string.pullToRefreshDone);
                break;
            case IDLE:
            default:
                labelView.setText("");
                break;
        }
        updateLabelStyle();
    }

    private void updateLabelStyle() {
        Context ctx = getContext();
        int colorRes;
        if (state == State.READY || state == State.DONE) {
            colorRes = darkTheme ? R.color.brandInkDark : R.color.brandInkLight;
        } else if (state == State.REFRESHING) {
            colorRes = darkTheme ? R.color.inkDark : R.color.inkLight;
        } else {
            colorRes = darkTheme ? R.color.mutedDark : R.color.mutedLight;
        }
        labelView.setTextColor(ContextCompat.getColor(ctx, colorRes));
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private float dpFloat(float value) {
        return value * getResources().getDisplayMetrics().density;
    }

    /**
     * 复刻网页 PullToRefresh 徽标：外环轨道 + 品牌橙进度弧 + 双弧刷新箭头 + 完成对勾。
     */
    private static final class RefreshEmblemView extends View {

        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arrowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arrowAccentPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arrowInkHeadPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        private final RectF ringBounds = new RectF();
        private final RectF innerArcBounds = new RectF();
        private final Path headPath = new Path();
        private final Path checkPath = new Path();

        private State state = State.IDLE;
        private float progress;
        private float spinAngle;
        private boolean reducedMotion;
        private ValueAnimator spinAnimator;

        RefreshEmblemView(Context context) {
            super(context);
            trackPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStrokeCap(Paint.Cap.ROUND);
            arrowPaint.setStyle(Paint.Style.STROKE);
            arrowPaint.setStrokeCap(Paint.Cap.ROUND);
            arrowPaint.setStrokeJoin(Paint.Join.ROUND);
            arrowAccentPaint.setStyle(Paint.Style.FILL_AND_STROKE);
            arrowAccentPaint.setStrokeJoin(Paint.Join.ROUND);
            arrowInkHeadPaint.setStyle(Paint.Style.FILL_AND_STROKE);
            arrowInkHeadPaint.setStrokeJoin(Paint.Join.ROUND);
            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
        }

        void applyColors(int trackColor, int primaryColor, int inkColor) {
            trackPaint.setColor(trackColor);
            arcPaint.setColor(primaryColor);
            arrowPaint.setColor(inkColor);
            arrowAccentPaint.setColor(primaryColor);
            arrowInkHeadPaint.setColor(inkColor);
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
            spinAnimator = ValueAnimator.ofFloat(0f, 360f);
            spinAnimator.setDuration(SPIN_DURATION_MS);
            spinAnimator.setRepeatCount(ValueAnimator.INFINITE);
            spinAnimator.setInterpolator(new LinearInterpolator());
            spinAnimator.addUpdateListener(anim -> {
                spinAngle = (float) anim.getAnimatedValue();
                invalidate();
            });
            spinAnimator.start();
        }

        void stopSpin() {
            if (spinAnimator != null) {
                spinAnimator.cancel();
                spinAnimator = null;
            }
            spinAngle = 0f;
        }

        @Override
        protected void onDetachedFromWindow() {
            stopSpin();
            super.onDetachedFromWindow();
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
            float cx = w * 0.5f;
            float cy = h * 0.5f;
            float stroke = size * (1.8f / 32f);
            float ringRadius = size * (13f / 32f);

            trackPaint.setStrokeWidth(size * (1.6f / 32f));
            arcPaint.setStrokeWidth(stroke);
            ringBounds.set(cx - ringRadius, cy - ringRadius, cx + ringRadius, cy + ringRadius);

            // 底层淡灰轨道圆环
            canvas.drawCircle(cx, cy, ringRadius, trackPaint);

            // 品牌橙进度弧 / 旋转轨道
            if (state == State.REFRESHING) {
                float start = -90f + spinAngle;
                canvas.drawArc(ringBounds, start, 122f, false, arcPaint);
            } else if (state == State.DONE) {
                canvas.drawArc(ringBounds, -90f, 360f, false, arcPaint);
            } else if (progress > 0.01f) {
                canvas.drawArc(ringBounds, -90f, 360f * progress, false, arcPaint);
            }

            if (state == State.DONE) {
                checkPaint.setStrokeWidth(size * (2.4f / 32f));
                checkPath.reset();
                checkPath.moveTo(cx - size * 0.17f, cy + size * 0.02f);
                checkPath.lineTo(cx - size * 0.04f, cy + size * 0.14f);
                checkPath.lineTo(cx + size * 0.19f, cy - size * 0.12f);
                canvas.drawPath(checkPath, checkPaint);
                return;
            }

            // 内部双弧刷新箭头（与 PullToRefresh.tsx 同款几何，一支橙色箭头、一支墨色箭头）
            canvas.save();
            float rotation = state == State.REFRESHING ? spinAngle : progress * 180f;
            canvas.rotate(rotation, cx, cy);

            float innerR = size * (5.6f / 32f);
            innerArcBounds.set(cx - innerR, cy - innerR, cx + innerR, cy + innerR);
            arrowPaint.setStrokeWidth(size * (1.5f / 32f));
            arrowAccentPaint.setStrokeWidth(size * (0.9f / 32f));
            arrowInkHeadPaint.setStrokeWidth(size * (0.9f / 32f));

            canvas.drawArc(innerArcBounds, -152f, 126f, false, arrowPaint);
            canvas.drawArc(innerArcBounds, 28f, 126f, false, arrowPaint);

            // 右上橙色箭头尖端
            float tipX1 = cx + innerR * 0.88f;
            float tipY1 = cy - innerR * 0.34f;
            float arrowLen = size * (2.9f / 32f);
            headPath.reset();
            headPath.moveTo(tipX1, tipY1);
            headPath.lineTo(tipX1 - arrowLen * 0.95f, tipY1 - arrowLen * 0.25f);
            headPath.lineTo(tipX1 + arrowLen * 0.15f, tipY1 - arrowLen * 0.98f);
            headPath.close();
            canvas.drawPath(headPath, arrowAccentPaint);

            // 左下墨色箭头尖端
            float tipX2 = cx - innerR * 0.88f;
            float tipY2 = cy + innerR * 0.34f;
            headPath.reset();
            headPath.moveTo(tipX2, tipY2);
            headPath.lineTo(tipX2 + arrowLen * 0.95f, tipY2 + arrowLen * 0.25f);
            headPath.lineTo(tipX2 - arrowLen * 0.15f, tipY2 + arrowLen * 0.98f);
            headPath.close();
            canvas.drawPath(headPath, arrowInkHeadPaint);

            canvas.restore();
        }
    }
}
