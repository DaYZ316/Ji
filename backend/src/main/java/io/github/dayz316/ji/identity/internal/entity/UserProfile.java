package io.github.dayz316.ji.identity.internal.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@TableName("user_profile")
public class UserProfile {
    @TableId(type = IdType.INPUT)
    public UUID userId;
    public String email;
    public Gender gender;
    public LocalDate birthDate;
    public BigDecimal heightCm;
    public BigDecimal weightKg;
    public String trainingGoal;
    public TrainingExperience trainingExperience;
    public String trainingLocation;
    public String trainingLimitations;
    public Instant updatedAt;

    public UUID getUserId() {
        return userId;
    }

    public String getEmail() {
        return email;
    }

    public Gender getGender() {
        return gender;
    }

    public LocalDate getBirthDate() {
        return birthDate;
    }

    public BigDecimal getHeightCm() {
        return heightCm;
    }

    public BigDecimal getWeightKg() {
        return weightKg;
    }

    public String getTrainingGoal() {
        return trainingGoal;
    }

    public TrainingExperience getTrainingExperience() {
        return trainingExperience;
    }

    public String getTrainingLocation() {
        return trainingLocation;
    }

    public String getTrainingLimitations() {
        return trainingLimitations;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public enum TrainingExperience {
        BEGINNER(0), SOME(1), REGULAR(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        TrainingExperience(int code) {
            this.code = code;
        }
    }

    public enum Gender {
        MALE(0), FEMALE(1), OTHER(2);
        @SuppressWarnings("FieldCanBeLocal") // MyBatis reads @EnumValue reflectively.
        @com.baomidou.mybatisplus.annotation.EnumValue
        private final int code;

        Gender(int code) {
            this.code = code;
        }
    }
}
