package app.ji.training.core.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import app.ji.training.R
import app.ji.training.core.model.Values
import app.ji.training.core.model.WorkoutStatus
import java.math.BigDecimal
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

fun parseInstant(value: String?): Instant? = runCatching { value?.let(Instant::parse) }.getOrNull()

fun cleanNumber(value: Double?): String? {
    if (value == null) return null
    val decimal = BigDecimal.valueOf(value).stripTrailingZeros()
    return if (decimal.scale() <= 0) decimal.toBigInteger().toString() else decimal.toPlainString()
}

fun formatClock(seconds: Double): String {
    val whole = kotlin.math.abs(seconds).toLong()
    val minutes = whole / 60
    val rest = whole % 60
    val sign = if (seconds < 0) "+" else ""
    return "%s%02d:%02d".format(sign, minutes, rest)
}

fun formatMinutes(seconds: Double): String {
    val whole = seconds.toLong().coerceAtLeast(0)
    val minutes = whole / 60
    return if (minutes > 0) "$minutes 分钟" else "${whole} 秒"
}

@Composable
fun targetSummary(values: Values, recordType: String): String {
    val kg = stringResource(R.string.unit_kg)
    val reps = stringResource(R.string.unit_reps)
    val seconds = stringResource(R.string.unit_seconds)
    val meters = stringResource(R.string.unit_meters)
    val distance = cleanNumber(values.distanceMeters)
    val weight = cleanNumber(values.weight)
    val duration = cleanNumber(values.durationSeconds)
    val count = values.reps
    val parts = buildList {
        when (recordType) {
            "WEIGHT_REPS" -> {
                if (weight != null) add("$weight $kg")
                if (count != null) add("$count $reps")
            }
            "BODYWEIGHT_REPS" -> {
                if (count != null) add("$count $reps")
            }
            "ASSISTED_REPS" -> {
                if (weight != null) add("辅助 $weight $kg")
                if (count != null) add("$count $reps")
            }
            "DURATION" -> {
                if (duration != null) add("$duration $seconds")
            }
            "WEIGHT_DURATION" -> {
                if (weight != null) add("$weight $kg")
                if (duration != null) add("$duration $seconds")
            }
            "DISTANCE_DURATION" -> {
                if (distance != null) add("$distance $meters")
                if (duration != null) add("$duration $seconds")
            }
            else -> {
                if (count != null) add("$count $reps")
                if (weight != null) add("$weight $kg")
                if (duration != null) add("$duration $seconds")
                if (distance != null) add("$distance $meters")
            }
        }
    }
    return parts.joinToString(" × ").ifBlank { "—" }
}

fun workoutStatusLabel(status: WorkoutStatus): Int = when (status) {
    WorkoutStatus.IN_PROGRESS -> R.string.history_status_in_progress
    WorkoutStatus.PAUSED -> R.string.history_status_paused
    WorkoutStatus.COMPLETED -> R.string.history_status_completed
    WorkoutStatus.ENDED_EARLY -> R.string.history_status_ended_early
    WorkoutStatus.ABANDONED -> R.string.history_status_abandoned
}

fun recordTypeLabel(recordType: String): Int = when (recordType) {
    "WEIGHT_REPS" -> R.string.record_type_weight_reps
    "BODYWEIGHT_REPS" -> R.string.record_type_bodyweight_reps
    "ASSISTED_REPS" -> R.string.record_type_assisted_reps
    "DURATION" -> R.string.record_type_duration
    "WEIGHT_DURATION" -> R.string.record_type_weight_duration
    "DISTANCE_DURATION" -> R.string.record_type_distance_duration
    else -> R.string.record_type_weight_reps
}

private val dateTimeFormatter = DateTimeFormatter.ofPattern("M月d日 HH:mm")
private val dateFormatter = DateTimeFormatter.ofPattern("yyyy年M月d日")

fun formatDateTime(iso: String?, zone: ZoneId = ZoneId.systemDefault()): String =
    parseInstant(iso)?.atZone(zone)?.format(dateTimeFormatter) ?: "—"

fun formatDate(iso: String?, zone: ZoneId = ZoneId.systemDefault()): String =
    parseInstant(iso)?.atZone(zone)?.format(dateFormatter) ?: "—"

fun activeSeconds(start: String?, end: Instant, pauses: List<Pair<String, String?>>): Double {
    val begin = parseInstant(start) ?: return 0.0
    var millis = (end.toEpochMilli() - begin.toEpochMilli()).coerceAtLeast(0)
    for ((pauseStart, pauseEnd) in pauses) {
        val left = maxOf(begin.toEpochMilli(), parseInstant(pauseStart)?.toEpochMilli() ?: continue)
        val right = minOf(end.toEpochMilli(), parseInstant(pauseEnd)?.toEpochMilli() ?: end.toEpochMilli())
        millis -= maxOf(0L, right - left)
    }
    return millis.coerceAtLeast(0) / 1000.0
}
