package app.ji.training.core.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import app.ji.training.R
import app.ji.training.core.net.ApiException
import app.ji.training.core.net.NetworkException
import app.ji.training.core.ui.theme.JiMotion
import app.ji.training.core.ui.theme.JiTheme

@Composable
fun JiButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    arrow: Boolean = false,
) {
    val colors = JiTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && enabled && !loading) 0.985f else 1f,
        animationSpec = tween(JiMotion.pressMs, easing = JiMotion.easeOut),
        label = "buttonScale",
    )
    Button(
        onClick = onClick,
        enabled = enabled && !loading,
        modifier = modifier
            .height(52.dp)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            },
        shape = CircleShape,
        interactionSource = interaction,
        colors = ButtonDefaults.buttonColors(
            containerColor = colors.buttonBackground,
            contentColor = colors.buttonForeground,
            disabledContainerColor = colors.disabledBackground,
            disabledContentColor = colors.disabledText,
        ),
        contentPadding = PaddingValues(horizontal = 24.dp, vertical = 0.dp),
        elevation = ButtonDefaults.buttonElevation(0.dp, 0.dp, 0.dp, 0.dp, 0.dp),
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                text = text,
                style = MaterialTheme.typography.labelLarge,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (loading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(16.dp),
                    strokeWidth = 2.dp,
                    color = colors.buttonForeground,
                )
            } else if (arrow) {
                ArrowRightIcon(colors.buttonForeground, Modifier.size(18.dp))
            }
        }
    }
}

@Composable
fun JiPillButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    filled: Boolean = false,
) {
    val colors = JiTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val container = when {
        !enabled -> colors.disabledBackground
        filled -> colors.buttonBackground
        pressed -> colors.raised
        else -> colors.surface
    }
    val content = when {
        !enabled -> colors.disabledText
        filled -> colors.buttonForeground
        else -> colors.ink
    }
    Surface(
        modifier = modifier
            .height(40.dp)
            .clip(CircleShape),
        color = container,
        contentColor = content,
        shape = CircleShape,
        border = if (filled) null else BorderStroke(1.dp, colors.border),
    ) {
        Box(
            modifier = Modifier
                .clickable(
                    enabled = enabled,
                    interactionSource = interaction,
                    indication = null,
                    onClick = onClick,
                )
                .padding(horizontal = 18.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(text = text, style = MaterialTheme.typography.labelMedium, maxLines = 1)
        }
    }
}

@Composable
fun JiTextButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val colors = JiTheme.colors
    TextButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier,
        colors = ButtonDefaults.textButtonColors(
            contentColor = colors.ink,
            disabledContentColor = colors.disabledText,
        ),
        contentPadding = PaddingValues(horizontal = 8.dp),
    ) {
        Text(text = text, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun JiBackButton(onClick: () -> Unit, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    Surface(
        modifier = modifier.height(40.dp),
        shape = CircleShape,
        color = colors.surface,
        contentColor = colors.ink,
        border = BorderStroke(1.dp, colors.border),
    ) {
        Row(
            modifier = Modifier
                .clickable(onClick = onClick)
                .padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            ChevronLeftIcon(colors.ink, Modifier.size(16.dp))
            Text(text = stringResource(R.string.back), style = MaterialTheme.typography.labelMedium)
        }
    }
}

@Composable
fun JiTopBar(
    title: String,
    onBack: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
    actions: @Composable RowScope.() -> Unit = {},
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .heightIn(min = 64.dp)
            .padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (onBack != null) {
            JiBackButton(onBack)
            Spacer(Modifier.width(12.dp))
        }
        Text(
            text = title,
            style = MaterialTheme.typography.titleMedium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            content = actions,
        )
    }
}

@Composable
fun JiTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    error: String? = null,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = ImeAction.Next,
    onDone: (() -> Unit)? = null,
    enabled: Boolean = true,
    password: Boolean = false,
    singleLine: Boolean = true,
    minLines: Int = 1,
) {
    val colors = JiTheme.colors
    Column(modifier = modifier) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = colors.muted,
        )
        Spacer(Modifier.height(6.dp))
        val shape = RoundedCornerShape(16.dp)
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier.fillMaxWidth(),
            enabled = enabled,
            singleLine = singleLine,
            minLines = minLines,
            shape = shape,
            placeholder = placeholder?.let {
                { Text(it, color = colors.tertiary, style = MaterialTheme.typography.bodyLarge) }
            },
            textStyle = MaterialTheme.typography.bodyLarge,
            visualTransformation = if (password) PasswordVisualTransformation() else VisualTransformation.None,
            keyboardOptions = KeyboardOptions(
                keyboardType = if (password) KeyboardType.Password else keyboardType,
                imeAction = imeAction,
            ),
            keyboardActions = KeyboardActions(onDone = { onDone?.invoke() }),
            isError = error != null,
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = colors.inputBackground,
                unfocusedContainerColor = colors.inputBackground,
                disabledContainerColor = colors.disabledBackground,
                focusedBorderColor = colors.ink,
                unfocusedBorderColor = colors.inputBorder,
                errorBorderColor = colors.negative,
                focusedTextColor = colors.ink,
                unfocusedTextColor = colors.ink,
                disabledTextColor = colors.disabledText,
                cursorColor = colors.primary,
            ),
        )
        if (error != null) {
            Spacer(Modifier.height(6.dp))
            Text(
                text = error,
                style = MaterialTheme.typography.bodySmall,
                color = colors.negative,
            )
        }
    }
}

@Composable
fun SectionHeader(title: String, trailing: String? = null, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text = title, style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
        if (trailing != null) {
            Text(text = trailing, style = MaterialTheme.typography.bodySmall, color = colors.tertiary)
        }
    }
}

enum class ChipTone { Neutral, Accent, Positive, Warning, Negative }

@Composable
fun StatusChip(text: String, tone: ChipTone = ChipTone.Neutral, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    val background = when (tone) {
        ChipTone.Neutral -> colors.raised
        ChipTone.Accent -> colors.brandSoft
        ChipTone.Positive -> colors.positiveBg
        ChipTone.Warning -> colors.warningBg
        ChipTone.Negative -> colors.negativeBg
    }
    val content = when (tone) {
        ChipTone.Neutral -> colors.muted
        ChipTone.Accent -> colors.brandInk
        ChipTone.Positive -> colors.positive
        ChipTone.Warning -> colors.warning
        ChipTone.Negative -> colors.negative
    }
    Surface(modifier = modifier, shape = CircleShape, color = background, contentColor = content) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            maxLines = 1,
        )
    }
}

@Composable
fun EmptyBlock(title: String, hint: String, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    Column(
        modifier = modifier.fillMaxWidth().padding(vertical = 32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(text = title, style = MaterialTheme.typography.titleSmall)
        Spacer(Modifier.height(8.dp))
        Text(
            text = hint,
            style = MaterialTheme.typography.bodySmall,
            color = colors.tertiary,
        )
    }
}

@Composable
fun LoadingBlock(label: String? = null, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    Column(
        modifier = modifier.fillMaxWidth().padding(vertical = 48.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        CircularProgressIndicator(
            modifier = Modifier.size(24.dp),
            strokeWidth = 2.5.dp,
            color = colors.primary,
        )
        if (label != null) {
            Spacer(Modifier.height(12.dp))
            Text(text = label, style = MaterialTheme.typography.bodySmall, color = colors.tertiary)
        }
    }
}

@Composable
fun ErrorBlock(error: Throwable?, onRetry: () -> Unit, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    Column(
        modifier = modifier.fillMaxWidth().padding(vertical = 32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = errorText(error) ?: stringResource(R.string.api_error),
            style = MaterialTheme.typography.bodyMedium,
            color = colors.negative,
        )
        Spacer(Modifier.height(12.dp))
        JiPillButton(text = stringResource(R.string.retry), onClick = onRetry)
    }
}

@Composable
fun errorText(error: Throwable?): String? = when (error) {
    null -> null
    is NetworkException -> stringResource(R.string.network_error)
    is ApiException -> error.message.takeIf { it.isNotBlank() } ?: stringResource(R.string.api_error)
    else -> stringResource(R.string.api_error)
}

@Composable
fun Divider(modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(1.dp)
            .background(JiTheme.colors.border),
    )
}

@Composable
fun ChevronLeftIcon(color: Color, modifier: Modifier = Modifier, stroke: Dp = 2.dp) {
    Canvas(modifier) {
        val strokeWidth = stroke.toPx()
        val path = Path().apply {
            moveTo(size.width * 0.62f, size.height * 0.18f)
            lineTo(size.width * 0.32f, size.height * 0.5f)
            lineTo(size.width * 0.62f, size.height * 0.82f)
        }
        drawPath(
            path = path,
            color = color,
            style = Stroke(width = strokeWidth, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
    }
}

@Composable
fun ArrowRightIcon(color: Color, modifier: Modifier = Modifier, stroke: Dp = 2.dp) {
    Canvas(modifier) {
        val strokeWidth = stroke.toPx()
        val path = Path().apply {
            moveTo(size.width * 0.16f, size.height * 0.5f)
            lineTo(size.width * 0.84f, size.height * 0.5f)
            moveTo(size.width * 0.58f, size.height * 0.22f)
            lineTo(size.width * 0.84f, size.height * 0.5f)
            lineTo(size.width * 0.58f, size.height * 0.78f)
        }
        drawPath(
            path = path,
            color = color,
            style = Stroke(width = strokeWidth, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
    }
}

@Composable
fun ChevronRightIcon(color: Color, modifier: Modifier = Modifier, stroke: Dp = 2.dp) {
    Canvas(modifier) {
        val strokeWidth = stroke.toPx()
        val path = Path().apply {
            moveTo(size.width * 0.38f, size.height * 0.18f)
            lineTo(size.width * 0.68f, size.height * 0.5f)
            lineTo(size.width * 0.38f, size.height * 0.82f)
        }
        drawPath(
            path = path,
            color = color,
            style = Stroke(width = strokeWidth, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
    }
}

@Composable
fun MoreIcon(color: Color, modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val radius = size.minDimension * 0.09f
        val centers = listOf(0.25f, 0.5f, 0.75f)
        centers.forEach { x ->
            drawCircle(color = color, radius = radius, center = androidx.compose.ui.geometry.Offset(size.width * x, size.height * 0.5f))
        }
    }
}

@Composable
fun PlayIcon(color: Color, modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val path = Path().apply {
            moveTo(size.width * 0.28f, size.height * 0.16f)
            lineTo(size.width * 0.84f, size.height * 0.5f)
            lineTo(size.width * 0.28f, size.height * 0.84f)
            close()
        }
        drawPath(path, color)
    }
}

@Composable
fun PauseIcon(color: Color, modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val barWidth = size.width * 0.18f
        drawRoundRect(
            color = color,
            topLeft = androidx.compose.ui.geometry.Offset(size.width * 0.24f, size.height * 0.2f),
            size = androidx.compose.ui.geometry.Size(barWidth, size.height * 0.6f),
            cornerRadius = androidx.compose.ui.geometry.CornerRadius(barWidth / 2),
        )
        drawRoundRect(
            color = color,
            topLeft = androidx.compose.ui.geometry.Offset(size.width * 0.58f, size.height * 0.2f),
            size = androidx.compose.ui.geometry.Size(barWidth, size.height * 0.6f),
            cornerRadius = androidx.compose.ui.geometry.CornerRadius(barWidth / 2),
        )
    }
}
