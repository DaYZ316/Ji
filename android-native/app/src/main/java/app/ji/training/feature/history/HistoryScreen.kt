package app.ji.training.feature.history

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import app.ji.training.core.model.WorkoutStatus
import app.ji.training.core.model.WorkoutSummary
import app.ji.training.core.net.ApiClient
import app.ji.training.core.ui.components.EmptyBlock
import app.ji.training.core.ui.components.ErrorBlock
import app.ji.training.core.ui.components.LoadingBlock
import app.ji.training.core.ui.components.StatusChip
import app.ji.training.core.ui.components.ChipTone
import app.ji.training.core.ui.components.JiPillButton
import app.ji.training.core.ui.formatDateTime
import app.ji.training.core.ui.theme.JiTheme
import app.ji.training.core.ui.viewModelFactoryOf
import app.ji.training.core.ui.workoutStatusLabel

@Composable
fun HistoryScreen(
    container: AppContainer,
    onOpenWorkout: (String) -> Unit,
) {
    val vm: HistoryViewModel = viewModel(factory = viewModelFactoryOf { HistoryViewModel(container.api) })
    val state by vm.state.collectAsStateWithLifecycle()
    val colors = JiTheme.colors

    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { vm.refresh() }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.ground),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Column(Modifier.statusBarsPadding()) {
                Text(
                    text = stringResource(R.string.history_title),
                    style = MaterialTheme.typography.headlineLarge,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = stringResource(R.string.history_count, state.items.size),
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.tertiary,
                )
            }
        }
        when {
            state.loading -> item { LoadingBlock(stringResource(R.string.loading)) }
            state.error != null -> item {
                ErrorBlock(error = state.error, onRetry = vm::refresh)
            }
            state.items.isEmpty() -> item {
                EmptyBlock(
                    title = stringResource(R.string.history_empty_title),
                    hint = stringResource(R.string.history_empty_hint),
                )
            }
            else -> {
                items(state.items, key = { it.id }) { workout ->
                    HistoryRow(workout = workout, onClick = { onOpenWorkout(workout.id) })
                }
                if (state.page + 1 < state.totalPages) {
                    item {
                        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                            JiPillButton(
                                text = stringResource(R.string.history_load_more),
                                onClick = vm::loadMore,
                                enabled = !state.loadingMore,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun HistoryRow(workout: WorkoutSummary, onClick: () -> Unit) {
    val colors = JiTheme.colors
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(20.dp),
        color = colors.surface,
        contentColor = colors.ink,
        border = BorderStroke(1.dp, colors.border),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 18.dp, vertical = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = workout.name,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = formatDateTime(workout.startedAt),
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.tertiary,
                )
                if (workout.totalSets > 0) {
                    Text(
                        text = stringResource(R.string.history_sets, workout.completedSets, workout.totalSets),
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.muted,
                    )
                }
            }
            StatusChip(
                text = stringResource(workoutStatusLabel(workout.status)),
                tone = when (workout.status) {
                    WorkoutStatus.IN_PROGRESS, WorkoutStatus.PAUSED -> ChipTone.Accent
                    WorkoutStatus.COMPLETED -> ChipTone.Positive
                    WorkoutStatus.ENDED_EARLY -> ChipTone.Warning
                    WorkoutStatus.ABANDONED -> ChipTone.Negative
                },
            )
        }
    }
}
