package app.ji.training.feature.training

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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.ji.training.R
import app.ji.training.core.AppContainer
import app.ji.training.core.model.Session
import app.ji.training.core.model.SetStatus
import app.ji.training.core.model.SetView
import app.ji.training.core.model.WorkoutItem
import app.ji.training.core.ui.components.ErrorBlock
import app.ji.training.core.ui.components.LoadingBlock
import app.ji.training.core.ui.components.SectionHeader
import app.ji.training.core.ui.components.StatusChip
import app.ji.training.core.ui.activeSeconds
import app.ji.training.core.ui.cleanNumber
import app.ji.training.core.ui.components.ChipTone
import app.ji.training.core.ui.components.JiBackButton
import app.ji.training.core.ui.components.JiButton
import app.ji.training.core.ui.components.JiPillButton
import app.ji.training.core.ui.components.JiTextField
import app.ji.training.core.ui.components.MoreIcon
import app.ji.training.core.ui.components.PauseIcon
import app.ji.training.core.ui.components.PlayIcon
import app.ji.training.core.ui.formatClock
import app.ji.training.core.ui.parseInstant
import app.ji.training.core.ui.targetSummary
import app.ji.training.core.ui.theme.JiFigureStyle
import app.ji.training.core.ui.theme.JiTheme
import app.ji.training.core.ui.recordTypeLabel
import app.ji.training.core.ui.viewModelFactoryOf
import app.ji.training.core.ui.workoutStatusLabel
import java.time.Instant

@Composable
fun WorkoutScreen(
    container: AppContainer,
    workoutId: String,
    onBack: () -> Unit,
    onExitToHome: () -> Unit,
) {
    val vm: WorkoutViewModel = viewModel(
        key = "workout-$workoutId",
        factory = viewModelFactoryOf { WorkoutViewModel(container.api, container.notices, workoutId) },
    )
    val state by vm.state.collectAsStateWithLifecycle()
    val colors = JiTheme.colors
    val view = LocalView.current
    var pendingFinish by remember { mutableStateOf<String?>(null) }

    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { vm.sync() }
    DisposableEffect(Unit) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.ground)
            .imePadding(),
    ) {
        WorkoutTopBar(
            session = state.session,
            busy = state.busy,
            onBack = onBack,
            onPause = vm::pause,
            onResume = vm::resume,
            onFinish = { pendingFinish = it },
        )
        val session = state.session
        when {
            state.loading -> LoadingBlock(stringResource(R.string.loading), Modifier.weight(1f))
            state.error != null && session == null -> ErrorBlock(
                error = state.error,
                onRetry = vm::load,
                modifier = Modifier.weight(1f),
            )
            session != null -> WorkoutContent(
                state = state,
                onStartSet = vm::startSet,
                onCompleteSet = vm::completeSet,
                onSkipSet = vm::skipSet,
                onResume = vm::resume,
                onInput = vm::updateInput,
                onExitToHome = onExitToHome,
                modifier = Modifier.weight(1f),
            )
        }
    }

    pendingFinish?.let { action ->
        val title = when (action) {
            "FINISH" -> R.string.confirm_finish_title
            "END_EARLY" -> R.string.confirm_end_early_title
            else -> R.string.confirm_abandon_title
        }
        val body = when (action) {
            "FINISH" -> R.string.confirm_finish_body
            "END_EARLY" -> R.string.confirm_end_early_body
            else -> R.string.confirm_abandon_body
        }
        AlertDialog(
            onDismissRequest = { pendingFinish = null },
            containerColor = colors.surface,
            title = { Text(stringResource(title), style = MaterialTheme.typography.titleLarge) },
            text = { Text(stringResource(body), style = MaterialTheme.typography.bodyMedium) },
            confirmButton = {
                TextButton(onClick = {
                    pendingFinish = null
                    vm.finish(action)
                }) {
                    Text(stringResource(R.string.confirm))
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingFinish = null }) {
                    Text(stringResource(R.string.cancel))
                }
            },
        )
    }
}

@Composable
private fun WorkoutTopBar(
    session: Session?,
    busy: Boolean,
    onBack: () -> Unit,
    onPause: () -> Unit,
    onResume: () -> Unit,
    onFinish: (String) -> Unit,
) {
    val colors = JiTheme.colors
    var menuOpen by remember { mutableStateOf(false) }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        JiBackButton(onClick = onBack)
        Spacer(Modifier.width(12.dp))
        Text(
            text = session?.name ?: stringResource(R.string.training_title),
            style = MaterialTheme.typography.titleMedium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        if (session != null && session.isOpen) {
            val paused = session.status == app.ji.training.core.model.WorkoutStatus.PAUSED
            Surface(
                modifier = Modifier.size(40.dp),
                shape = CircleShape,
                color = colors.surface,
                contentColor = colors.ink,
                border = BorderStroke(1.dp, colors.border),
            ) {
                Box(
                    modifier = Modifier.clickable(enabled = !busy) {
                        if (paused) onResume() else onPause()
                    },
                    contentAlignment = Alignment.Center,
                ) {
                    if (paused) {
                        PlayIcon(colors.ink, Modifier.size(16.dp))
                    } else {
                        PauseIcon(colors.ink, Modifier.size(16.dp))
                    }
                }
            }
            Spacer(Modifier.width(8.dp))
            Box {
                Surface(
                    modifier = Modifier.size(40.dp),
                    shape = CircleShape,
                    color = colors.surface,
                    contentColor = colors.ink,
                    border = BorderStroke(1.dp, colors.border),
                ) {
                    Box(
                        modifier = Modifier.clickable { menuOpen = true },
                        contentAlignment = Alignment.Center,
                    ) {
                        MoreIcon(colors.ink, Modifier.size(18.dp))
                    }
                }
                DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                    if (paused) {
                        DropdownMenuItem(
                            text = { Text(stringResource(R.string.workout_resume)) },
                            onClick = {
                                menuOpen = false
                                onResume()
                            },
                        )
                    } else {
                        DropdownMenuItem(
                            text = { Text(stringResource(R.string.workout_pause)) },
                            onClick = {
                                menuOpen = false
                                onPause()
                            },
                        )
                    }
                    DropdownMenuItem(
                        text = { Text(stringResource(R.string.workout_finish)) },
                        onClick = {
                            menuOpen = false
                            onFinish("FINISH")
                        },
                    )
                    DropdownMenuItem(
                        text = { Text(stringResource(R.string.workout_end_early)) },
                        onClick = {
                            menuOpen = false
                            onFinish("END_EARLY")
                        },
                    )
                    DropdownMenuItem(
                        text = { Text(stringResource(R.string.workout_abandon)) },
                        onClick = {
                            menuOpen = false
                            onFinish("ABANDON")
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun WorkoutContent(
    state: WorkoutUiState,
    onStartSet: (String) -> Unit,
    onCompleteSet: (String) -> Unit,
    onSkipSet: (String) -> Unit,
    onResume: () -> Unit,
    onInput: (String, InputField, String) -> Unit,
    onExitToHome: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val session = state.session ?: return
    val colors = JiTheme.colors
    val now = state.now
    val pauses = session.pauses.map { it.startedAt to it.endedAt }
    val elapsed = activeSeconds(session.startedAt, session.endedAt?.let(::parseInstant) ?: now, pauses)
    val rest = session.openRest
    val restRemaining = rest?.let { it.targetSeconds - activeSeconds(it.startedAt, now, pauses) }
    val current = session.currentSet
    val paused = session.status == app.ji.training.core.model.WorkoutStatus.PAUSED

    LazyColumn(
        modifier = modifier.fillMaxWidth(),
        contentPadding = PaddingValues(start = 20.dp, end = 20.dp, top = 4.dp, bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            SummaryCard(session = session, elapsed = elapsed)
        }
        if (!session.isOpen) {
            item { ResultCard(session = session, elapsed = elapsed, onExitToHome = onExitToHome) }
        } else {
            if (rest != null) {
                item { RestCard(remaining = restRemaining ?: 0.0) }
            }
            if (paused) {
                item { PausedCard(onResume = onResume) }
            }
            if (current != null) {
                item {
                    CurrentSetCard(
                        exercise = current.first,
                        set = current.second,
                        now = now,
                        pauses = pauses,
                        state = state,
                        paused = paused,
                        onStartSet = onStartSet,
                        onCompleteSet = onCompleteSet,
                        onSkipSet = onSkipSet,
                        onInput = onInput,
                    )
                }
            }
            item {
                Spacer(Modifier.height(4.dp))
                SectionHeader(title = stringResource(R.string.workout_all_sets))
            }
            session.exercises.forEach { exercise ->
                item(key = exercise.id) {
                    ExerciseSetsCard(
                        exercise = exercise,
                        currentSetId = current?.second?.id,
                        now = now,
                        pauses = pauses,
                    )
                }
            }
        }
        item { Spacer(Modifier.navigationBarsPadding()) }
    }
}

@Composable
private fun SummaryCard(session: Session, elapsed: Double) {
    val colors = JiTheme.colors
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = colors.surface,
        contentColor = colors.ink,
        border = BorderStroke(1.dp, colors.border),
    ) {
        Row(
            modifier = Modifier.padding(18.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                StatusChip(
                    text = stringResource(workoutStatusLabel(session.status)),
                    tone = if (session.isOpen) ChipTone.Accent else ChipTone.Neutral,
                )
                Spacer(Modifier.height(10.dp))
                Text(
                    text = formatClock(elapsed),
                    style = JiFigureStyle,
                    color = colors.ink,
                )
                Text(
                    text = stringResource(R.string.workout_elapsed),
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.tertiary,
                )
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    text = "${session.completedSets} / ${session.totalSets}",
                    style = MaterialTheme.typography.headlineMedium,
                    color = colors.ink,
                )
                Text(
                    text = stringResource(R.string.plan_total_sets),
                    style = MaterialTheme.typography.bodySmall,
                    color = colors.tertiary,
                )
            }
        }
    }
}

@Composable
private fun ResultCard(session: Session, elapsed: Double, onExitToHome: () -> Unit) {
    val colors = JiTheme.colors
    val title = when (session.status) {
        app.ji.training.core.model.WorkoutStatus.COMPLETED -> R.string.workout_finished_title
        app.ji.training.core.model.WorkoutStatus.ENDED_EARLY -> R.string.workout_ended_title
        else -> R.string.workout_abandoned_title
    }
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = colors.raised,
        contentColor = colors.ink,
    ) {
        Column(modifier = Modifier.padding(20.dp)) {
            Text(text = stringResource(title), style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(8.dp))
            Text(
                text = stringResource(R.string.workout_result_sets, session.completedSets, session.totalSets),
                style = MaterialTheme.typography.bodyMedium,
                color = colors.muted,
            )
            Text(
                text = stringResource(R.string.workout_result_time, formatClock(elapsed)),
                style = MaterialTheme.typography.bodyMedium,
                color = colors.muted,
            )
            Spacer(Modifier.height(16.dp))
            JiButton(
                text = stringResource(R.string.workout_back_home),
                onClick = onExitToHome,
                modifier = Modifier.fillMaxWidth(),
                arrow = true,
            )
        }
    }
}

@Composable
private fun RestCard(remaining: Double) {
    val colors = JiTheme.colors
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = colors.brandSoft,
        contentColor = colors.brandInk,
    ) {
        Row(
            modifier = Modifier.padding(18.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = stringResource(R.string.workout_resting),
                    style = MaterialTheme.typography.labelMedium,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = formatClock(remaining),
                    style = JiFigureStyle,
                    color = colors.brandInk,
                )
            }
            if (remaining <= 0) {
                StatusChip(
                    text = stringResource(R.string.rest_ready_short),
                    tone = ChipTone.Positive,
                )
            }
        }
    }
}

@Composable
private fun PausedCard(onResume: () -> Unit) {
    val colors = JiTheme.colors
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = colors.warningBg,
        contentColor = colors.warning,
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = stringResource(R.string.workout_paused),
                style = MaterialTheme.typography.titleSmall,
                modifier = Modifier.weight(1f),
            )
            JiPillButton(text = stringResource(R.string.workout_resume), onClick = onResume)
        }
    }
}

@Composable
private fun CurrentSetCard(
    exercise: WorkoutItem,
    set: SetView,
    now: Instant,
    pauses: List<Pair<String, String?>>,
    state: WorkoutUiState,
    paused: Boolean,
    onStartSet: (String) -> Unit,
    onCompleteSet: (String) -> Unit,
    onSkipSet: (String) -> Unit,
    onInput: (String, InputField, String) -> Unit,
) {
    val colors = JiTheme.colors
    val draft = state.inputs[set.id] ?: InputDraft(
        weight = cleanNumber(set.target.weight) ?: "",
        reps = set.target.reps?.toString() ?: "",
        duration = cleanNumber(set.target.durationSeconds) ?: "",
        distance = cleanNumber(set.target.distanceMeters) ?: "",
    )
    val editable = !state.busy && !paused
    val running = set.status == SetStatus.RUNNING
    val setElapsed = if (running) activeSeconds(set.startedAt, now, pauses) else null
    val position = exercise.sets.indexOfFirst { it.id == set.id } + 1

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = colors.surface,
        contentColor = colors.ink,
        border = BorderStroke(1.dp, colors.primary),
    ) {
        Column(modifier = Modifier.padding(18.dp)) {
            Row(verticalAlignment = Alignment.Top) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(text = exercise.name, style = MaterialTheme.typography.titleLarge)
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = stringResource(recordTypeLabel(exercise.recordType)),
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.tertiary,
                    )
                }
                Text(
                    text = stringResource(R.string.workout_set_position, position, exercise.sets.size),
                    style = MaterialTheme.typography.labelMedium,
                    color = colors.muted,
                )
            }
            Spacer(Modifier.height(12.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = stringResource(R.string.workout_target, targetSummary(set.target, exercise.recordType)),
                    style = MaterialTheme.typography.bodyMedium,
                    color = colors.muted,
                    modifier = Modifier.weight(1f),
                )
                if (setElapsed != null) {
                    Text(
                        text = formatClock(setElapsed),
                        style = MaterialTheme.typography.titleMedium,
                        color = colors.brandInk,
                    )
                }
            }
            Spacer(Modifier.height(14.dp))
            ValueInputs(
                recordType = exercise.recordType,
                draft = draft,
                enabled = editable,
                onInput = { field, text -> onInput(set.id, field, text) },
            )
            Spacer(Modifier.height(16.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                JiButton(
                    text = if (running) {
                        stringResource(R.string.workout_complete_set)
                    } else {
                        stringResource(R.string.workout_start_set)
                    },
                    onClick = {
                        if (running) onCompleteSet(set.id) else onStartSet(set.id)
                    },
                    modifier = Modifier.weight(1f),
                    enabled = !state.busy && !paused,
                    loading = state.busy,
                    arrow = true,
                )
                JiPillButton(
                    text = stringResource(R.string.workout_skip_set),
                    onClick = { onSkipSet(set.id) },
                    enabled = !state.busy && !paused,
                )
            }
        }
    }
}

@Composable
private fun ValueInputs(
    recordType: String,
    draft: InputDraft,
    enabled: Boolean,
    onInput: (InputField, String) -> Unit,
) {
    val fields = when (recordType) {
        "WEIGHT_REPS" -> listOf(
            InputField.Weight to R.string.record_weight,
            InputField.Reps to R.string.record_reps,
        )
        "BODYWEIGHT_REPS" -> listOf(InputField.Reps to R.string.record_reps)
        "ASSISTED_REPS" -> listOf(
            InputField.Weight to R.string.record_assistance,
            InputField.Reps to R.string.record_reps,
        )
        "DURATION" -> listOf(InputField.Duration to R.string.record_duration)
        "WEIGHT_DURATION" -> listOf(
            InputField.Weight to R.string.record_weight,
            InputField.Duration to R.string.record_duration,
        )
        "DISTANCE_DURATION" -> listOf(
            InputField.Distance to R.string.record_distance,
            InputField.Duration to R.string.record_duration,
        )
        else -> listOf(InputField.Reps to R.string.record_reps)
    }
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        fields.forEach { (field, labelRes) ->
            val value = when (field) {
                InputField.Weight -> draft.weight
                InputField.Reps -> draft.reps
                InputField.Duration -> draft.duration
                InputField.Distance -> draft.distance
            }
            JiTextField(
                value = value,
                onValueChange = { onInput(field, it) },
                label = stringResource(labelRes),
                modifier = Modifier.weight(1f),
                enabled = enabled,
                keyboardType = if (field == InputField.Reps) KeyboardType.Number else KeyboardType.Decimal,
                singleLine = true,
            )
        }
    }
}

@Composable
private fun ExerciseSetsCard(
    exercise: WorkoutItem,
    currentSetId: String?,
    now: Instant,
    pauses: List<Pair<String, String?>>,
) {
    val colors = JiTheme.colors
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        color = colors.surface,
        contentColor = colors.ink,
        border = BorderStroke(1.dp, colors.border),
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text(text = exercise.name, style = MaterialTheme.typography.titleSmall)
            Spacer(Modifier.height(6.dp))
            exercise.sets.forEachIndexed { index, set ->
                val current = set.id == currentSetId
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            color = if (current) colors.selected else colors.surface,
                            shape = RoundedCornerShape(12.dp),
                        )
                        .padding(horizontal = 8.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = stringResource(R.string.set_index, index + 1),
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.tertiary,
                        modifier = Modifier.width(56.dp),
                    )
                    Text(
                        text = targetSummary(
                            if (set.status == SetStatus.COMPLETED) set.actual else set.target,
                            exercise.recordType,
                        ),
                        style = MaterialTheme.typography.bodySmall,
                        color = colors.muted,
                        modifier = Modifier.weight(1f),
                    )
                    if (set.status == SetStatus.RUNNING && set.startedAt != null) {
                        Text(
                            text = formatClock(activeSeconds(set.startedAt, now, pauses)),
                            style = MaterialTheme.typography.labelSmall,
                            color = colors.brandInk,
                        )
                        Spacer(Modifier.width(8.dp))
                    }
                    StatusChip(
                        text = stringResource(setStatusLabel(set.status)),
                        tone = setStatusTone(set.status),
                    )
                }
            }
        }
    }
}

private fun setStatusLabel(status: SetStatus): Int = when (status) {
    SetStatus.PENDING -> R.string.set_status_pending
    SetStatus.RUNNING -> R.string.set_status_running
    SetStatus.COMPLETED -> R.string.set_status_completed
    SetStatus.SKIPPED -> R.string.set_status_skipped
    SetStatus.UNFINISHED -> R.string.set_status_unfinished
}

private fun setStatusTone(status: SetStatus): ChipTone = when (status) {
    SetStatus.PENDING -> ChipTone.Neutral
    SetStatus.RUNNING -> ChipTone.Accent
    SetStatus.COMPLETED -> ChipTone.Positive
    SetStatus.SKIPPED -> ChipTone.Warning
    SetStatus.UNFINISHED -> ChipTone.Negative
}
