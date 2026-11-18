package app.ji.training.core.model

import kotlinx.serialization.Serializable

@Serializable
data class User(
    val id: String,
    val username: String,
    val nickname: String? = null,
    val avatarUrl: String? = null,
    val createdAt: String? = null,
    val locale: String? = null,
    val onboardingStep: String? = null,
)

@Serializable
data class Values(
    val reps: Int? = null,
    val weight: Double? = null,
    val durationSeconds: Double? = null,
    val distanceMeters: Double? = null,
) {
    val hasAny: Boolean
        get() = reps != null || weight != null || durationSeconds != null || distanceMeters != null
}

@Serializable
data class Target(
    val values: Values = Values(),
    val restSeconds: Int? = null,
)

@Serializable
data class PlanItem(
    val id: String,
    val exerciseId: String,
    val name: String,
    val recordType: String,
    val restSeconds: Int = 0,
    val notes: String = "",
    val sets: List<Target> = emptyList(),
)

@Serializable
data class Plan(
    val id: String,
    val name: String,
    val notes: String = "",
    val version: Long,
    val updatedAt: String? = null,
    val exercises: List<PlanItem> = emptyList(),
)

@Serializable
data class PlanSummary(
    val id: String,
    val name: String,
    val notes: String = "",
    val version: Long,
    val updatedAt: String? = null,
    val exerciseCount: Int = 0,
)

@Serializable
enum class WorkoutStatus { IN_PROGRESS, PAUSED, COMPLETED, ENDED_EARLY, ABANDONED }

@Serializable
enum class SetStatus { PENDING, RUNNING, COMPLETED, SKIPPED, UNFINISHED }

@Serializable
data class SetView(
    val id: String,
    val position: Int,
    val status: SetStatus,
    val target: Values = Values(),
    val actual: Values = Values(),
    val restSeconds: Int = 0,
    val startedAt: String? = null,
    val completedAt: String? = null,
)

@Serializable
data class WorkoutItem(
    val id: String,
    val exerciseId: String,
    val name: String,
    val recordType: String,
    val restSeconds: Int = 0,
    val notes: String = "",
    val sets: List<SetView> = emptyList(),
)

@Serializable
data class Rest(
    val id: String,
    val afterSetId: String? = null,
    val beforeSetId: String? = null,
    val targetSeconds: Int,
    val startedAt: String,
    val endedAt: String? = null,
    val actualSeconds: Double? = null,
)

@Serializable
data class Pause(
    val id: String,
    val startedAt: String,
    val endedAt: String? = null,
)

@Serializable
data class Session(
    val id: String,
    val planId: String? = null,
    val name: String,
    val notes: String = "",
    val status: WorkoutStatus,
    val version: Long,
    val startedAt: String,
    val endedAt: String? = null,
    val serverNow: String,
    val exercises: List<WorkoutItem> = emptyList(),
    val rests: List<Rest> = emptyList(),
    val pauses: List<Pause> = emptyList(),
) {
    val isOpen: Boolean
        get() = status == WorkoutStatus.IN_PROGRESS || status == WorkoutStatus.PAUSED

    val currentSet: Pair<WorkoutItem, SetView>?
        get() {
            val all = exercises.flatMap { exercise -> exercise.sets.map { exercise to it } }
            return all.firstOrNull { it.second.status == SetStatus.RUNNING }
                ?: all.firstOrNull { it.second.status == SetStatus.PENDING }
        }

    val runningSet: Pair<WorkoutItem, SetView>?
        get() = exercises.flatMap { exercise -> exercise.sets.map { exercise to it } }
            .firstOrNull { it.second.status == SetStatus.RUNNING }

    val completedSets: Int
        get() = exercises.sumOf { exercise -> exercise.sets.count { it.status == SetStatus.COMPLETED } }

    val totalSets: Int
        get() = exercises.sumOf { it.sets.size }

    val openRest: Rest?
        get() = rests.lastOrNull { it.endedAt == null }
}

@Serializable
data class WorkoutSummary(
    val id: String,
    val name: String,
    val status: WorkoutStatus,
    val startedAt: String,
    val endedAt: String? = null,
    val completedSets: Int = 0,
    val totalSets: Int = 0,
)

@Serializable
data class History(
    val items: List<WorkoutSummary> = emptyList(),
    val page: Int = 0,
    val size: Int = 10,
    val totalElements: Long = 0,
    val totalPages: Int = 0,
)

@Serializable
data class Command(
    val operationId: String,
    val occurredAt: String,
    val version: Long,
    val action: String,
    val setId: String? = null,
    val exerciseId: String? = null,
    val values: Values? = null,
    val target: Target? = null,
    val notes: String? = null,
)

@Serializable
data class StartInput(
    val operationId: String,
    val occurredAt: String,
    val planId: String,
    val planVersion: Long,
)
