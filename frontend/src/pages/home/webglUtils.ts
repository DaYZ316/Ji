export type Rgb = readonly [number, number, number]

export type CompiledProgram = {
  program: WebGLProgram
  release: () => void
}

export function compileProgram(
  gl: WebGLRenderingContext,
  vertexSource: string,
  fragmentSource: string,
): CompiledProgram | null {
  const shaders: WebGLShader[] = []
  const program = gl.createProgram()
  const release = () => {
    if (program) gl.deleteProgram(program)
    for (const shader of shaders) gl.deleteShader(shader)
  }
  if (!program) {
    release()
    return null
  }
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) {
      release()
      return null
    }
    shaders.push(shader)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      release()
      return null
    }
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    release()
    return null
  }
  return { program, release }
}

export function readCssTokenRgb(element: Element, token: string, fallback: Rgb): Rgb {
  const raw = getComputedStyle(element).getPropertyValue(token).trim()
  if (!raw) return fallback
  if (raw.startsWith('#')) {
    const hex = raw.slice(1)
    if (hex.length === 3) {
      const r = Number.parseInt(hex[0] + hex[0], 16)
      const g = Number.parseInt(hex[1] + hex[1], 16)
      const b = Number.parseInt(hex[2] + hex[2], 16)
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [r / 255, g / 255, b / 255]
      }
    } else if (hex.length === 6) {
      const value = Number.parseInt(hex, 16)
      if (!Number.isNaN(value)) {
        return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
      }
    }
  }
  const rgbMatch = raw.match(/rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/i)
  if (rgbMatch) {
    return [
      Number.parseFloat(rgbMatch[1]) / 255,
      Number.parseFloat(rgbMatch[2]) / 255,
      Number.parseFloat(rgbMatch[3]) / 255,
    ]
  }
  return fallback
}

export function computeCanvasDpr(width: number, height: number, maxPixels = 1_200_000): number {
  const area = Math.max(1, width * height)
  return Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(maxPixels / area))
}
