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
    public record Credit(@Size(max = 160, message = "{validation.textLength}") String sourceName, @Size(max = 1000, message = "{validation.textLength}") String sourceUrl,
                         @Size(max = 300, message = "{validation.textLength}") String author, @Size(max = 120, message = "{validation.textLength}") String license,
                         @Size(max = 1000, message = "{validation.textLength}") String licenseUrl, @Size(max = 1000, message = "{validation.textLength}") String changes) {}
    public record MediaInput(@NotBlank(message = "{validation.required}") @Size(max = 300, message = "{validation.textLength}") String path,
                             @NotBlank(message = "{validation.required}") @Size(max = 200, message = "{validation.textLength}") String caption, @NotNull(message = "{validation.required}") @Valid Credit credit) {}
    public record Input(@NotBlank(message = "{validation.required}") @Size(max = 100, message = "{validation.textLength}") String name, @Size(max = 160, message = "{validation.textLength}") String englishName,
                        @NotNull(message = "{validation.required}") @Size(max = 20, message = "{validation.items}") List<@NotBlank(message = "{validation.required}") @Size(max = 100, message = "{validation.textLength}") String> aliases,
                        @NotEmpty(message = "{validation.selection}") @Size(max = 5, message = "{validation.items}") List<@NotNull(message = "{validation.required}") Muscle> primaryMuscles,
                        @NotNull(message = "{validation.required}") @Size(max = 8, message = "{validation.items}") List<@NotNull(message = "{validation.required}") Muscle> secondaryMuscles,
                        @NotEmpty(message = "{validation.selection}") @Size(max = 5, message = "{validation.items}") List<@NotNull(message = "{validation.required}") Equipment> equipment,
                        @NotNull(message = "{validation.required}") Category category, @NotNull(message = "{validation.required}") RecordType recordType,
                        @Size(max = 5000, message = "{validation.textLength}") String instructions, @Size(max = 3000, message = "{validation.textLength}") String tips,
                        @Size(max = 3000, message = "{validation.textLength}") String mistakes, UUID copiedFromId) {}
    public record AdminInput(@NotNull(message = "{validation.required}") @Valid Input exercise, @Valid Credit credit,
                             @NotNull(message = "{validation.required}") @Size(max = 8, message = "{validation.items}") List<@NotNull(message = "{validation.required}") @Valid MediaInput> media) {}
    public record StatusInput(@NotNull(message = "{validation.required}") Status status) {}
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
