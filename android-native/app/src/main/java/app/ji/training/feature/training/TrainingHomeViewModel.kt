package app.ji.training.feature.training

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.ji.training.core.model.PlanSummary
import app.ji.training.core.model.Session
import app.ji.training.core.net.ApiClient
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class TrainingHomeUiState(
    val loading: Boolean = true,
    val plans: List<PlanSummary> = emptyList(),
    val current: Session? = null,
    val error: Throwable? = null,
)

class TrainingHomeViewModel(private val api: ApiClient) : ViewModel() {
    private val _state = MutableStateFlow(TrainingHomeUiState())
    val state: StateFlow<TrainingHomeUiState> = _state.asStateFlow()

    private var running = false

    init {
        refresh()
    }

    fun refresh(silent: Boolean = false) {
        if (running) return
        running = true
        if (!silent) {
            _state.update { it.copy(loading = it.plans.isEmpty() && it.current == null, error = null) }
        }
        viewModelScope.launch {
            try {
                val plans = async { api.plans() }
                val current = async { api.currentWorkout() }
                val planList = plans.await()
                val activeWorkout = current.await()
                _state.update {
                    it.copy(
                        loading = false,
                        plans = planList,
                        current = activeWorkout,
                        error = null,
                    )
                }
            } catch (error: Exception) {
                _state.update { it.copy(loading = false, error = if (it.plans.isEmpty()) error else null) }
            } finally {
                running = false
            }
        }
    }
}
