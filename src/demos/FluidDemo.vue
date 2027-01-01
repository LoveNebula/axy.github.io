<template>
  <DemoFrame title="WebGL · 流体模拟" :fps="fps">
    <template #tools>
      <q-toggle dense v-model="running" label="运行" />
      <q-btn flat dense icon="clear" label="清空" @click="clear" />
      <q-btn flat dense icon="colorize" label="随机颜色" @click="randomColor" />
    </template>
    <canvas ref="canvas" @pointerdown="pointerDown" @pointermove="pointerMove" @pointerup="pointerUp" @pointerleave="pointerUp" />
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'

const canvas = ref<HTMLCanvasElement>()
const running = param('running', true)
const viscosity = param('viscosity', 0.001)
const vorticity = param('vorticity', 30)
const pressureIterations = param('pressureIterations', 20)
const dyeDissipation = param('dyeDissipation', 0.98)
const velocityDissipation = param('velocityDissipation', 0.99)
const splatRadius = param('splatRadius', 0.25)
const splatForce = param('splatForce', 6000)

const fps = ref(0)

// WebGL 资源
let gl: WebGL2RenderingContext | null = null
let animationId = 0
let disposed = false

// 双缓冲纹理
function createDoubleFBO(w: number, h: number, internalFormat: number, format: number, type: number) {
  if (!gl) return null

  const fbo1 = createFBO(w, h, internalFormat, format, type)
  const fbo2 = createFBO(w, h, internalFormat, format, type)
  if (!fbo1 || !fbo2) return null

  return {
    width: w,
    height: h,
    texelSizeX: 1 / w,
    texelSizeY: 1 / h,
    read: fbo1,
    write: fbo2,
    swap() {
      const temp = this.read
      this.read = this.write
      this.write = temp
    }
  }
}

function createFBO(w: number, h: number, internalFormat: number, format: number, type: number) {
  if (!gl) return null

  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null)

  const fbo = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  gl.viewport(0, 0, w, h)
  gl.clear(gl.COLOR_BUFFER_BIT)

  return {
    texture,
    fbo,
    width: w,
    height: h,
    attach(id: number) {
      gl!.activeTexture(gl!.TEXTURE0 + id)
      gl!.bindTexture(gl!.TEXTURE_2D, texture)
      return id
    }
  }
}

// 着色器
const baseVertexShader = `#version 300 es
precision highp float;
in vec2 aPosition;
out vec2 vUv;
out vec2 vL;
out vec2 vR;
out vec2 vT;
out vec2 vB;
uniform vec2 texelSize;
void main () {
    vUv = aPosition * 0.5 + 0.5;
    vL = vUv - vec2(texelSize.x, 0.0);
    vR = vUv + vec2(texelSize.x, 0.0);
    vT = vUv + vec2(0.0, texelSize.y);
    vB = vUv - vec2(0.0, texelSize.y);
    gl_Position = vec4(aPosition, 0.0, 1.0);
}`

const splatShader = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTarget;
uniform float aspectRatio;
uniform vec3 color;
uniform vec2 point;
uniform float radius;
void main () {
    vec2 p = vUv - point.xy;
    p.x *= aspectRatio;
    vec3 splat = exp(-dot(p, p) / radius) * color;
    vec3 base = texture(uTarget, vUv).xyz;
    fragColor = vec4(base + splat, 1.0);
}`

const advectionShader = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 texelSize;
uniform vec2 dyeTexelSize;
uniform float dt;
uniform float dissipation;
void main () {
    vec2 coord = vUv - dt * texture(uVelocity, vUv).xy * texelSize;
    vec4 result = texture(uSource, coord);
    float decay = 1.0 + dissipation * dt;
    fragColor = result / decay;
}`

const divergenceShader = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 fragColor;
uniform sampler2D uVelocity;
void main () {
    float L = texture(uVelocity, vL).x;
    float R = texture(uVelocity, vR).x;
    float T = texture(uVelocity, vT).y;
    float B = texture(uVelocity, vB).y;
    vec2 C = texture(uVelocity, vUv).xy;
    if (vL.x < 0.0) { L = -C.x; }
    if (vR.x > 1.0) { R = -C.x; }
    if (vT.y > 1.0) { T = -C.y; }
    if (vB.y < 0.0) { B = -C.y; }
    float div = 0.5 * (R - L + T - B);
    fragColor = vec4(div, 0.0, 0.0, 1.0);
}`

const pressureShader = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 fragColor;
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
void main () {
    float L = texture(uPressure, vL).x;
    float R = texture(uPressure, vR).x;
    float T = texture(uPressure, vT).x;
    float B = texture(uPressure, vB).x;
    float divergence = texture(uDivergence, vUv).x;
    float pressure = (L + R + B + T - divergence) * 0.25;
    fragColor = vec4(pressure, 0.0, 0.0, 1.0);
}`

const gradientSubtractShader = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 fragColor;
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
void main () {
    float L = texture(uPressure, vL).x;
    float R = texture(uPressure, vR).x;
    float T = texture(uPressure, vT).x;
    float B = texture(uPressure, vB).x;
    vec2 velocity = texture(uVelocity, vUv).xy;
    velocity.xy -= vec2(R - L, T - B);
    fragColor = vec4(velocity, 0.0, 1.0);
}`

const displayShader = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTexture;
void main () {
    vec3 c = texture(uTexture, vUv).rgb;
    fragColor = vec4(c, 1.0);
}`

// 程序
class Program {
  program: WebGLProgram | null = null
  uniforms: Record<string, WebGLUniformLocation | null> = {}

  constructor(vertexShader: string, fragmentShader: string) {
    if (!gl) return
    const vs = this.compileShader(gl.VERTEX_SHADER, vertexShader)
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fragmentShader)
    if (!vs || !fs) return

    this.program = gl.createProgram()
    if (!this.program) return

    gl.attachShader(this.program, vs)
    gl.attachShader(this.program, fs)
    gl.linkProgram(this.program)

    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(this.program))
      return
    }

    gl.deleteShader(vs)
    gl.deleteShader(fs)

    const uniformCount = gl.getProgramParameter(this.program, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < uniformCount; i++) {
      const uniform = gl.getActiveUniform(this.program, i)
      if (uniform) {
        this.uniforms[uniform.name] = gl.getUniformLocation(this.program, uniform.name)
      }
    }
  }

  compileShader(type: number, source: string): WebGLShader | null {
    if (!gl) return null
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader))
      gl.deleteShader(shader)
      return null
    }
    return shader
  }

  bind() {
    if (gl && this.program) gl.useProgram(this.program)
  }

  destroy() {
    if (gl && this.program) {
      gl.deleteProgram(this.program)
      this.program = null
    }
  }
}

// 状态
let dye: any = null
let velocity: any = null
let divergence: any = null
let pressure: any = null

let splatProgram: Program | null = null
let advectionProgram: Program | null = null
let divergenceProgram: Program | null = null
let pressureProgram: Program | null = null
let gradientSubtractProgram: Program | null = null
let displayProgram: Program | null = null

let quadBuffer: WebGLBuffer | null = null

// 鼠标状态
let pointer = {
  x: 0, y: 0,
  dx: 0, dy: 0,
  down: false,
  moved: false,
  color: [0.15, 0.15, 0.15]
}

function initFramebuffers() {
  if (!gl || !canvas.value) return

  const simRes = 256
  const dyeRes = 512
  const w = canvas.value.width
  const h = canvas.value.height

  gl.disable(gl.BLEND)

  dye = createDoubleFBO(dyeRes, dyeRes, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE)
  velocity = createDoubleFBO(simRes, simRes, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE)
  divergence = createFBO(simRes, simRes, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE)
  pressure = createDoubleFBO(simRes, simRes, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE)
}

function initPrograms() {
  splatProgram = new Program(baseVertexShader, splatShader)
  advectionProgram = new Program(baseVertexShader, advectionShader)
  divergenceProgram = new Program(baseVertexShader, divergenceShader)
  pressureProgram = new Program(baseVertexShader, pressureShader)
  gradientSubtractProgram = new Program(baseVertexShader, gradientSubtractShader)
  displayProgram = new Program(baseVertexShader, displayShader)
}

function splat(x: number, y: number, dx: number, dy: number, color: number[]) {
  if (!gl || !splatProgram || !velocity || !dye) return

  splatProgram.bind()
  gl.uniform1i(splatProgram.uniforms.uTarget, velocity.read.attach(0))
  gl.uniform1f(splatProgram.uniforms.aspectRatio, canvas.value!.width / canvas.value!.height)
  gl.uniform2f(splatProgram.uniforms.point, x, y)
  gl.uniform3f(splatProgram.uniforms.color, dx, dy, 0)
  gl.uniform1f(splatProgram.uniforms.radius, splatRadius.value / 100)

  gl.bindFramebuffer(gl.FRAMEBUFFER, velocity.write.fbo)
  gl.viewport(0, 0, velocity.width, velocity.height)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  velocity.swap()

  gl.uniform1i(splatProgram.uniforms.uTarget, dye.read.attach(0))
  gl.uniform3f(splatProgram.uniforms.color, color[0], color[1], color[2])
  gl.bindFramebuffer(gl.FRAMEBUFFER, dye.write.fbo)
  gl.viewport(0, 0, dye.width, dye.height)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  dye.swap()
}

function step(dt: number) {
  if (!gl || !velocity || !dye || !divergence || !pressure) return

  gl.disable(gl.BLEND)

  // 平流
  if (advectionProgram) {
    advectionProgram.bind()
    gl.uniform2f(advectionProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY)
    gl.uniform2f(advectionProgram.uniforms.dyeTexelSize, dye.texelSizeX, dye.texelSizeY)
    gl.uniform1i(advectionProgram.uniforms.uVelocity, velocity.read.attach(0))
    gl.uniform1i(advectionProgram.uniforms.uSource, velocity.read.attach(0))
    gl.uniform1f(advectionProgram.uniforms.dt, dt)
    gl.uniform1f(advectionProgram.uniforms.dissipation, velocityDissipation.value)
    gl.bindFramebuffer(gl.FRAMEBUFFER, velocity.write.fbo)
    gl.viewport(0, 0, velocity.width, velocity.height)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    velocity.swap()

    gl.uniform1i(advectionProgram.uniforms.uVelocity, velocity.read.attach(0))
    gl.uniform1i(advectionProgram.uniforms.uSource, dye.read.attach(1))
    gl.uniform1f(advectionProgram.uniforms.dissipation, dyeDissipation.value)
    gl.bindFramebuffer(gl.FRAMEBUFFER, dye.write.fbo)
    gl.viewport(0, 0, dye.width, dye.height)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    dye.swap()
  }

  // 散度
  if (divergenceProgram) {
    divergenceProgram.bind()
    gl.uniform2f(divergenceProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY)
    gl.uniform1i(divergenceProgram.uniforms.uVelocity, velocity.read.attach(0))
    gl.bindFramebuffer(gl.FRAMEBUFFER, divergence.fbo)
    gl.viewport(0, 0, divergence.width, divergence.height)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  // 压力求解
  if (pressureProgram) {
    pressureProgram.bind()
    gl.uniform2f(pressureProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY)
    gl.uniform1i(pressureProgram.uniforms.uDivergence, divergence.attach(0))

    for (let i = 0; i < pressureIterations.value; i++) {
      gl.uniform1i(pressureProgram.uniforms.uPressure, pressure.read.attach(1))
      gl.bindFramebuffer(gl.FRAMEBUFFER, pressure.write.fbo)
      gl.viewport(0, 0, pressure.width, pressure.height)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      pressure.swap()
    }
  }

  // 梯度减去
  if (gradientSubtractProgram) {
    gradientSubtractProgram.bind()
    gl.uniform2f(gradientSubtractProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY)
    gl.uniform1i(gradientSubtractProgram.uniforms.uPressure, pressure.read.attach(0))
    gl.uniform1i(gradientSubtractProgram.uniforms.uVelocity, velocity.read.attach(1))
    gl.bindFramebuffer(gl.FRAMEBUFFER, velocity.write.fbo)
    gl.viewport(0, 0, velocity.width, velocity.height)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    velocity.swap()
  }
}

function render() {
  if (!gl || !dye || !displayProgram) return

  displayProgram.bind()
  gl.uniform1i(displayProgram.uniforms.uTexture, dye.read.attach(0))
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.viewport(0, 0, canvas.value!.width, canvas.value!.height)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}

let lastTime = performance.now()
let frameCount = 0

function loop() {
  if (disposed) return
  animationId = requestAnimationFrame(loop)

  const now = performance.now()
  const dt = Math.min((now - lastTime) / 1000, 0.016666)
  lastTime = now

  frameCount++
  if (now - lastTime >= 1000) {
    fps.value = frameCount
    frameCount = 0
    lastTime = now
  }

  if (running.value) {
    if (pointer.moved) {
      pointer.moved = false
      splat(pointer.x, pointer.y, pointer.dx, pointer.dy, pointer.color)
    }
    step(dt)
    render()
  }
}

function pointerDown(e: PointerEvent) {
  if (!canvas.value) return
  const rect = canvas.value.getBoundingClientRect()
  pointer.x = (e.clientX - rect.left) / rect.width
  pointer.y = 1 - (e.clientY - rect.top) / rect.height
  pointer.down = true
  pointer.moved = false
}

function pointerMove(e: PointerEvent) {
  if (!pointer.down || !canvas.value) return
  const rect = canvas.value.getBoundingClientRect()
  const x = (e.clientX - rect.left) / rect.width
  const y = 1 - (e.clientY - rect.top) / rect.height
  pointer.dx = (x - pointer.x) * splatForce.value
  pointer.dy = (y - pointer.y) * splatForce.value
  pointer.x = x
  pointer.y = y
  pointer.moved = true
}

function pointerUp() {
  pointer.down = false
}

function clear() {
  if (!gl || !dye || !velocity) return

  for (const target of [dye, velocity]) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.read.fbo)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.write.fbo)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }
}

function randomColor() {
  pointer.color = [Math.random() * 0.3 + 0.1, Math.random() * 0.3 + 0.1, Math.random() * 0.3 + 0.1]
}

function init() {
  if (!canvas.value || disposed) return

  canvas.value.width = 512
  canvas.value.height = 512

  gl = canvas.value.getContext('webgl2', { alpha: false, preserveDrawingBuffer: false })
  if (!gl) {
    console.error('WebGL2 not available')
    return
  }

  // 创建 quad
  quadBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.enableVertexAttribArray(0)

  initFramebuffers()
  initPrograms()
  randomColor()
  loop()
}

watch([viscosity, vorticity, pressureIterations, dyeDissipation, velocityDissipation], () => {
  // 参数变化时继续模拟
})

setTimeout(init, 100)

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animationId)

  // 销毁程序
  splatProgram?.destroy()
  advectionProgram?.destroy()
  divergenceProgram?.destroy()
  pressureProgram?.destroy()
  gradientSubtractProgram?.destroy()
  displayProgram?.destroy()

  // 释放纹理和帧缓冲
  if (gl) {
    if (dye) {
      gl.deleteTexture(dye.read.texture)
      gl.deleteTexture(dye.write.texture)
      gl.deleteFramebuffer(dye.read.fbo)
      gl.deleteFramebuffer(dye.write.fbo)
    }
    if (velocity) {
      gl.deleteTexture(velocity.read.texture)
      gl.deleteTexture(velocity.write.texture)
      gl.deleteFramebuffer(velocity.read.fbo)
      gl.deleteFramebuffer(velocity.write.fbo)
    }
    if (divergence) {
      gl.deleteTexture(divergence.texture)
      gl.deleteFramebuffer(divergence.fbo)
    }
    if (pressure) {
      gl.deleteTexture(pressure.read.texture)
      gl.deleteTexture(pressure.write.texture)
      gl.deleteFramebuffer(pressure.read.fbo)
      gl.deleteFramebuffer(pressure.write.fbo)
    }
    if (quadBuffer) {
      gl.deleteBuffer(quadBuffer)
    }

    // 强制释放 WebGL 上下文
    const ext = gl.getExtension('WEBGL_lose_context')
    if (ext) ext.loseContext()
    gl = null
  }

  dye = null
  velocity = null
  divergence = null
  pressure = null
  quadBuffer = null
})
</script>

<style scoped>
canvas {
  width: 100%;
  height: clamp(320px, 54vh, 600px);
  touch-action: none;
  cursor: crosshair;
}
</style>
