package io.github.dayz316.ji.training.internal.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import io.github.dayz316.ji.training.api.ExerciseModels.Origin;
import io.github.dayz316.ji.training.internal.entity.*;
import io.github.dayz316.ji.training.internal.mapper.*;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Read union views are never written. Content is written to its physical owning library.
 */
@Component
public class ExerciseStorage {
    private final ExerciseIdentityMapper identities;
    private final OfficialExerciseMapper officialExercise;
    private final PersonalExerciseMapper personalExercise;
    private final OfficialExerciseAliasMapper officialExerciseAlias;
    private final PersonalExerciseAliasMapper personalExerciseAlias;
    private final OfficialExerciseMuscleMapper officialExerciseMuscle;
    private final PersonalExerciseMuscleMapper personalExerciseMuscle;
    private final OfficialExerciseEquipmentMapper officialExerciseEquipment;
    private final PersonalExerciseEquipmentMapper personalExerciseEquipment;
    private final OfficialExerciseMediaMapper officialExerciseMedia;
    private final PersonalExerciseMediaMapper personalExerciseMedia;

    public ExerciseStorage(ExerciseIdentityMapper identities,
                           OfficialExerciseMapper officialExercise,
                           PersonalExerciseMapper personalExercise,
                           OfficialExerciseAliasMapper officialExerciseAlias,
                           PersonalExerciseAliasMapper personalExerciseAlias,
                           OfficialExerciseMuscleMapper officialExerciseMuscle,
                           PersonalExerciseMuscleMapper personalExerciseMuscle,
                           OfficialExerciseEquipmentMapper officialExerciseEquipment,
                           PersonalExerciseEquipmentMapper personalExerciseEquipment,
                           OfficialExerciseMediaMapper officialExerciseMedia,
                           PersonalExerciseMediaMapper personalExerciseMedia) {
        this.identities = identities;
        this.officialExercise = officialExercise;
        this.personalExercise = personalExercise;
        this.officialExerciseAlias = officialExerciseAlias;
        this.personalExerciseAlias = personalExerciseAlias;
        this.officialExerciseMuscle = officialExerciseMuscle;
        this.personalExerciseMuscle = personalExerciseMuscle;
        this.officialExerciseEquipment = officialExerciseEquipment;
        this.personalExerciseEquipment = personalExerciseEquipment;
        this.officialExerciseMedia = officialExerciseMedia;
        this.personalExerciseMedia = personalExerciseMedia;
    }

    private static OfficialExercise official(Exercise source) {
        var row = new OfficialExercise();
        row.id = source.id;
        row.name = source.name;
        row.englishName = source.englishName;
        row.normalizedName = source.normalizedName;
        row.normalizedEnglishName = source.normalizedEnglishName;
        row.origin = source.origin;
        row.ownerId = source.ownerId;
        row.status = source.status;
        row.category = source.category;
        row.recordType = source.recordType;
        row.instructions = source.instructions;
        row.tips = source.tips;
        row.mistakes = source.mistakes;
        row.sourceName = source.sourceName;
        row.sourceUrl = source.sourceUrl;
        row.author = source.author;
        row.license = source.license;
        row.licenseUrl = source.licenseUrl;
        row.changes = source.changes;
        row.createdAt = source.createdAt;
        row.updatedAt = source.updatedAt;
        row.copiedFromId = source.copiedFromId;
        row.officialSourceId = source.officialSourceId;
        row.copiedFromName = source.copiedFromName;
        return row;
    }

    private static PersonalExercise personal(Exercise source) {
        var row = new PersonalExercise();
        row.id = source.id;
        row.name = source.name;
        row.englishName = source.englishName;
        row.normalizedName = source.normalizedName;
        row.normalizedEnglishName = source.normalizedEnglishName;
        row.origin = source.origin;
        row.ownerId = source.ownerId;
        row.status = source.status;
        row.category = source.category;
        row.recordType = source.recordType;
        row.instructions = source.instructions;
        row.tips = source.tips;
        row.mistakes = source.mistakes;
        row.sourceName = source.sourceName;
        row.sourceUrl = source.sourceUrl;
        row.author = source.author;
        row.license = source.license;
        row.licenseUrl = source.licenseUrl;
        row.changes = source.changes;
        row.createdAt = source.createdAt;
        row.updatedAt = source.updatedAt;
        row.copiedFromId = source.copiedFromId;
        row.officialSourceId = source.officialSourceId;
        row.copiedFromName = source.copiedFromName;
        return row;
    }

    private static OfficialExerciseAlias official(ExerciseAlias source) {
        var row = new OfficialExerciseAlias();
        row.id = source.id;
        row.exerciseId = source.exerciseId;
        row.name = source.name;
        row.normalizedName = source.normalizedName;
        return row;
    }

    private static PersonalExerciseAlias personal(ExerciseAlias source) {
        var row = new PersonalExerciseAlias();
        row.id = source.id;
        row.exerciseId = source.exerciseId;
        row.name = source.name;
        row.normalizedName = source.normalizedName;
        return row;
    }

    private static OfficialExerciseMuscle official(ExerciseMuscle source) {
        var row = new OfficialExerciseMuscle();
        row.id = source.id;
        row.exerciseId = source.exerciseId;
        row.muscle = source.muscle;
        row.isPrimary = source.isPrimary;
        return row;
    }

    private static PersonalExerciseMuscle personal(ExerciseMuscle source) {
        var row = new PersonalExerciseMuscle();
        row.id = source.id;
        row.exerciseId = source.exerciseId;
        row.muscle = source.muscle;
        row.isPrimary = source.isPrimary;
        return row;
    }

    private static OfficialExerciseEquipment official(ExerciseEquipment source) {
        var row = new OfficialExerciseEquipment();
        row.id = source.id;
        row.exerciseId = source.exerciseId;
        row.equipment = source.equipment;
        return row;
    }

    private static PersonalExerciseEquipment personal(ExerciseEquipment source) {
        var row = new PersonalExerciseEquipment();
        row.id = source.id;
        row.exerciseId = source.exerciseId;
        row.equipment = source.equipment;
        return row;
    }

    private static OfficialExerciseMedia official(ExerciseMedia source) {
        var row = new OfficialExerciseMedia();
        row.id = source.id;
        row.exerciseId = source.exerciseId;
        row.position = source.position;
        row.path = source.path;
        row.caption = source.caption;
        row.sourceName = source.sourceName;
        row.sourceUrl = source.sourceUrl;
        row.author = source.author;
        row.license = source.license;
        row.licenseUrl = source.licenseUrl;
        row.changes = source.changes;
        return row;
    }

    private static PersonalExerciseMedia personal(ExerciseMedia source) {
        var row = new PersonalExerciseMedia();
        row.id = source.id;
        row.exerciseId = source.exerciseId;
        row.position = source.position;
        row.path = source.path;
        row.caption = source.caption;
        row.sourceName = source.sourceName;
        row.sourceUrl = source.sourceUrl;
        row.author = source.author;
        row.license = source.license;
        row.licenseUrl = source.licenseUrl;
        row.changes = source.changes;
        return row;
    }

    public void lock(UUID id) {
        identities.selectOne(Wrappers.lambdaQuery(ExerciseIdentity.class).eq(ExerciseIdentity::getId, id).last("FOR UPDATE"));
    }

    public void save(Exercise e, boolean create) {
        if (create) {
            var identity = new ExerciseIdentity();
            identity.id = e.id;
            identity.origin = e.origin;
            identity.ownerId = e.ownerId;
            identities.insert(identity);
        }
        if (e.origin == Origin.SYSTEM) {
            var row = official(e);
            if (create) {
                officialExercise.insert(row);
            } else {
                officialExercise.updateById(row);
            }
        } else {
            var row = personal(e);
            if (create) {
                personalExercise.insert(row);
            } else {
                personalExercise.updateById(row);
            }
        }
    }

    public void clear(UUID id, Origin origin) {
        if (origin == Origin.SYSTEM) {
            officialExerciseAlias.delete(Wrappers.lambdaQuery(OfficialExerciseAlias.class).eq(OfficialExerciseAlias::getExerciseId, id));
        } else {
            personalExerciseAlias.delete(Wrappers.lambdaQuery(PersonalExerciseAlias.class).eq(PersonalExerciseAlias::getExerciseId, id));
        }
        if (origin == Origin.SYSTEM) {
            officialExerciseMuscle.delete(Wrappers.lambdaQuery(OfficialExerciseMuscle.class).eq(OfficialExerciseMuscle::getExerciseId, id));
        } else {
            personalExerciseMuscle.delete(Wrappers.lambdaQuery(PersonalExerciseMuscle.class).eq(PersonalExerciseMuscle::getExerciseId, id));
        }
        if (origin == Origin.SYSTEM) {
            officialExerciseEquipment.delete(Wrappers.lambdaQuery(OfficialExerciseEquipment.class).eq(OfficialExerciseEquipment::getExerciseId, id));
        } else {
            personalExerciseEquipment.delete(Wrappers.lambdaQuery(PersonalExerciseEquipment.class).eq(PersonalExerciseEquipment::getExerciseId, id));
        }
    }

    public void clearMedia(UUID id) {
        officialExerciseMedia.delete(Wrappers.lambdaQuery(OfficialExerciseMedia.class).eq(OfficialExerciseMedia::getExerciseId, id));
    }

    public void insert(ExerciseAlias row, Origin origin) {
        if (origin == Origin.SYSTEM) {
            officialExerciseAlias.insert(official(row));
        } else {
            personalExerciseAlias.insert(personal(row));
        }
    }

    public void insert(ExerciseMuscle row, Origin origin) {
        if (origin == Origin.SYSTEM) {
            officialExerciseMuscle.insert(official(row));
        } else {
            personalExerciseMuscle.insert(personal(row));
        }
    }

    public void insert(ExerciseEquipment row, Origin origin) {
        if (origin == Origin.SYSTEM) {
            officialExerciseEquipment.insert(official(row));
        } else {
            personalExerciseEquipment.insert(personal(row));
        }
    }

    public void insert(ExerciseMedia row, Origin origin) {
        if (origin == Origin.SYSTEM) {
            officialExerciseMedia.insert(official(row));
        } else {
            personalExerciseMedia.insert(personal(row));
        }
    }
}
