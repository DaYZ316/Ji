package app.ji.training.core.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.animation.core.CubicBezierEasing
import app.ji.training.R

@Immutable
data class JiColors(
    val ground: Color,
    val surface: Color,
    val subtle: Color,
    val raised: Color,
    val ink: Color,
    val muted: Color,
    val tertiary: Color,
    val border: Color,
    val borderStrong: Color,
    val primary: Color,
    val primaryPressed: Color,
    val onPrimary: Color,
    val brandInk: Color,
    val brandSoft: Color,
    val selected: Color,
    val hover: Color,
    val buttonBackground: Color,
    val buttonForeground: Color,
    val disabledBackground: Color,
    val disabledText: Color,
    val positive: Color,
    val positiveBg: Color,
    val negative: Color,
    val negativeBg: Color,
    val warning: Color,
    val warningBg: Color,
    val info: Color,
    val infoBg: Color,
    val inputBackground: Color,
    val inputBorder: Color,
)

private val LightColors = JiColors(
    ground = Color(0xFFF7F8FA),
    surface = Color(0xFFFFFFFF),
    subtle = Color(0xFFFCFCFD),
    raised = Color(0xFFEEF1F4),
    ink = Color(0xFF191C20),
    muted = Color(0xFF5D6672),
    tertiary = Color(0xFF7E8895),
    border = Color(0xFFE3E8EE),
    borderStrong = Color(0xFFD0D7E0),
    primary = Color(0xFFFF6B3D),
    primaryPressed = Color(0xFFE5542A),
    onPrimary = Color(0xFFFFFFFF),
    brandInk = Color(0xFFAD3514),
    brandSoft = Color(0xFFFFF3EF),
    selected = Color(0xFFFFE4DA),
    hover = Color(0xFFFFF3EF),
    buttonBackground = Color(0xFF191C20),
    buttonForeground = Color(0xFFFFFFFF),
    disabledBackground = Color(0xFFEEF1F4),
    disabledText = Color(0xFFA8B2BF),
    positive = Color(0xFF15803D),
    positiveBg = Color(0xFFDCFCE7),
    negative = Color(0xFFB91C1C),
    negativeBg = Color(0xFFFEE2E2),
    warning = Color(0xFFB45309),
    warningBg = Color(0xFFFEF3C7),
    info = Color(0xFF1D4ED8),
    infoBg = Color(0xFFDBEAFE),
    inputBackground = Color(0xFFFFFFFF),
    inputBorder = Color(0xFFD0D7E0),
)

private val DarkColors = JiColors(
    ground = Color(0xFF0F1115),
    surface = Color(0xFF14171C),
    subtle = Color(0xFF191D23),
    raised = Color(0xFF191D23),
    ink = Color(0xFFF7F8FA),
    muted = Color(0xFFC2CAD3),
    tertiary = Color(0xFF96A0AD),
    border = Color(0xFF232830),
    borderStrong = Color(0xFF313844),
    primary = Color(0xFFFF6B3D),
    primaryPressed = Color(0xFFFF5A2B),
    onPrimary = Color(0xFF191C20),
    brandInk = Color(0xFFFF9A74),
    brandSoft = Color(0xFF2E1B17),
    selected = Color(0xFF2A1B17),
    hover = Color(0xFF1B2027),
    buttonBackground = Color(0xFFF7F8FA),
    buttonForeground = Color(0xFF14171C),
    disabledBackground = Color(0xFF191D23),
    disabledText = Color(0xFF6B7583),
    positive = Color(0xFF86EFAC),
    positiveBg = Color(0xFF0E2A1A),
    negative = Color(0xFFFCA5A5),
    negativeBg = Color(0xFF2A1111),
    warning = Color(0xFFFCD34D),
    warningBg = Color(0xFF2B1E07),
    info = Color(0xFFBFDBFE),
    infoBg = Color(0xFF10203A),
    inputBackground = Color(0xFF14171C),
    inputBorder = Color(0xFF6B7583),
)

val LocalJiColors = staticCompositionLocalOf { LightColors }

object JiTheme {
    val colors: JiColors
        @Composable get() = LocalJiColors.current

    val motion = JiMotion
}

object JiMotion {
    val easeOut = CubicBezierEasing(0.4f, 0f, 0.1f, 1f)
    const val feedbackMs = 300
    const val moveMs = 300
    const val pressMs = 140
}

@OptIn(ExperimentalTextApi::class)
val ManropeFamily = FontFamily(
    Font(
        R.font.manrope,
        weight = FontWeight.W400,
        variationSettings = FontVariation.Settings(FontVariation.weight(400)),
    ),
    Font(
        R.font.manrope,
        weight = FontWeight.W500,
        variationSettings = FontVariation.Settings(FontVariation.weight(500)),
    ),
    Font(
        R.font.manrope,
        weight = FontWeight.W600,
        variationSettings = FontVariation.Settings(FontVariation.weight(600)),
    ),
    Font(
        R.font.manrope,
        weight = FontWeight.W700,
        variationSettings = FontVariation.Settings(FontVariation.weight(700)),
    ),
    Font(
        R.font.manrope,
        weight = FontWeight.W800,
        variationSettings = FontVariation.Settings(FontVariation.weight(800)),
    ),
)

private fun textStyle(
    size: Int,
    weight: FontWeight,
    lineHeight: Int,
    letterSpacing: Double = 0.0,
) = TextStyle(
    fontFamily = ManropeFamily,
    fontWeight = weight,
    fontSize = size.sp,
    lineHeight = lineHeight.sp,
    letterSpacing = letterSpacing.sp,
)

val JiTypography = Typography(
    displayLarge = textStyle(40, FontWeight.W800, 46, -1.0),
    displayMedium = textStyle(34, FontWeight.W800, 40, -0.8),
    displaySmall = textStyle(28, FontWeight.W700, 34, -0.6),
    headlineLarge = textStyle(28, FontWeight.W700, 34, -0.6),
    headlineMedium = textStyle(24, FontWeight.W700, 30, -0.5),
    headlineSmall = textStyle(20, FontWeight.W600, 26, -0.3),
    titleLarge = textStyle(20, FontWeight.W700, 26, -0.3),
    titleMedium = textStyle(17, FontWeight.W600, 24),
    titleSmall = textStyle(15, FontWeight.W600, 22),
    bodyLarge = textStyle(16, FontWeight.W400, 26),
    bodyMedium = textStyle(15, FontWeight.W400, 24),
    bodySmall = textStyle(14, FontWeight.W400, 22),
    labelLarge = textStyle(15, FontWeight.W600, 20),
    labelMedium = textStyle(13, FontWeight.W600, 18),
    labelSmall = textStyle(12, FontWeight.W600, 16, 0.4),
)

val JiFigureStyle = TextStyle(
    fontFamily = ManropeFamily,
    fontWeight = FontWeight.W800,
    fontSize = 34.sp,
    lineHeight = 38.sp,
    letterSpacing = (-0.8).sp,
    fontFeatureSettings = "tnum",
)

val JiShapes = Shapes(
    extraSmall = androidx.compose.foundation.shape.RoundedCornerShape(10.dp),
    small = androidx.compose.foundation.shape.RoundedCornerShape(12.dp),
    medium = androidx.compose.foundation.shape.RoundedCornerShape(16.dp),
    large = androidx.compose.foundation.shape.RoundedCornerShape(20.dp),
    extraLarge = androidx.compose.foundation.shape.RoundedCornerShape(24.dp),
)

@Composable
fun JiTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val colors = if (darkTheme) DarkColors else LightColors
    val scheme = if (darkTheme) {
        darkColorScheme(
            primary = colors.primary,
            onPrimary = colors.onPrimary,
            secondary = colors.ink,
            onSecondary = colors.surface,
            background = colors.ground,
            onBackground = colors.ink,
            surface = colors.surface,
            onSurface = colors.ink,
            surfaceVariant = colors.raised,
            onSurfaceVariant = colors.muted,
            outline = colors.border,
            outlineVariant = colors.borderStrong,
            error = colors.negative,
            onError = colors.surface,
        )
    } else {
        lightColorScheme(
            primary = colors.primary,
            onPrimary = colors.onPrimary,
            secondary = colors.ink,
            onSecondary = colors.surface,
            background = colors.ground,
            onBackground = colors.ink,
            surface = colors.surface,
            onSurface = colors.ink,
            surfaceVariant = colors.raised,
            onSurfaceVariant = colors.muted,
            outline = colors.border,
            outlineVariant = colors.borderStrong,
            error = colors.negative,
            onError = colors.surface,
        )
    }
    androidx.compose.runtime.CompositionLocalProvider(LocalJiColors provides colors) {
        MaterialTheme(
            colorScheme = scheme,
            typography = JiTypography,
            shapes = JiShapes,
            content = content,
        )
    }
}
