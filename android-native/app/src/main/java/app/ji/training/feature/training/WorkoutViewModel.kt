package app.ji.training.feature.training

import android.os.SystemClock
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.ji.training.R
import app.ji.training.core.NoticeBus
import app.ji.training.core.model.Command
import app.ji.training.core.model.Session
import app.ji.training.core.model.SetStatus
import app.ji.training.core.model.Values
import app.ji.training.core.net.ApiClient
import app.ji.training.core.net.ApiException
import app.ji.training.core.net.NetworkException
import app.ji.training.core.ui.cleanNumber
import app.ji.training.core.ui.parseInstant
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID

data class InputDraft(
    val weight: String = "",
    val reps: String = "",
    val duration: String = "",
    val distance: String = "",
)

enum class InputField { Weight, Reps, Duration, Distance }

data class WorkoutUiState(
    val loading: Boolean = true,
    val session: Session? = null,
    val error: Throwable? = null,
    val busy: Boolean = false,
    val now: Instant = Instant.now(),
    val inputs: Map<String, InputDraft> = emptyMap(),
)

class WorkoutViewModel(
    private val api: ApiClient,
    private val notices: NoticeBus,
    private val workoutId: String,
) : ViewModel() {
    private val _state = MutableStateFlow(WorkoutUiState())
    val state: StateFlow<WorkoutUiState> = _state.asStateFlow()

    private var receivedAt = SystemClock.elapsedRealtime()

    init {
        viewModelScope.launch {
            while (isActive) {
                delay(250)
                val session = _state.value.session ?: continue
                if (!session.isOpen) continue
                _state.update { it.copy(now = serverTime(session)) }
            }
        }
        load()
    }

    fun load() {
        _state.update { it.copy(loading = it.session == null, error = null) }
        viewModelScope.launch {
            try {
                apply(api.workout(workoutId))
            } catch (error: Exception) {
                _state.update { it.copy(loading = false, error = error) }
            }
        }
    }

    fun sync() {
        if (_state.value.loading || _state.value.busy) return
        viewModelScope.launch {
            runCatching { api.workout(workoutId) }.onSuccess { next ->
                val current = _state.value.session
                if (current == null || next.version >= current.version) apply(next)
            }
        }
    }

    fun startSet(setId: String) {
        val session = _state.value.session ?: return
        command(session, "START_SET", setId = setId)
    }

    fun skipSet(setId: String) {
        val session = _state.value.session ?: return
        command(session, "SKIP_SET", setId = setId)
    }

    fun pause() {
        val session = _state.value.session ?: return
        command(session, "PAUSE")
    }

    fun resume() {
        val session = _state.value.session ?: return
        command(session, "RESUME")
    }

    fun finish(action: String) {
        val session = _state.value.session ?: return
        command(session, action)
    }

    fun completeSet(setId: String) {
        val currentState = _state.value
        val session = currentState.session ?: return
        if (currentState.busy) return
        val targetSet = session.exercises.flatMap { it.sets }.firstOrNull { it.id == setId } ?: return
        val values = valuesFor(setId, targetSet.target)
        _state.update { it.copy(busy = true) }
        viewModelScope.launch {
            var started: Session? = null
            try {
                var base = session
                if (targetSet.status == SetStatus.PENDING) {
                    base = api.command(session.id, buildCommand(base, "START_SET", setId = setId))
                    started = base
                    apply(base, keepBusy = true)
                }
                val next = api.command(base.id, buildCommand(base, "COMPLETE_SET", setId = setId, values = values))
                apply(next)
            } catch (error: Exception) {
                started?.let { stale -> apply(stale, keepBusy = true) }
                handle(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    fun updateInput(setId: String, field: InputField, text: String) {
        _state.update { state ->
            val draft = state.inputs[setId] ?: InputDraft()
            val next = when (field) {
                InputField.Weight -> draft.copy(weight = text)
                InputField.Reps -> draft.copy(reps = text)
                InputField.Duration -> draft.copy(duration = text)
                InputField.Distance -> draft.copy(distance = text)
            }
            state.copy(inputs = state.inputs + (setId to next))
        }
    }

    private fun valuesFor(setId: String, fallback: Values): Values {
        val draft = _state.value.inputs[setId] ?: return fallback
        val values = Values(
            reps = draft.reps.trim().toIntOrNull(),
            weight = draft.weight.trim().replace(',', '.').toDoubleOrNull(),
            durationSeconds = draft.duration.trim().replace(',', '.').toDoubleOrNull(),
            distanceMeters = draft.distance.trim().replace(',', '.').toDoubleOrNull(),
        )
        return if (values.hasAny) values else fallback
    }

    private fun command(session: Session, action: String, setId: String? = null) {
        if (_state.value.busy) return
        _state.update { it.copy(busy = true) }
        viewModelScope.launch {
            try {
                apply(api.command(session.id, buildCommand(session, action, setId = setId)))
            } catch (error: Exception) {
                handle(error)
            } finally {
                _state.update { it.copy(busy = false) }
            }
        }
    }

    private fun buildCommand(
        session: Session,
        action: String,
        setId: String? = null,
        values: Values? = null,
    ) = Command(
        operationId = UUID.randomUUID().toString(),
        occurredAt = serverTime(session).toString(),
        version = session.version,
        action = action,
        setId = setId,
        values = values,
    )

    private suspend fun handle(error: Exception) {
        when (error) {
            is NetworkException -> notices.show(R.string.network_error)
            is ApiException -> {
                if (error.status == 409) {
                    notices.show(R.string.command_conflict)
                    runCatching { api.workout(workoutId) }.onSuccess { apply(it, keepBusy = true) }
                } else {
                    notices.show(R.string.command_failed)
                }
            }
            else -> notices.show(R.string.command_failed)
        }
    }

    private fun apply(session: Session, keepBusy: Boolean = false) {
        receivedAt = SystemClock.elapsedRealtime()
        val existing = _state.value.inputs
        val merged = existing.toMutableMap()
        for (exercise in session.exercises) {
            for (set in exercise.sets) {
                if (set.status != SetStatus.PENDING && set.status != SetStatus.RUNNING) continue
                if (merged.containsKey(set.id)) continue
                merged[set.id] = InputDraft(
                    weight = cleanNumber(set.target.weight) ?: "",
                    reps = set.target.reps?.toString() ?: "",
                    duration = cleanNumber(set.target.durationSeconds) ?: "",
                    distance = cleanNumber(set.target.distanceMeters) ?: "",
                )
            }
        }
        _state.update {
            it.copy(
                loading = false,
                session = session,
                error = null,
                now = serverTime(session),
                inputs = merged,
                busy = if (keepBusy) it.busy else false,
            )
        }
    }

    private fun serverTime(session: Session): Instant {
        val base = parseInstant(session.serverNow) ?: Instant.now()
        return base.plusMillis(SystemClock.elapsedRealtime() - receivedAt)
    }
}
