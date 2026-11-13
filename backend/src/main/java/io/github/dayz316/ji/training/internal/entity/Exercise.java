package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import io.github.dayz316.ji.training.api.ExerciseModels.Category;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.api.ExerciseModels.RecordType;
import io.github.dayz316.ji.training.api.ExerciseModels.Status;

import java.time.Instant;
import java.util.UUID;

@TableName("exercise_catalog")
public class Exercise {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public String name;
    public String englishName;
    public String normalizedName;
    public String normalizedEnglishName;
    public Origin origin;
    public UUID ownerId;
    public Status status;
    public Category category;
    public RecordType recordType;
    public String instructions;
    public String tips;
    public String mistakes;
    public String sourceName;
    public String sourceUrl;
    public String author;
    public String license;
    public String licenseUrl;
    public String changes;
    public Instant createdAt;
    public Instant updatedAt;
    public UUID copiedFromId;
    public UUID officialSourceId;
    public String copiedFromName;

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getEnglishName() {
        return englishName;
    }

    public String getNormalizedName() {
        return normalizedName;
    }

    public String getNormalizedEnglishName() {
        return normalizedEnglishName;
    }

    public Origin getOrigin() {
        return origin;
    }

    public UUID getOwnerId() {
        return ownerId;
    }

    public Status getStatus() {
        return status;
    }

    public Category getCategory() {
        return category;
    }

    public RecordType getRecordType() {
        return recordType;
    }

    public String getInstructions() {
        return instructions;
    }

    public String getTips() {
        return tips;
    }

    public String getMistakes() {
        return mistakes;
    }

    public String getSourceName() {
        return sourceName;
    }

    public String getSourceUrl() {
        return sourceUrl;
    }

    public String getAuthor() {
        return author;
    }

    public String getLicense() {
        return license;
    }

    public String getLicenseUrl() {
        return licenseUrl;
    }

    public String getChanges() {
        return changes;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
