package app.ji.training.feature.training

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.ji.training.R
import app.ji.training.core.NoticeBus
import app.ji.training.core.model.Plan
import app.ji.training.core.model.Session
import app.ji.training.core.model.StartInput
import app.ji.training.core.net.ApiClient
import app.ji.training.core.net.ApiException
import app.ji.training.core.net.NetworkException
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.Instant
import java.util.UUID

data class PlanDetailUiState(
    val loading: Boolean = true,
    val plan: Plan? = null,
    val current: Session? = null,
    val starting: Boolean = false,
    val error: Throwable? = null,
)

class PlanDetailViewModel(
    private val api: ApiClient,
    private val notices: NoticeBus,
    private val planId: String,
) : ViewModel() {
    private val _state = MutableStateFlow(PlanDetailUiState())
    val state: StateFlow<PlanDetailUiState> = _state.asStateFlow()

    private val _started = MutableSharedFlow<String>(extraBufferCapacity = 1)
    val started: SharedFlow<String> = _started.asSharedFlow()

    init {
        load()
    }

    fun load() {
        _state.update { it.copy(loading = it.plan == null, error = null) }
        viewModelScope.launch {
            try {
                val plan = async { api.plan(planId) }
                val current = async { api.currentWorkout() }
                val planValue = plan.await()
                val workout = current.await()
                _state.update { it.copy(loading = false, plan = planValue, current = workout, error = null) }
            } catch (error: Exception) {
                _state.update { it.copy(loading = false, error = error) }
            }
        }
    }

    fun start() {
        val current = _state.value
        val plan = current.plan ?: return
        if (current.starting) return
        if (current.current != null) {
            notices.show(R.string.active_workout_blocked)
            return
        }
        if (plan.exercises.isEmpty()) return
        _state.update { it.copy(starting = true) }
        viewModelScope.launch {
            try {
                val session = api.startWorkout(
                    StartInput(
                        operationId = UUID.randomUUID().toString(),
                        occurredAt = Instant.now().toString(),
                        planId = plan.id,
                        planVersion = plan.version,
                    ),
                )
                _started.emit(session.id)
            } catch (error: Exception) {
                when (error) {
                    is NetworkException -> notices.show(R.string.network_error)
                    is ApiException -> {
                        when {
                            error.code == "TRAINING_ALREADY_ACTIVE" -> {
                                notices.show(R.string.active_workout_blocked)
                                load()
                            }
                            error.status == 409 -> {
                                notices.show(R.string.plan_outdated)
                                load()
                            }
                            else -> notices.show(R.string.command_failed)
                        }
                    }
                    else -> notices.show(R.string.command_failed)
                }
            } finally {
                _state.update { it.copy(starting = false) }
            }
        }
    }
}
