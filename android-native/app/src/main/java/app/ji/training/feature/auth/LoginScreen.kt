package app.ji.training.feature.auth

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.ji.training.R
import app.ji.training.core.AppContainer
import app.ji.training.core.ui.components.JiButton
import app.ji.training.core.ui.components.JiTextField
import app.ji.training.core.ui.components.errorText
import app.ji.training.core.ui.theme.JiTheme
import app.ji.training.core.ui.viewModelFactoryOf
import androidx.compose.foundation.BorderStroke

@Composable
fun LoginScreen(container: AppContainer) {
    val vm: LoginViewModel = viewModel(factory = viewModelFactoryOf { LoginViewModel(container.auth) })
    val state by vm.state.collectAsStateWithLifecycle()
    val colors = JiTheme.colors
    val keyboard = LocalSoftwareKeyboardController.current
    val submit = {
        keyboard?.hide()
        vm.submit()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.ground)
            .statusBarsPadding()
            .navigationBarsPadding()
            .imePadding(),
    ) {
        Column(
            modifier = Modifier
                .align(Alignment.Center)
                .widthIn(max = 440.dp)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 40.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Image(
                painter = painterResource(R.drawable.ic_ji_mark),
                contentDescription = null,
                modifier = Modifier.size(52.dp),
            )
            Spacer(Modifier.height(16.dp))
            Text(text = stringResource(R.string.app_name), style = MaterialTheme.typography.displayLarge)
            Spacer(Modifier.height(8.dp))
            Text(
                text = stringResource(R.string.login_subtitle),
                style = MaterialTheme.typography.bodyMedium,
                color = colors.muted,
            )
            Spacer(Modifier.height(32.dp))
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                color = colors.surface,
                border = BorderStroke(1.dp, colors.border),
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    Text(text = stringResource(R.string.login_title), style = MaterialTheme.typography.titleLarge)
                    JiTextField(
                        value = state.username,
                        onValueChange = vm::onUsernameChange,
                        label = stringResource(R.string.login_username),
                        placeholder = stringResource(R.string.login_username_hint),
                        error = state.usernameError?.let { stringResource(it) },
                        enabled = !state.submitting,
                        imeAction = ImeAction.Next,
                    )
                    JiTextField(
                        value = state.password,
                        onValueChange = vm::onPasswordChange,
                        label = stringResource(R.string.login_password),
                        placeholder = stringResource(R.string.login_password_hint),
                        error = state.passwordError?.let { stringResource(it) },
                        enabled = !state.submitting,
                        password = true,
                        imeAction = ImeAction.Done,
                        onDone = submit,
                    )
                    state.submitError?.let { error ->
                        Text(
                            text = errorText(error) ?: stringResource(R.string.login_error_generic),
                            style = MaterialTheme.typography.bodySmall,
                            color = colors.negative,
                        )
                    }
                    JiButton(
                        text = if (state.submitting) {
                            stringResource(R.string.login_submitting)
                        } else {
                            stringResource(R.string.login_action)
                        },
                        onClick = submit,
                        modifier = Modifier.fillMaxWidth(),
                        loading = state.submitting,
                        enabled = !state.submitting,
                        arrow = true,
                    )
                }
            }
            Spacer(Modifier.height(24.dp))
            Text(
                text = stringResource(R.string.login_footer),
                style = MaterialTheme.typography.bodySmall,
                color = colors.tertiary,
            )
        }
    }
}
