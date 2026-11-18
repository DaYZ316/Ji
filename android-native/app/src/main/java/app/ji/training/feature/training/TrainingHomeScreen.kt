package app.ji.training.feature.training

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.ji.training.R
import app.ji.training.core.AppContainer
import app.ji.training.core.model.PlanSummary
import app.ji.training.core.model.Session
import app.ji.training.core.model.User
import app.ji.training.core.ui.components.EmptyBlock
import app.ji.training.core.ui.components.ErrorBlock
import app.ji.training.core.ui.components.LoadingBlock
import app.ji.training.core.ui.components.SectionHeader
import app.ji.training.core.ui.components.StatusChip
import app.ji.training.core.ui.components.ChevronRightIcon
import app.ji.training.core.ui.components.ChipTone
import app.ji.training.core.ui.components.JiButton
import app.ji.training.core.ui.components.JiPillButton
import app.ji.training.core.ui.formatDate
import app.ji.training.core.ui.theme.JiTheme
import app.ji.training.core.ui.viewModelFactoryOf
import app.ji.training.core.ui.workoutStatusLabel

@Composable
fun TrainingHomeScreen(
    container: AppContainer,
    user: User,
    onOpenPlan: (String) -> Unit,
    onOpenWorkout: (String) -> Unit,
    onOpenProfile: () -> Unit,
) {
    val vm: TrainingHomeViewModel = viewModel(factory = viewModelFactoryOf { TrainingHomeViewModel(container.api) })
    val state by vm.state.collectAsStateWithLifecycle()
    val colors = JiTheme.colors

    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { vm.refresh(silent = true) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.ground),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                HomeHeader(
                    username = user.username,
                    onOpenProfile = onOpenProfile,
                    modifier = Modifier.statusBarsPadding(),
                )
            }
            state.current?.let { session ->
                item {
                    CurrentWorkoutCard(
                        session = session,
                        onContinue = { onOpenWorkout(session.id) },
                    )
                }
            }
            item {
                Spacer(Modifier.height(8.dp))
                SectionHeader(
                    title = stringResource(R.string.plans_title),
                    trailing = stringResource(R.string.plans_count, state.plans.size),
                )
            }
            when {
                state.loading -> item { LoadingBlock(stringResource(R.string.loading)) }
                state.error != null -> item {
                    ErrorBlock(error = state.error, onRetry = { vm.refresh() })
                }
                state.plans.isEmpty() -> item {
                    EmptyBlock(
                        title = stringResource(R.string.plans_empty_title),
                        hint = stringResource(R.string.plans_empty_hint),
                    )
                }
                else -> items(state.plans, key = { it.id }) { plan ->
                    PlanRow(plan = plan, onClick = { onOpenPlan(plan.id) })
                }
            }
        }
    }
}

@Composable
private fun HomeHeader(username: String, onOpenProfile: () -> Unit, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(top = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(text = stringResource(R.string.training_title), style = MaterialTheme.typography.headlineLarge)
            Spacer(Modifier.height(4.dp))
            Text(
                text = stringResource(R.string.login_subtitle),
                style = MaterialTheme.typography.bodySmall,
                color = colors.tertiary,
            )
        }
        Surface(
            modifier = Modifier
                .size(42.dp)
                .clickable(onClick = onOpenProfile),
            shape = CircleShape,
            color = colors.raised,
            contentColor = colors.ink,
        ) {
            Box(contentAlignment = Alignment.Center) {
                Text(
                    text = username.take(1).uppercase(),
                    style = MaterialTheme.typography.titleMedium,
                )
            }
        }
    }
}

@Composable
private fun CurrentWorkoutCard(session: Session, onContinue: () -> Unit) {
    val colors = JiTheme.colors
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = colors.brandSoft,
        contentColor = colors.ink,
    ) {
        Column(modifier = Modifier.padding(18.dp)) {
            StatusChip(
                text = stringResource(workoutStatusLabel(session.status)),
                tone = ChipTone.Accent,
            )
            Spacer(Modifier.height(10.dp))
            Text(
                text = stringResource(R.string.current_workout_label),
                style = MaterialTheme.typography.bodySmall,
                color = colors.brandInk,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = session.name,
                style = MaterialTheme.typography.titleLarge,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(12.dp))
            JiPillButton(
                text = stringResource(R.string.continue_workout),
                onClick = onContinue,
                filled = true,
            )
        }
    }
}

@Composable
private fun PlanRow(plan: PlanSummary, onClick: () -> Unit) {
    val colors = JiTheme.colors
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(20.dp),
        color = colors.surface,
        contentColor = colors.ink,
        border = androidx.compose.foundation.BorderStroke(1.dp, colors.border),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 18.dp, vertical = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = plan.name,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = stringResource(R.string.plan_exercise_count, plan.exerciseCount) +
                        " · " + stringResource(R.string.plan_updated, formatDate(plan.updatedAt)),
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.tertiary,
                )
            }
            ChevronRightIcon(colors.tertiary, Modifier.size(18.dp))
        }
    }
}
