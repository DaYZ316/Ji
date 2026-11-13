package io.github.dayz316.ji.ai.internal.service;

import io.github.dayz316.ji.training.api.ExerciseModels.Muscle;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.HexFormat;
import java.util.List;

final class ResearchModels {
    static String hash(String text) {
        try {
            return HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(text.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    static List<Source> baseline() {
        return List.of(
            baseline("baseline-acsm-2009", "ACSM: Progression models in resistance training for healthy adults", "https://pubmed.ncbi.nlm.nih.gov/19204579/", "American College of Sports Medicine", "2009-03", "recommendations should be applied in context and should be contingent upon an individual's target goals, physical capacity, and training status."),
            baseline("baseline-currier-2023", "Resistance training prescription for muscle strength and hypertrophy in healthy adults", "https://pubmed.ncbi.nlm.nih.gov/37414459/", "Currier BS et al.", "2023-07-06", "All RTx promoted strength and hypertrophy compared with no exercise."));
    }

    private static Source baseline(String id, String title, String url, String author, String date, String text) {
        return new Source(id, hash(text), title, url, author, date, "2026-11-05", "ABSTRACT", "READ", text);
    }

    enum Topic {LOAD_SETS_REPS, REST_INTERVALS, INTENSITY_CALIBRATION, EXERCISE_TECHNIQUE, PROGRESSION}

    enum Population {HEALTHY_ADULTS, BEGINNERS, OLDER_ADULTS}

    record Search(@NotNull Topic topic, Muscle muscle, Population population) {
    }

    record Read(@NotNull @Size(min = 1, max = 6) List<@NotBlank @Size(max = 80) String> sourceIds) {
    }

    record Candidate(String id, String title, String url, String summary) {
    }

    record Source(String id, String snapshotHash, String title, String url, String author, String publishedDate,
                  String retrievedAt, String scope, String status, String text) {
        Source withId(String sourceId) {
            return new Source(sourceId, snapshotHash, title, url, author, publishedDate, retrievedAt, scope, status, text);
        }
    }

    record Reference(@NotBlank @Size(max = 80) String sourceId, @NotBlank @Size(max = 64) String snapshotHash,
                     @NotBlank @Size(max = 500) String excerpt) {
    }

    record ClaimInput(@NotBlank @Size(max = 500) String claim, @NotBlank @Size(max = 500) String applicability,
                      @NotBlank @Size(max = 500) String limitations,
                      @NotNull @Size(min = 1, max = 5) List<@NotNull @Valid Reference> references) {
    }

    record Advice(@NotNull @Size(min = 1, max = 8) List<@NotNull @Valid ClaimInput> claims) {
    }

    record CitedSource(String id, String snapshotHash, String title, String url, String author, String publishedDate,
                       String retrievedAt, String scope, String excerpt) {
    }

    record Claim(String claim, String applicability, String limitations, List<CitedSource> sources) {
    }

    record Outcome<T>(String status, String code, String message, List<T> sources, boolean retryable,
                      String nextAction) {
        Outcome(String status, String code, String message, List<T> sources) {
            this(status, code, message, sources, false, "OK".equals(status) ? "USE_RESULTS" : "USE_EXISTING_EVIDENCE");
        }
    }
}
