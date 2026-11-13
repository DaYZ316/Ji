import { useEffect, useRef } from 'react'
import styles from './RhythmBackground.module.css'

// Shader frequencies are multiples of 0.1: ten 8-second phase turns form a seamless loop.
const phaseTurnSeconds = 8
const loopSeconds = phaseTurnSeconds * 10

const vertex = `
    attribute vec2 a_pos;
    void main(){gl_Position=vec4(a_pos,0.0,1.0);}
  `
const fragment = `
    precision highp float;
    uniform vec2 u_resolution;
    uniform float u_phase;
    uniform vec2 u_pointer;
    uniform float u_light;
    uniform vec3 u_ground;
    uniform vec3 u_highlight;
    uniform vec3 u_accent;
    uniform vec3 u_line;
    #define TAU 6.28318530718

    float hash21(vec2 p){
      p=fract(p*vec2(123.34,456.21));
      p+=dot(p,p+45.32);
      return fract(p.x*p.y);
    }
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.0-2.0*f);
      float a=hash21(i);
      float b=hash21(i+vec2(1.0,0.0));
      float c=hash21(i+vec2(0.0,1.0));
      float d=hash21(i+vec2(1.0,1.0));
      return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
    }
    float band(float d,float w){
      return exp(-pow(abs(d)/max(w,0.0001),1.55));
    }
    void main(){
      vec2 uv=gl_FragCoord.xy/u_resolution;
      float aspect=u_resolution.x/u_resolution.y;
      vec2 p=vec2((uv.x-0.5)*2.0*aspect,(uv.y-0.5)*2.0);
      vec2 pointer=u_pointer*vec2(0.055,-0.03);
      p+=pointer;

      float ph=u_phase;
      float breath=0.5+0.5*sin(ph);
      float push=0.5+0.5*sin(ph*2.0-0.8);

      vec3 col=mix(vec3(0.035,0.038,0.045),vec3(0.008,0.009,0.012),smoothstep(0.0,0.95,length(p*vec2(0.78,1.0))));
      float grain=noise(p*vec2(6.0,26.0)+vec2(0.0,sin(ph)*0.3));
      col+=vec3(1.0)*grain*0.015;

      float rot=0.18;
      mat2 R=mat2(cos(rot),-sin(rot),sin(rot),cos(rot));
      vec2 q=R*p;
      float x=q.x;

      float y1=0.08*sin(x*1.25+0.6*sin(ph))+0.22*sin(x*0.75-ph*0.5)-0.10;
      float y2=0.10*sin(x*1.15+1.6+0.7*cos(ph))+0.14*sin(x*0.65+ph*0.6)+0.18;
      float y3=0.06*sin(x*1.6-1.0+0.8*sin(ph*1.2))+0.38;

      float w1=mix(0.020,0.040,breath);
      float w2=mix(0.012,0.024,push);
      float w3=0.010+0.004*sin(ph+1.6);

      float d1=q.y-y1;
      float d2=q.y-y2;
      float d3=q.y-y3;

      float b1=band(d1,w1);
      float b2=band(d2,w2);
      float b3=band(d3,w3);

      float sweep1=pow(0.5+0.5*sin(x*4.6-ph*2.5),6.0);
      float sweep2=pow(0.5+0.5*sin(x*5.0-ph*3.0+1.1),8.0);
      float sweep3=pow(0.5+0.5*sin(x*6.2-ph*2.8-0.9),7.0);

      vec3 orange=vec3(1.0,0.42,0.17);
      vec3 orangeSoft=vec3(1.0,0.62,0.42);
      vec3 white=vec3(0.96,0.97,0.98);
      vec3 grey=vec3(0.72,0.75,0.80);

      col += orange * b1 * 0.34;
      col += orangeSoft * b1 * sweep1 * 0.85;
      col += white * b1 * pow(sweep1,2.0) * 0.10;

      col += white * b2 * 0.42;
      col += grey * b2 * sweep2 * 0.25;
      col += orangeSoft * b2 * sweep2 * 0.12;

      col += orange * b3 * 0.22;
      col += white * b3 * sweep3 * 0.08;

      float glow1=band(d1,w1*4.8)*0.12;
      float glow2=band(d2,w2*4.0)*0.08;
      col += orange * glow1;
      col += white * glow2*0.55;

      float beat=0.5+0.5*sin(ph*2.0);
      float center=exp(-2.6*dot(p-vec2(-0.22,0.08),p-vec2(-0.22,0.08)));
      col += orange * center * 0.035 * beat;

      float vign=1.0-0.20*smoothstep(0.2,1.35,length(vec2(p.x/max(aspect,1.0),p.y)));
      col*=vign;
      col=pow(col,vec3(0.95));

      if(u_light>0.5){
        // On a light surface, pigment replaces additive light so the ribbons stay visible.
        float field=smoothstep(0.0,1.25,length(p*vec2(0.78,1.0)));
        col=mix(u_highlight,u_ground,field);
        col-=vec3(grain*0.004);
        col=mix(col,u_accent,band(d1,w1*2.8)*0.045);
        col=mix(col,u_line,band(d2,w2*2.4)*0.035);
        col=mix(col,u_accent,b1*(0.48+0.38*sweep1));
        col=mix(col,u_line,b2*(0.26+0.32*sweep2));
        col=mix(col,u_accent,b3*(0.22+0.20*sweep3));
        col=mix(col,u_highlight,band(d1,w1*0.24)*sweep1*0.34);
      }
      gl_FragColor=vec4(col,1.0);
    }
  `

export function RhythmBackground() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false })
    if (!gl) return
    const shaders: WebGLShader[] = []
    const program = gl.createProgram()
    const buffer = gl.createBuffer()
    const release = () => {
      if (buffer) gl.deleteBuffer(buffer)
      if (program) gl.deleteProgram(program)
      shaders.forEach((shader) => gl.deleteShader(shader))
    }
    if (!program || !buffer) {
      release()
      return
    }
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) {
        release()
        return
      }
      shaders.push(shader)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        release()
        return
      }
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      release()
      return
    }
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'a_pos')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
    const resolution = gl.getUniformLocation(program, 'u_resolution')
    const phase = gl.getUniformLocation(program, 'u_phase')
    const pointerUniform = gl.getUniformLocation(program, 'u_pointer')
    const lightUniform = gl.getUniformLocation(program, 'u_light')
    const palette = ['ground', 'highlight', 'accent', 'line'].map((name) => ({
      token: `--rhythm-${name}`,
      uniform: gl.getUniformLocation(program, `u_${name}`),
    }))
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let previous = 0
    let elapsed = 0
    let pointerX = 0
    let pointerY = 0
    let targetX = 0
    let targetY = 0
    let visible = false

    function draw(timestamp: number) {
      frame = 0
      if (!gl || !canvas) return
      const rect = canvas.getBoundingClientRect()
      if (document.hidden || rect.width === 0 || rect.height === 0 || gl.isContextLost()) return
      const dpr = Math.min(
        devicePixelRatio || 1,
        1.5,
        Math.sqrt(1200000 / (rect.width * rect.height)),
      )
      const width = Math.max(1, Math.round(rect.width * dpr))
      const height = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, width, height)
      }
      if (!motion.matches) {
        const delta = previous ? Math.min(0.05, (timestamp - previous) / 1000) : 0
        elapsed = (elapsed + delta) % loopSeconds
      }
      previous = timestamp
      pointerX += (targetX - pointerX) * 0.04
      pointerY += (targetY - pointerY) * 0.04
      gl.uniform2f(resolution, width, height)
      gl.uniform1f(phase, (elapsed / phaseTurnSeconds) * Math.PI * 2)
      gl.uniform2f(pointerUniform, motion.matches ? 0 : pointerX, motion.matches ? 0 : pointerY)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (!motion.matches && visible) frame = requestAnimationFrame(draw)
    }

    function restart() {
      cancelAnimationFrame(frame)
      previous = 0
      frame = requestAnimationFrame(draw)
    }

    function move(event: PointerEvent) {
      const rect = canvas!.getBoundingClientRect()
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2
    }

    function leave() {
      targetX = 0
      targetY = 0
    }

    function syncTheme() {
      if (!gl || !canvas) return
      const root = document.documentElement
      const paletteStyles = getComputedStyle(canvas)
      gl.uniform1f(lightUniform, root.dataset.theme === 'dark' ? 0 : 1)
      // Rhythm palette tokens resolve to six-digit hex values in tokens.css.
      for (const { token, uniform } of palette) {
        const value = Number.parseInt(paletteStyles.getPropertyValue(token).trim().slice(1), 16)
        gl.uniform3f(
          uniform,
          ((value >> 16) & 255) / 255,
          ((value >> 8) & 255) / 255,
          (value & 255) / 255,
        )
      }
      // Paint before the theme transition captures its new snapshot, including reduced motion.
      cancelAnimationFrame(frame)
      previous = 0
      draw(performance.now())
    }

    const theme = new MutationObserver(syncTheme)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const resize = new ResizeObserver(restart)
    resize.observe(canvas)
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false
      if (visible) restart()
      else cancelAnimationFrame(frame)
    })
    intersection.observe(canvas)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', restart)
    motion.addEventListener('change', restart)
    syncTheme()
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      intersection.disconnect()
      theme.disconnect()
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', restart)
      motion.removeEventListener('change', restart)
      release()
    }
  }, [])
  return <canvas ref={ref} className={styles.canvas} aria-hidden="true" />
}
