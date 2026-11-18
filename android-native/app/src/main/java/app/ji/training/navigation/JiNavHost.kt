package app.ji.training.navigation

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import app.ji.training.core.AppContainer
import app.ji.training.core.model.User
import app.ji.training.core.ui.theme.JiTheme
import app.ji.training.feature.history.HistoryScreen
import app.ji.training.feature.profile.ProfileScreen
import app.ji.training.feature.training.PlanDetailScreen
import app.ji.training.feature.training.TrainingHomeScreen
import app.ji.training.feature.training.WorkoutScreen

@Composable
fun JiNavHost(container: AppContainer, user: User) {
    val nav = rememberNavController()
    val backStack by nav.currentBackStackEntryAsState()
    val route = backStack?.destination?.route
    val showBottomBar = route == "home" || route == "history" || route == "profile"

    fun switchTab(target: String) {
        nav.navigate(target) {
            popUpTo("home") { saveState = true }
            launchSingleTop = true
            restoreState = true
        }
    }

    Scaffold(
        containerColor = JiTheme.colors.ground,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = {
            if (showBottomBar) {
                JiBottomBar(currentRoute = route) { switchTab(it) }
            }
        },
    ) { padding ->
        NavHost(
            navController = nav,
            startDestination = "home",
            modifier = Modifier.padding(padding),
        ) {
            composable("home") {
                TrainingHomeScreen(
                    container = container,
                    user = user,
                    onOpenPlan = { nav.navigate("plan/$it") },
                    onOpenWorkout = { nav.navigate("workout/$it") },
                    onOpenProfile = { switchTab("profile") },
                )
            }
            composable(
                route = "plan/{planId}",
                arguments = listOf(navArgument("planId") { type = NavType.StringType }),
            ) { entry ->
                val planId = entry.arguments?.getString("planId").orEmpty()
                PlanDetailScreen(
                    container = container,
                    planId = planId,
                    onBack = { nav.popBackStack() },
                    onStarted = { workoutId ->
                        nav.navigate("workout/$workoutId") {
                            popUpTo("home")
                        }
                    },
                )
            }
            composable(
                route = "workout/{workoutId}",
                arguments = listOf(navArgument("workoutId") { type = NavType.StringType }),
            ) { entry ->
                val workoutId = entry.arguments?.getString("workoutId").orEmpty()
                WorkoutScreen(
                    container = container,
                    workoutId = workoutId,
                    onBack = { nav.popBackStack() },
                    onExitToHome = { nav.popBackStack("home", inclusive = false) },
                )
            }
            composable("history") {
                HistoryScreen(
                    container = container,
                    onOpenWorkout = { nav.navigate("workout/$it") },
                )
            }
            composable("profile") {
                ProfileScreen(container = container, user = user)
            }
        }
    }
}
