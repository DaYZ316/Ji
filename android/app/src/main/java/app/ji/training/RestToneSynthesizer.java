package app.ji.training;

/**
 * 合成组间休息倒数与结束提示音（44.1kHz 单声道 16-bit PCM），音色配方与前端 Web Audio soundEngine 对齐。
 */
final class RestToneSynthesizer {

    static final int SAMPLE_RATE = 44_100;

    private enum Wave {
        SINE,
        TRIANGLE,
        SQUARE
    }

    private record Step(double freqHz, double delaySec, double durationSec, double gainScale, Wave wave) {
    }

    private RestToneSynthesizer() {
    }

    static short[] synthesizeRestEnd(String preset, int volume) {
        return synthesizeRestEnd(preset, volume, 0, 0);
    }

    static short[] synthesizeRestEnd(String preset, int volume, int leadInMs, int tailMs) {
        return synthesizeSteps(stepsForPreset(preset), volume, leadInMs, tailMs);
    }

    static short[] synthesizeCountdown(
            String preset, int volume, int countdownSecond, int leadInMs, int tailMs) {
        boolean finalCountdown = countdownSecond == 1;
        return synthesizeSteps(stepsForCountdown(preset, finalCountdown), volume, leadInMs, tailMs);
    }

    private static short[] synthesizeSteps(Step[] steps, int volume, int leadInMs, int tailMs) {
        double maxEndSec = 0.0;
        for (Step step : steps) {
            maxEndSec = Math.max(maxEndSec, step.delaySec + step.durationSec + 0.02);
        }
        int leadInSamples = Math.max(0, (int) Math.round(leadInMs * SAMPLE_RATE / 1000.0));
        int bodySamples = Math.max(1, (int) Math.ceil(maxEndSec * SAMPLE_RATE));
        int tailSamples = Math.max(0, (int) Math.round(tailMs * SAMPLE_RATE / 1000.0));
        int totalSamples = leadInSamples + bodySamples + tailSamples;
        double[] mix = new double[totalSamples];

        int clampedVolume = Math.max(10, Math.min(100, volume));
        double baseGain = Math.pow(clampedVolume / 100.0, 1.6) * 0.72;

        for (Step step : steps) {
            int startSample = leadInSamples + (int) Math.round(step.delaySec * SAMPLE_RATE);
            int durationSamples = Math.max(1, (int) Math.round(step.durationSec * SAMPLE_RATE));
            int attackSamples = Math.max(1, (int) Math.round(Math.min(0.01, step.durationSec * 0.2) * SAMPLE_RATE));
            double peak = Math.max(0.002, baseGain * step.gainScale);
            double decayFactor = Math.log(0.0008 / peak) / durationSamples;

            for (int i = 0; i < durationSamples; i++) {
                int idx = startSample + i;
                if (idx >= totalSamples) {
                    break;
                }
                double t = i / (double) SAMPLE_RATE;
                double phase = (t * step.freqHz) % 1.0;
                double sample = waveformSample(step.wave, phase);
                double env;
                if (i < attackSamples) {
                    env = peak * ((i + 1) / (double) attackSamples);
                } else {
                    env = peak * Math.exp(decayFactor * (i - attackSamples));
                }
                mix[idx] += sample * env;
            }
        }

        short[] pcm = new short[totalSamples];
        for (int i = 0; i < totalSamples; i++) {
            double clamped = Math.max(-1.0, Math.min(1.0, mix[i]));
            pcm[i] = (short) Math.round(clamped * Short.MAX_VALUE);
        }
        return pcm;
    }

    private static double waveformSample(Wave wave, double phase) {
        return switch (wave) {
            case SINE -> Math.sin(2.0 * Math.PI * phase);
            case TRIANGLE -> 1.0 - 4.0 * Math.abs(Math.round(phase - 0.25) - (phase - 0.25));
            case SQUARE -> phase < 0.5 ? 1.0 : -1.0;
        };
    }

    private static Step[] stepsForCountdown(String preset, boolean finalCountdown) {
        String normalized = preset == null ? "CHIME" : preset.trim().toUpperCase(java.util.Locale.ROOT);
        return switch (normalized) {
            case "BEEP" -> new Step[] {
                new Step(
                        finalCountdown ? 880.0 : 659.25,
                        0.0,
                        0.065,
                        finalCountdown ? 0.62 : 0.48,
                        Wave.TRIANGLE)
            };
            case "BELL" -> new Step[] {
                new Step(
                        finalCountdown ? 1174.66 : 987.77,
                        0.0,
                        0.09,
                        finalCountdown ? 0.65 : 0.52,
                        Wave.SINE)
            };
            case "SOFT" -> new Step[] {
                new Step(
                        finalCountdown ? 523.25 : 440.0,
                        0.0,
                        0.085,
                        finalCountdown ? 0.68 : 0.54,
                        Wave.SINE)
            };
            default -> new Step[] {
                new Step(
                        finalCountdown ? 1046.5 : 880.0,
                        0.0,
                        0.08,
                        finalCountdown ? 0.72 : 0.58,
                        Wave.SINE)
            };
        };
    }

    private static Step[] stepsForPreset(String preset) {
        String normalized = preset == null ? "CHIME" : preset.trim().toUpperCase(java.util.Locale.ROOT);
        return switch (normalized) {
            case "BEEP" -> new Step[] {
                new Step(880.0, 0.0, 0.11, 0.9, Wave.SQUARE),
                new Step(1174.66, 0.14, 0.18, 0.95, Wave.SQUARE)
            };
            case "BELL" -> new Step[] {
                new Step(783.99, 0.0, 0.42, 1.0, Wave.SINE),
                new Step(1567.98, 0.0, 0.30, 0.48, Wave.SINE),
                new Step(2110.0, 0.0, 0.18, 0.26, Wave.SINE)
            };
            case "SOFT" -> new Step[] {
                new Step(523.25, 0.0, 0.22, 0.9, Wave.SINE),
                new Step(659.25, 0.13, 0.30, 0.95, Wave.SINE)
            };
            default -> new Step[] {
                new Step(1046.5, 0.0, 0.22, 0.95, Wave.SINE),
                new Step(1567.98, 0.11, 0.34, 1.0, Wave.TRIANGLE)
            };
        };
    }
}
