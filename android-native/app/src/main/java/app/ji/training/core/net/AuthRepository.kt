package app.ji.training.core.net

import app.ji.training.core.model.User
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

sealed interface AuthState {
    data object Loading : AuthState
    data object Anonymous : AuthState
    data class Authenticated(val user: User) : AuthState
    data class Error(val cause: Throwable) : AuthState
}

class AuthRepository(private val api: ApiClient) {
    private val _state = MutableStateFlow<AuthState>(AuthState.Loading)
    val state: StateFlow<AuthState> = _state.asStateFlow()

    init {
        api.onSessionExpired = { _state.value = AuthState.Anonymous }
    }

    suspend fun restore() {
        _state.value = AuthState.Loading
        if (!api.hasStoredSession()) {
            _state.value = AuthState.Anonymous
            return
        }
        try {
            val user = api.restoreSession()
            _state.value = if (user != null) AuthState.Authenticated(user) else AuthState.Anonymous
        } catch (expired: SessionExpiredException) {
            _state.value = AuthState.Anonymous
        } catch (error: Exception) {
            _state.value = AuthState.Error(error)
        }
    }

    suspend fun login(username: String, password: String) {
        val user = api.login(username, password)
        _state.value = AuthState.Authenticated(user)
    }

    suspend fun logout() {
        runCatching { api.logout() }
        _state.value = AuthState.Anonymous
    }
}
