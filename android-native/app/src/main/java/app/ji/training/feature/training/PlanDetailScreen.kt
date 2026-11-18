package app.ji.training.feature.training

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.ji.training.R
import app.ji.training.core.AppContainer
import app.ji.training.core.model.Plan
import app.ji.training.core.model.PlanItem
import app.ji.training.core.ui.components.ErrorBlock
import app.ji.training.core.ui.components.LoadingBlock
import app.ji.training.core.ui.components.SectionHeader
import app.ji.training.core.ui.components.StatusChip
import app.ji.training.core.ui.components.ChipTone
import app.ji.training.core.ui.components.JiButton
import app.ji.training.core.ui.components.JiTopBar
import app.ji.training.core.ui.recordTypeLabel
import app.ji.training.core.ui.targetSummary
import app.ji.training.core.ui.theme.JiTheme
import app.ji.training.core.ui.viewModelFactoryOf

@Composable
fun PlanDetailScreen(
    container: AppContainer,
    planId: String,
    onBack: () -> Unit,
    onStarted: (String) -> Unit,
) {
    val vm: PlanDetailViewModel = viewModel(
        key = "plan-$planId",
        factory = viewModelFactoryOf { PlanDetailViewModel(container.api, container.notices, planId) },
    )
    val state by vm.state.collectAsStateWithLifecycle()
    val colors = JiTheme.colors

    LaunchedEffect(planId) {
        vm.started.collect(onStarted)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.ground),
    ) {
        JiTopBar(title = state.plan?.name ?: stringResource(R.string.plans_title), onBack = onBack)
        when {
            state.loading -> LoadingBlock(stringResource(R.string.loading), Modifier.weight(1f))
            state.error != null -> ErrorBlock(state.error, onRetry = vm::load, modifier = Modifier.weight(1f))
            state.plan != null -> {
                PlanContent(plan = state.plan!!, modifier = Modifier.weight(1f))
                StartBar(
                    plan = state.plan!!,
                    hasActiveWorkout = state.current != null,
                    starting = state.starting,
                    onStart = vm::start,
                )
            }
        }
    }
}

@Composable
private fun PlanContent(plan: Plan, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    val totalSets = plan.exercises.sumOf { it.sets.size }
    LazyColumn(
        modifier = modifier.fillMaxWidth(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 4.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text(text = plan.name, style = MaterialTheme.typography.headlineLarge)
            if (plan.notes.isNotBlank()) {
                Spacer(Modifier.height(8.dp))
                Text(
                    text = plan.notes,
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.muted,
                )
            }
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                StatCell(
                    label = stringResource(R.string.plan_summary_exercises),
                    value = plan.exercises.size.toString(),
                    modifier = Modifier.weight(1f),
                )
                StatCell(
                    label = stringResource(R.string.plan_total_sets),
                    value = totalSets.toString(),
                    modifier = Modifier.weight(1f),
                )
            }
        }
        item {
            Spacer(Modifier.height(8.dp))
            SectionHeader(title = stringResource(R.string.plan_exercises_title))
        }
        items(plan.exercises, key = { it.id }) { item ->
            ExerciseCard(item)
        }
    }
}

@Composable
private fun StatCell(label: String, value: String, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        color = colors.raised,
        contentColor = colors.ink,
    ) {
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp)) {
            Text(
                text = value,
                style = MaterialTheme.typography.headlineMedium,
                color = colors.ink,
            )
            Spacer(Modifier.height(2.dp))
            Text(text = label, style = MaterialTheme.typography.bodySmall, color = colors.muted)
        }
    }
}

@Composable
private fun ExerciseCard(item: PlanItem) {
    val colors = JiTheme.colors
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = colors.surface,
        contentColor = colors.ink,
        border = BorderStroke(1.dp, colors.border),
    ) {
        Column(modifier = Modifier.padding(18.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = item.name,
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.weight(1f),
                )
                StatusChip(
                    text = stringResource(recordTypeLabel(item.recordType)),
                    tone = ChipTone.Neutral,
                )
            }
            if (item.notes.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(
                    text = item.notes,
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.tertiary,
                )
            }
            Spacer(Modifier.height(10.dp))
            item.sets.forEachIndexed { index, target ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = stringResource(R.string.set_index, index + 1),
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.tertiary,
                        modifier = Modifier.weight(1f),
                    )
                    Text(
                        text = targetSummary(target.values, item.recordType),
                        style = MaterialTheme.typography.bodyMedium,
                        color = colors.ink,
                    )
                }
            }
            val rest = item.sets.firstOrNull()?.restSeconds ?: item.restSeconds.takeIf { it > 0 }
            if (rest != null && rest > 0) {
                Spacer(Modifier.height(4.dp))
                Text(
                    text = stringResource(R.string.rest_seconds, rest),
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.tertiary,
                )
            }
        }
    }
}

@Composable
private fun StartBar(plan: Plan, hasActiveWorkout: Boolean, starting: Boolean, onStart: () -> Unit) {
    val colors = JiTheme.colors
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
    ) {
        when {
            hasActiveWorkout -> Text(
                text = stringResource(R.string.active_workout_blocked),
                style = MaterialTheme.typography.bodySmall,
                color = colors.warning,
            )
            plan.exercises.isEmpty() -> Text(
                text = stringResource(R.string.add_exercises_first),
                style = MaterialTheme.typography.bodySmall,
                color = colors.tertiary,
            )
        }
        Spacer(Modifier.height(8.dp))
        JiButton(
            text = if (starting) {
                stringResource(R.string.starting_workout)
            } else {
                stringResource(R.string.start_workout)
            },
            onClick = onStart,
            modifier = Modifier.fillMaxWidth(),
            enabled = plan.exercises.isNotEmpty() && !hasActiveWorkout,
            loading = starting,
            arrow = true,
        )
    }
}
