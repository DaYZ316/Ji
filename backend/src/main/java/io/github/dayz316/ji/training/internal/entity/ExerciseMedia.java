package io.github.dayz316.ji.training.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.util.UUID;

@TableName("exercise_media_catalog")
public class ExerciseMedia {
    @TableId(type = IdType.INPUT)
    public UUID id;
    public UUID exerciseId;
    public Integer position;
    public String path;
    public String caption;
    public String sourceName;
    public String sourceUrl;
    public String author;
    public String license;
    public String licenseUrl;
    public String changes;

    public UUID getId() {
        return id;
    }

    public UUID getExerciseId() {
        return exerciseId;
    }

    public Integer getPosition() {
        return position;
    }

    public String getPath() {
        return path;
    }

    public String getCaption() {
        return caption;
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
}
