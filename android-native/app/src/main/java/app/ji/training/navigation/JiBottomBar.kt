package app.ji.training.navigation

import androidx.annotation.StringRes
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.ji.training.R
import app.ji.training.core.ui.components.Divider
import app.ji.training.core.ui.theme.JiTheme

private enum class Tab(val route: String, @StringRes val label: Int) {
    Training("home", R.string.nav_training),
    History("history", R.string.nav_history),
    Profile("profile", R.string.nav_profile),
}

@Composable
fun JiBottomBar(currentRoute: String?, onSelect: (String) -> Unit) {
    val colors = JiTheme.colors
    Surface(color = colors.surface, contentColor = colors.ink) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Divider()
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .height(64.dp)
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Tab.entries.forEach { tab ->
                    BottomItem(
                        tab = tab,
                        selected = currentRoute == tab.route,
                        onClick = { onSelect(tab.route) },
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }
    }
}

@Composable
private fun BottomItem(tab: Tab, selected: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val colors = JiTheme.colors
    val content = if (selected) colors.ink else colors.tertiary
    Column(
        modifier = modifier
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Box(
            modifier = Modifier
                .width(18.dp)
                .height(3.dp)
                .background(
                    color = if (selected) colors.primary else Color.Transparent,
                    shape = RoundedCornerShape(2.dp),
                ),
        )
        Spacer(Modifier.height(6.dp))
        Canvas(Modifier.size(20.dp)) {
            val stroke = 1.8.dp.toPx()
            when (tab) {
                Tab.Training -> {
                    drawLine(
                        color = content,
                        start = Offset(size.width * 0.18f, size.height * 0.5f),
                        end = Offset(size.width * 0.82f, size.height * 0.5f),
                        strokeWidth = stroke,
                        cap = StrokeCap.Round,
                    )
                    drawRoundRect(
                        color = content,
                        topLeft = Offset(size.width * 0.1f, size.height * 0.24f),
                        size = Size(size.width * 0.07f, size.height * 0.52f),
                        cornerRadius = CornerRadius(size.width * 0.035f),
                    )
                    drawRoundRect(
                        color = content,
                        topLeft = Offset(size.width * 0.83f, size.height * 0.24f),
                        size = Size(size.width * 0.07f, size.height * 0.52f),
                        cornerRadius = CornerRadius(size.width * 0.035f),
                    )
                }
                Tab.History -> {
                    drawCircle(
                        color = content,
                        radius = size.minDimension * 0.34f,
                        center = Offset(size.width * 0.5f, size.height * 0.5f),
                        style = Stroke(width = stroke),
                    )
                    drawLine(
                        color = content,
                        start = Offset(size.width * 0.5f, size.height * 0.5f),
                        end = Offset(size.width * 0.5f, size.height * 0.29f),
                        strokeWidth = stroke,
                        cap = StrokeCap.Round,
                    )
                    drawLine(
                        color = content,
                        start = Offset(size.width * 0.5f, size.height * 0.5f),
                        end = Offset(size.width * 0.65f, size.height * 0.58f),
                        strokeWidth = stroke,
                        cap = StrokeCap.Round,
                    )
                }
                Tab.Profile -> {
                    drawCircle(
                        color = content,
                        radius = size.minDimension * 0.16f,
                        center = Offset(size.width * 0.5f, size.height * 0.32f),
                        style = Stroke(width = stroke),
                    )
                    val path = Path().apply {
                        moveTo(size.width * 0.2f, size.height * 0.82f)
                        cubicTo(
                            size.width * 0.24f,
                            size.height * 0.58f,
                            size.width * 0.76f,
                            size.height * 0.58f,
                            size.width * 0.8f,
                            size.height * 0.82f,
                        )
                    }
                    drawPath(path, color = content, style = Stroke(width = stroke, cap = StrokeCap.Round))
                }
            }
        }
        Spacer(Modifier.height(5.dp))
        Text(
            text = stringResource(tab.label),
            style = MaterialTheme.typography.labelSmall,
            color = content,
        )
    }
}
