<template>
  <DemoFrame title="WebGL · 反应扩散" :fps="fps">
    <template #tools>
      <q-select v-model="preset" dense outlined size="sm" :options="presetOptions" emit-value map-options label="预设图案" style="min-width:120px" @update:model-value="applyPreset" />
      <q-toggle dense v-model="running" label="运行" />
      <q-btn flat dense icon="brush" label="笔刷" :color="brushMode ? 'accent' : undefined" @click="brushMode = !brushMode" />
      <q-btn flat dense icon="clear" label="清空" @click="clear" />
    </template>
    <canvas ref="canvas" @pointerdown="paint" @pointermove="paint" />
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'
import { useCanvas } from '@/lib/useCanvas'

const canvas = ref<HTMLCanvasElement>()
const running = param('running', true)
const feed = param('feed', 0.0367)
const kill = param('kill', 0.0649)
const dA = param('dA', 1.0)
const dB = param('dB', 0.5)
const brushSize = param('brushSize', 12)
const speed = param('speed', 8)
const colorMap = param('colorMap', 'viridis')

const preset = ref('leopard')
const brushMode = ref(false)
const fps = ref(0)

const presets: Record<string, { feed: number; kill: number; name: string }> = {
  leopard: { feed: 0.0367, kill: 0.0649, name: '豹纹' },
  maze: { feed: 0.029, kill: 0.057, name: '迷宫' },
  coral: { feed: 0.0545, kill: 0.062, name: '珊瑚' },
  cells: { feed: 0.035, kill: 0.065, name: '细胞' },
  waves: { feed: 0.014, kill: 0.045, name: '波浪' },
  spots: { feed: 0.03, kill: 0.062, name: '斑点' },
  stripes: { feed: 0.04, kill: 0.06, name: '条纹' },
  chaos: { feed: 0.026, kill: 0.051, name: '混沌' },
}
const presetOptions = Object.entries(presets).map(([k, v]) => ({ label: v.name, value: k }))

function applyPreset(name: string) {
  const p = presets[name]
  if (!p) return
  feed.value = p.feed
  kill.value = p.kill
  clear()
}

// WebGL 资源
let gl: WebGL2RenderingContext | null = null
let program: WebGLProgram | null = null
let textures: WebGLTexture[] = []
let framebuffers: WebGLFramebuffer[] = []
let quadBuffer: WebGLBuffer | null = null
let animationId = 0
let disposed = false
let currentBuffer = 0
let iterations = 0

// 鼠标笔刷
let mouseX = -1, mouseY = -1, mouseDown = false

const vertexShader = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0, 1);
}`

const simulationShader = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform float uFeed, uKill, uDA, uDB;
uniform vec2 uMouse;
uniform float uBrushSize, uBrushActive;

void main() {
  vec2 uv = vUv;
  vec2 prev = texture(uPrev, uv).rg;
  float a = prev.r, b = prev.g;

  // 9 点 Laplacian
  vec2 lap = vec2(0);
  lap += texture(uPrev, uv + vec2(-uTexel.x, -uTexel.y)).rg * 0.05;
  lap += texture(uPrev, uv + vec2(0, -uTexel.y)).rg * 0.2;
  lap += texture(uPrev, uv + vec2(uTexel.x, -uTexel.y)).rg * 0.05;
  lap += texture(uPrev, uv + vec2(-uTexel.x, 0)).rg * 0.2;
  lap += texture(uPrev, uv).rg * -1.0;
  lap += texture(uPrev, uv + vec2(uTexel.x, 0)).rg * 0.2;
  lap += texture(uPrev, uv + vec2(-uTexel.x, uTexel.y)).rg * 0.05;
  lap += texture(uPrev, uv + vec2(0, uTexel.y)).rg * 0.2;
  lap += texture(uPrev, uv + vec2(uTexel.x, uTexel.y)).rg * 0.05;

  float reaction = a * b * b;
  float newA = a + (uDA * lap.r - reaction + uFeed * (1.0 - a));
  float newB = b + (uDB * lap.g + reaction - (uKill + uFeed) * b);

  // 笔刷注入 B
  if (uBrushActive > 0.5) {
    float dist = length((uv - uMouse) / uTexel);
    if (dist < uBrushSize) {
      newB = 0.9;
      newA = 0.1;
    }
  }

  fragColor = vec4(clamp(newA, 0.0, 1.0), clamp(newB, 0.0, 1.0), 0, 1);
}`

const renderShader = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPrev;
uniform int uColorMap;

vec3 viridis(float t) {
  return vec3(
    0.2777 + t * (-0.1051 + t * (-0.3308 + t * (4.6342 + t * (-5.7992 + t * 2.1567)))),
    0.0054 + t * (1.4046 + t * (0.2147 + t * (-5.7991 + t * (7.2494 + t * -2.8294)))),
    0.3340 + t * (1.3845 + t * (0.0954 + t * (-4.6342 + t * (5.7992 + t * -2.1567))))
  );
}

vec3 plasma(float t) {
  return vec3(
    0.0587 + t * (2.1765 + t * (-2.6898 + t * (6.1303 + t * (-11.1072 + t * 5.6584)))),
    0.0233 + t * (0.1497 + t * (2.7608 + t * (-8.9158 + t * (10.9636 + t * -4.5636)))),
    0.5434 + t * (0.5062 + t * (0.1272 + t * (-2.4154 + t * (2.1567 + t * -0.6145))))
  );
}

vec3 ocean(float t) {
  return vec3(t * 0.2, t * 0.6 + 0.2, t * 0.8 + 0.2);
}

void main() {
  float b = texture(uPrev, vUv).g;
  float t = clamp(b * 3.0, 0.0, 1.0);
  vec3 color;
  if (uColorMap == 0) color = viridis(t);
  else if (uColorMap == 1) color = plasma(t);
  else color = ocean(t);
  fragColor = vec4(color, 1);
}`

function createShader(type: number, source: string): WebGLShader | null {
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

function createProgram(vs: string, fs: string): WebGLProgram | null {
  if (!gl) return null
  const vertex = createShader(gl.VERTEX_SHADER, vs)
  const fragment = createShader(gl.FRAGMENT_SHADER, fs)
  if (!vertex || !fragment) return null
  const prog = gl.createProgram()
  if (!prog) return null
  gl.attachShader(prog, vertex)
  gl.attachShader(prog, fragment)
  gl.linkProgram(prog)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(prog))
    gl.deleteProgram(prog)
    return null
  }
  return prog
}

function createTexture(width: number, height: number): WebGLTexture | null {
  if (!gl) return null
  const tex = gl.createTexture()
  if (!tex) return null
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
  return tex
}

function initWebGL() {
  if (!canvas.value || disposed) return false

  gl = canvas.value.getContext('webgl2', { preserveDrawingBuffer: false })
  if (!gl) {
    console.error('WebGL2 not available')
    return false
  }

  const w = canvas.value.width
  const h = canvas.value.height

  // 创建双缓冲纹理
  for (let i = 0; i < 2; i++) {
    const tex = createTexture(w, h)
    if (!tex) return false
    textures.push(tex)

    const fb = gl.createFramebuffer()
    if (!fb) return false
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    framebuffers.push(fb)

    // 初始化：A=1, B=0
    const data = new Uint8Array(w * h * 4)
    for (let j = 0; j < data.length; j += 4) {
      data[j] = 255     // A
      data[j + 1] = 0   // B
      data[j + 2] = 0
      data[j + 3] = 255
    }
    // 中心注入 B
    const cx = Math.floor(w / 2), cy = Math.floor(h / 2)
    for (let y = cy - 10; y < cy + 10; y++) {
      for (let x = cx - 10; x < cx + 10; x++) {
        const idx = (y * w + x) * 4
        if (idx >= 0 && idx < data.length) {
          data[idx] = 0
          data[idx + 1] = 230
        }
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data)
  }

  // 创建 quad
  quadBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

  // 创建程序
  const simProg = createProgram(vertexShader, simulationShader)
  const renderProg = createProgram(vertexShader, renderShader)
  if (!simProg || !renderProg) return false

  program = simProg // 默认用模拟程序

  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return true
}

function simulate() {
  if (!gl || !program || disposed) return

  const w = canvas.value!.width
  const h = canvas.value!.height

  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
  const posLoc = gl.getAttribLocation(program, 'aPos')
  gl.enableVertexAttribArray(posLoc)
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

  // 设置 uniforms
  gl.uniform2f(gl.getUniformLocation(program, 'uTexel'), 1 / w, 1 / h)
  gl.uniform1f(gl.getUniformLocation(program, 'uFeed'), feed.value)
  gl.uniform1f(gl.getUniformLocation(program, 'uKill'), kill.value)
  gl.uniform1f(gl.getUniformLocation(program, 'uDA'), dA.value)
  gl.uniform1f(gl.getUniformLocation(program, 'uDB'), dB.value)
  gl.uniform2f(gl.getUniformLocation(program, 'uMouse'), mouseX / w, mouseY / h)
  gl.uniform1f(gl.getUniformLocation(program, 'uBrushSize'), brushSize.value)
  gl.uniform1f(gl.getUniformLocation(program, 'uBrushActive'), mouseDown && brushMode.value ? 1 : 0)

  // 绑定上一帧纹理
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, textures[currentBuffer])
  gl.uniform1i(gl.getUniformLocation(program, 'uPrev'), 0)

  // 渲染到另一缓冲
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffers[1 - currentBuffer])
  gl.viewport(0, 0, w, h)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  currentBuffer = 1 - currentBuffer
}

function render() {
  if (!gl || disposed) return

  // 切换到渲染程序
  const renderProg = createProgram(vertexShader, renderShader)
  if (!renderProg) return

  gl.useProgram(renderProg)
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
  const posLoc = gl.getAttribLocation(renderProg, 'aPos')
  gl.enableVertexAttribArray(posLoc)
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

  const colorMapIdx = { viridis: 0, plasma: 1, ocean: 2 }[colorMap.value] ?? 0
  gl.uniform1i(gl.getUniformLocation(renderProg, 'uColorMap'), colorMapIdx)

  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, textures[currentBuffer])
  gl.uniform1i(gl.getUniformLocation(renderProg, 'uPrev'), 0)

  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.viewport(0, 0, canvas.value!.width, canvas.value!.height)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  gl.deleteProgram(renderProg)
}

function clear() {
  if (!gl || disposed) return
  const w = canvas.value!.width
  const h = canvas.value!.height
  const data = new Uint8Array(w * h * 4)
  for (let j = 0; j < data.length; j += 4) {
    data[j] = 255
    data[j + 1] = 0
    data[j + 2] = 0
    data[j + 3] = 255
  }
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2)
  for (let y = cy - 10; y < cy + 10; y++) {
    for (let x = cx - 10; x < cx + 10; x++) {
      const idx = (y * w + x) * 4
      if (idx >= 0 && idx < data.length) {
        data[idx] = 0
        data[idx + 1] = 230
      }
    }
  }
  for (const tex of textures) {
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data)
  }
}

function paint(e: PointerEvent) {
  if (!brushMode.value) return
  const rect = canvas.value!.getBoundingClientRect()
  mouseX = (e.clientX - rect.left) * (canvas.value!.width / rect.width)
  mouseY = (e.clientY - rect.top) * (canvas.value!.height / rect.height)
  mouseDown = e.buttons > 0
}

// 动画循环
let lastTime = performance.now()
let frameCount = 0
function loop() {
  if (disposed) return
  animationId = requestAnimationFrame(loop)

  const now = performance.now()
  frameCount++
  if (now - lastTime >= 1000) {
    fps.value = frameCount
    frameCount = 0
    lastTime = now
  }

  if (running.value) {
    for (let i = 0; i < speed.value; i++) {
      simulate()
      iterations++
    }
    render()
  }
}

// 初始化
function init() {
  if (!canvas.value || disposed) return
  canvas.value.width = 512
  canvas.value.height = 512
  if (initWebGL()) {
    loop()
  }
}

// 监听参数变化
watch([feed, kill, dA, dB], () => {
  // 参数变化时继续模拟，不需要清空
})

watch(colorMap, () => {
  // 颜色映射变化时重新渲染
  if (!running.value) render()
})

// 启动
setTimeout(init, 100)

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animationId)

  if (gl) {
    // 释放纹理
    for (const tex of textures) {
      gl.deleteTexture(tex)
    }
    textures = []

    // 释放帧缓冲
    for (const fb of framebuffers) {
      gl.deleteFramebuffer(fb)
    }
    framebuffers = []

    // 释放缓冲区
    if (quadBuffer) {
      gl.deleteBuffer(quadBuffer)
      quadBuffer = null
    }

    // 释放程序
    if (program) {
      gl.deleteProgram(program)
      program = null
    }

    // 强制释放 WebGL 上下文
    const ext = gl.getExtension('WEBGL_lose_context')
    if (ext) ext.loseContext()
    gl = null
  }
})
</script>

<style scoped>
canvas {
  width: 100%;
  height: clamp(320px, 54vh, 600px);
  touch-action: none;
  cursor: crosshair;
  image-rendering: pixelated;
}
</style>
