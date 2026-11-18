package app.ji.training

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.ji.training.core.AppContainer
import app.ji.training.core.net.AuthState
import app.ji.training.core.ui.SessionErrorScreen
import app.ji.training.core.ui.SplashContent
import app.ji.training.core.ui.theme.JiTheme
import app.ji.training.feature.auth.LoginScreen
import app.ji.training.navigation.JiNavHost
import kotlinx.coroutines.launch

@Composable
fun JiRoot(container: AppContainer) {
    val authState by container.auth.state.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }
    val context = LocalContext.current
    val colors = JiTheme.colors

    LaunchedEffect(Unit) {
        if (container.auth.state.value is AuthState.Loading) container.auth.restore()
    }
    LaunchedEffect(container) {
        container.notices.events.collect { notice ->
            snackbar.showSnackbar(context.getString(notice.messageRes, *notice.args.toTypedArray()))
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.ground),
    ) {
        when (val state = authState) {
            AuthState.Loading -> SplashContent()
            is AuthState.Error -> SessionErrorScreen(state.cause) {
                scope.launch { container.auth.restore() }
            }
            AuthState.Anonymous -> LoginScreen(container)
            is AuthState.Authenticated -> JiNavHost(container, state.user)
        }
        SnackbarHost(
            hostState = snackbar,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(start = 16.dp, end = 16.dp, bottom = 80.dp),
        ) { data ->
            Snackbar(
                snackbarData = data,
                shape = RoundedCornerShape(14.dp),
                containerColor = colors.surface,
                contentColor = colors.ink,
            )
        }
    }
}
