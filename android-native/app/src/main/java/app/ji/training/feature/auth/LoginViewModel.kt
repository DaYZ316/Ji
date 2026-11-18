package app.ji.training.feature.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import app.ji.training.R
import app.ji.training.core.net.AuthRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class LoginUiState(
    val username: String = "",
    val password: String = "",
    val submitting: Boolean = false,
    val usernameError: Int? = null,
    val passwordError: Int? = null,
    val submitError: Throwable? = null,
)

class LoginViewModel(private val auth: AuthRepository) : ViewModel() {
    private val _state = MutableStateFlow(LoginUiState())
    val state: StateFlow<LoginUiState> = _state.asStateFlow()

    fun onUsernameChange(value: String) {
        _state.update { it.copy(username = value, usernameError = null, submitError = null) }
    }

    fun onPasswordChange(value: String) {
        _state.update { it.copy(password = value, passwordError = null, submitError = null) }
    }

    fun submit() {
        val current = _state.value
        if (current.submitting) return
        val usernameError = when {
            current.username.isBlank() -> R.string.login_username_required
            !USERNAME.matches(current.username.trim()) -> R.string.login_username_invalid
            else -> null
        }
        val passwordError = if (current.password.isEmpty()) R.string.login_password_required else null
        if (usernameError != null || passwordError != null) {
            _state.update { it.copy(usernameError = usernameError, passwordError = passwordError) }
            return
        }
        _state.update { it.copy(submitting = true, submitError = null) }
        viewModelScope.launch {
            try {
                auth.login(current.username.trim(), current.password)
            } catch (error: Exception) {
                _state.update { it.copy(submitting = false, submitError = error) }
            }
        }
    }

    private companion object {
        val USERNAME = Regex("[A-Za-z0-9_]{3,32}")
    }
}
