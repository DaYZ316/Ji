package io.github.dayz316.ji.training.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ExerciseModels {
    private ExerciseModels() {
    }

    public enum Origin {
        SYSTEM(0), CUSTOM(1);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        Origin(int code) {
            this.code = code;
        }
    }

    public enum Status {
        DRAFT(0), ACTIVE(1), ARCHIVED(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        Status(int code) {
            this.code = code;
        }
    }

    public enum Muscle {
        CHEST(0), BACK(1), SHOULDERS(2), BICEPS(3), TRICEPS(4), FOREARMS(5), GLUTES(6), QUADRICEPS(7), HAMSTRINGS(8), CALVES(9), CORE(10), ADDUCTORS(11), ABDUCTORS(12), FULL_BODY(13), NECK(14);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        Muscle(int code) {
            this.code = code;
        }
    }

    public enum Equipment {
        BARBELL(0), DUMBBELL(1), CABLE(2), SMITH(3), MACHINE(4), BODYWEIGHT(5), KETTLEBELL(6), BAND(7), BENCH(8), PULL_UP_BAR(9), PARALLETTES(10), RINGS(11), SUSPENSION(12), MEDICINE_BALL(13), STABILITY_BALL(14), AB_WHEEL(15), FOAM_ROLLER(16), BOX(17), CARDIO_MACHINE(18), ROPE(19), LANDMINE(20), TRAP_BAR(21), PLATE(22), EZ_BAR(23), OTHER(24), UNKNOWN(25);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        Equipment(int code) {
            this.code = code;
        }
    }

    public enum Category {
        STRENGTH(0), CARDIO(1), WARMUP(2), MOBILITY(3), STRETCHING(4);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        Category(int code) {
            this.code = code;
        }
    }

    public enum RecordType {
        WEIGHT_REPS(0), BODYWEIGHT_REPS(1), ASSISTED_REPS(2), DURATION(3), WEIGHT_DURATION(4), DISTANCE_DURATION(5);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        RecordType(int code) {
            this.code = code;
        }
    }

    public enum View {ALL, OFFICIAL, FAVORITES, MINE}

    public enum Difficulty {BEGINNER, INTERMEDIATE, EXPERT}

    public record Metadata(Map<String, String> muscles, Map<String, String> equipment,
                           Map<String, String> categories, Map<String, String> recordTypes,
                           Map<String, String> difficulties) {
    }

    public record Credit(@Size(max = 160, message = "{validation.textLength}") String sourceName,
                         @Size(max = 1000, message = "{validation.textLength}") String sourceUrl,
                         @Size(max = 300, message = "{validation.textLength}") String author,
                         @Size(max = 120, message = "{validation.textLength}") String license,
                         @Size(max = 1000, message = "{validation.textLength}") String licenseUrl,
                         @Size(max = 1000, message = "{validation.textLength}") String changes) {
    }

    public record MediaInput(
        @NotBlank(message = "{validation.required}") @Size(max = 300, message = "{validation.textLength}") String path,
        @NotBlank(message = "{validation.required}") @Size(max = 200, message = "{validation.textLength}") String caption,
        @NotNull(message = "{validation.required}") @Valid Credit credit) {
    }

    public record Input(
        @NotBlank(message = "{validation.required}") @Size(max = 100, message = "{validation.textLength}") String name,
        @Size(max = 160, message = "{validation.textLength}") String englishName,
        @NotNull(message = "{validation.required}") @Size(max = 20, message = "{validation.items}") List<@NotBlank(message = "{validation.required}") @Size(max = 100, message = "{validation.textLength}") String> aliases,
        @NotEmpty(message = "{validation.selection}") @Size(max = 5, message = "{validation.items}") List<@NotNull(message = "{validation.required}") Muscle> primaryMuscles,
        @NotNull(message = "{validation.required}") @Size(max = 8, message = "{validation.items}") List<@NotNull(message = "{validation.required}") Muscle> secondaryMuscles,
        @NotEmpty(message = "{validation.selection}") @Size(max = 5, message = "{validation.items}") List<@NotNull(message = "{validation.required}") Equipment> equipment,
        @NotNull(message = "{validation.required}") Category category,
        @NotNull(message = "{validation.required}") RecordType recordType,
        @Size(max = 5000, message = "{validation.textLength}") String instructions,
        @Size(max = 3000, message = "{validation.textLength}") String tips,
        @Size(max = 3000, message = "{validation.textLength}") String mistakes, UUID copiedFromId) {
    }

    public record Translation(@Size(max = 160, message = "{validation.textLength}") String name,
                              @Size(max = 5000, message = "{validation.textLength}") String instructions,
                              @Size(max = 3000, message = "{validation.textLength}") String tips,
                              @Size(max = 3000, message = "{validation.textLength}") String mistakes) {
    }

    public record AdminInput(@NotNull(message = "{validation.required}") @Valid Input exercise, @Valid Credit credit,
                             @NotNull(message = "{validation.required}") @Size(max = 8, message = "{validation.items}") List<@NotNull(message = "{validation.required}") @Valid MediaInput> media,
                             @Size(max = 2, message = "{validation.items}") Map<String, @NotNull(message = "{validation.required}") @Valid Translation> translations) {
    }

    public record StatusInput(@NotNull(message = "{validation.required}") Status status) {
    }

    public record Summary(UUID id, String name, String englishName, Origin origin, Status status,
                          List<Muscle> primaryMuscles, List<Equipment> equipment, Category category,
                          RecordType recordType, boolean favorite, String thumbnail, List<String> frames, String source,
                          String sourceId, String difficulty,
                          Provenance provenance) {
    }

    public record Provenance(UUID copiedFromId, UUID officialSourceId, String copiedFromName) {
    }

    public record SourceSummary(UUID id, String name, Status status) {
    }

    public record Media(String path, String caption, Credit credit) {
    }

    public record Detail(UUID id, String name, String englishName, Origin origin, Status status,
                         List<String> aliases, List<Muscle> primaryMuscles, List<Muscle> secondaryMuscles,
                         List<Equipment> equipment, Category category, RecordType recordType,
                         String instructions, String tips, String mistakes, boolean favorite,
                         Credit credit, List<Media> media, Instant updatedAt, String source, String sourceId,
                         String difficulty,
                         Map<String, Translation> translations, Credit sourceCredit, Provenance provenance) {
    }

    public record Page(List<Summary> items, int page, int size, long totalElements, int totalPages) {
    }

    public record IndexItem(UUID id, Origin origin, List<String> names, List<String> aliases) {
    }
}
