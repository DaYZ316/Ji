package io.github.dayz316.ji.training.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ExerciseModels {
    private ExerciseModels() {}

    public enum Origin { SYSTEM, CUSTOM }
    public enum Status { DRAFT, ACTIVE, ARCHIVED }
    public enum Muscle { CHEST, BACK, SHOULDERS, BICEPS, TRICEPS, FOREARMS, GLUTES, QUADRICEPS, HAMSTRINGS, CALVES, CORE, ADDUCTORS, ABDUCTORS, FULL_BODY }
    public enum Equipment { BARBELL, DUMBBELL, CABLE, SMITH, MACHINE, BODYWEIGHT, KETTLEBELL, BAND, BENCH, PULL_UP_BAR, PARALLETTES, RINGS, SUSPENSION, MEDICINE_BALL, STABILITY_BALL, AB_WHEEL, FOAM_ROLLER, BOX, CARDIO_MACHINE, ROPE, LANDMINE, TRAP_BAR, PLATE }
    public enum Category { STRENGTH, CARDIO, WARMUP, MOBILITY, STRETCHING }
    public enum RecordType { WEIGHT_REPS, BODYWEIGHT_REPS, ASSISTED_REPS, DURATION, WEIGHT_DURATION, DISTANCE_DURATION }
    public enum View { ALL, FAVORITES, MINE }

    public record Metadata(Map<String, String> muscles, Map<String, String> equipment,
                           Map<String, String> categories, Map<String, String> recordTypes) {}
    public record Credit(@Size(max = 160) String sourceName, @Size(max = 1000) String sourceUrl,
                         @Size(max = 300) String author, @Size(max = 120) String license,
                         @Size(max = 1000) String licenseUrl, @Size(max = 1000) String changes) {}
    public record MediaInput(@NotBlank @Size(max = 300) String path,
                             @NotBlank @Size(max = 200) String caption, @NotNull @Valid Credit credit) {}
    public record Input(@NotBlank @Size(max = 100) String name, @Size(max = 160) String englishName,
                        @NotNull @Size(max = 20) List<@NotBlank @Size(max = 100) String> aliases,
                        @NotEmpty @Size(max = 5) List<@NotNull Muscle> primaryMuscles,
                        @NotNull @Size(max = 8) List<@NotNull Muscle> secondaryMuscles,
                        @NotEmpty @Size(max = 5) List<@NotNull Equipment> equipment,
                        @NotNull Category category, @NotNull RecordType recordType,
                        @Size(max = 5000) String instructions, @Size(max = 3000) String tips,
                        @Size(max = 3000) String mistakes, UUID copiedFromId) {}
    public record AdminInput(@NotNull @Valid Input exercise, @Valid Credit credit,
                             @NotNull @Size(max = 8) List<@NotNull @Valid MediaInput> media) {}
    public record StatusInput(@NotNull Status status) {}
    public record Summary(UUID id, String name, String englishName, Origin origin, Status status,
                          List<Muscle> primaryMuscles, List<Equipment> equipment, Category category,
                          RecordType recordType, boolean favorite, String thumbnail) {}
    public record Media(String path, String caption, Credit credit) {}
    public record Detail(UUID id, String name, String englishName, Origin origin, Status status,
                         List<String> aliases, List<Muscle> primaryMuscles, List<Muscle> secondaryMuscles,
                         List<Equipment> equipment, Category category, RecordType recordType,
                         String instructions, String tips, String mistakes, boolean favorite,
                         Credit credit, List<Media> media, Instant updatedAt) {}
    public record Page(List<Summary> items, int page, int size, long totalElements, int totalPages) {}
}
