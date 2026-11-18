package app.ji.training.feature.history

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.ji.training.core.model.WorkoutSummary
import app.ji.training.core.net.ApiClient
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class HistoryUiState(
    val loading: Boolean = true,
    val items: List<WorkoutSummary> = emptyList(),
    val page: Int = 0,
    val totalPages: Int = 0,
    val loadingMore: Boolean = false,
    val error: Throwable? = null,
)

class HistoryViewModel(private val api: ApiClient) : ViewModel() {
    private val _state = MutableStateFlow(HistoryUiState())
    val state: StateFlow<HistoryUiState> = _state.asStateFlow()

    private var running = false

    init {
        refresh()
    }

    fun refresh() {
        if (running) return
        running = true
        _state.update { it.copy(loading = it.items.isEmpty(), error = null) }
        viewModelScope.launch {
            try {
                val history = api.history(page = 0, size = PAGE_SIZE)
                _state.update {
                    it.copy(
                        loading = false,
                        items = history.items,
                        page = history.page,
                        totalPages = history.totalPages,
                        error = null,
                    )
                }
            } catch (error: Exception) {
                _state.update { it.copy(loading = false, error = if (it.items.isEmpty()) error else null) }
            } finally {
                running = false
            }
        }
    }

    fun loadMore() {
        val current = _state.value
        if (current.loadingMore || current.loading) return
        if (current.page + 1 >= current.totalPages) return
        _state.update { it.copy(loadingMore = true) }
        viewModelScope.launch {
            try {
                val history = api.history(page = current.page + 1, size = PAGE_SIZE)
                _state.update {
                    it.copy(
                        loadingMore = false,
                        items = it.items + history.items,
                        page = history.page,
                        totalPages = history.totalPages,
                    )
                }
            } catch (_: Exception) {
                _state.update { it.copy(loadingMore = false) }
            }
        }
    }

    private companion object {
        const val PAGE_SIZE = 20
    }
}
