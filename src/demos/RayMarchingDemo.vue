<template>
  <DemoFrame title="WebGL · Ray Marching" :fps="fps">
    <template #tools>
      <q-select v-model="scene" dense outlined size="sm" :options="sceneOptions" emit-value map-options label="场景" style="min-width:120px" />
      <q-toggle dense v-model="autoRotate" label="自动旋转" />
    </template>
    <canvas ref="canvas" @pointerdown="pointerDown" @pointermove="pointerMove" @pointerup="pointerUp" />
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'

const canvas = ref<HTMLCanvasElement>()
const maxSteps = param('maxSteps', 64)
const maxDist = param('maxDist', 100)
const smoothness = param('smoothness', 0.3)
const fogDensity = param('fogDensity', 0.02)
const reflections = param('reflections', 0)
const autoRotate = param('autoRotate', true)

const scene = ref('spheres')
const fps = ref(0)

const sceneOptions = [
  { label: '球体组合', value: 'spheres' },
  { label: '分形', value: 'fractal' },
  { label: '无限空间', value: 'infinite' },
  { label: '熔融金属', value: 'molten' },
  { label: '扭曲空间', value: 'twisted' },
]

// WebGL 资源
let gl: WebGL2RenderingContext | null = null
let program: WebGLProgram | null = null
let quadBuffer: WebGLBuffer | null = null
let animationId = 0
let disposed = false

// 相机状态
let cameraAngle = 0
let cameraHeight = 2
let mouseDown = false
let lastMouseX = 0
let lastMouseY = 0

const vertexShader = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos;
  gl_Position = vec4(aPos, 0, 1);
}`

const fragmentShader = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uAngle;
uniform float uHeight;
uniform int uMaxSteps;
uniform float uMaxDist;
uniform float uSmoothness;
uniform float uFogDensity;
uniform int uReflections;
uniform int uScene;

// SDF 函数
float sdSphere(vec3 p, float r) {
  return length(p) - r;
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

// 平滑最小值
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// 场景 SDF
float sceneSDF(vec3 p) {
  if (uScene == 0) {
    // 球体组合
    float d = sdSphere(p - vec3(0, 0, 0), 1.0);
    d = smin(d, sdSphere(p - vec3(2, 0, 0), 0.8), uSmoothness);
    d = smin(d, sdSphere(p - vec3(-2, 0, 0), 0.8), uSmoothness);
    d = smin(d, sdBox(p - vec3(0, -1.5, 0), vec3(3, 0.1, 3)), uSmoothness);
    return d;
  } else if (uScene == 1) {
    // 分形（Mandelbulb 简化版）
    vec3 z = p;
    float dr = 1.0;
    float r = 0.0;
    float power = 8.0 + sin(uTime * 0.5) * 2.0;
    for (int i = 0; i < 5; i++) {
      r = length(z);
      if (r > 2.0) break;
      float theta = acos(z.z / r) * power;
      float phi = atan(z.y, z.x) * power;
      dr = pow(r, power - 1.0) * power * dr + 1.0;
      float zr = pow(r, power);
      z = zr * vec3(sin(theta) * cos(phi), sin(theta) * sin(phi), cos(theta));
      z += p;
    }
    return 0.5 * log(r) * r / dr;
  } else if (uScene == 2) {
    // 无限空间
    vec3 q = mod(p + 2.0, 4.0) - 2.0;
    return sdSphere(q, 0.8);
  } else if (uScene == 3) {
    // 熔融金属
    float d = sdSphere(p - vec3(0, sin(uTime) * 0.5, 0), 1.2);
    d = smin(d, sdTorus(p - vec3(0, 0, 0), vec2(1.5, 0.3)), uSmoothness * 2.0);
    return d;
  } else {
    // 扭曲空间
    vec3 q = p;
    float c = cos(q.y * 2.0 + uTime);
    float s = sin(q.y * 2.0 + uTime);
    q.xz = mat2(c, -s, s, c) * q.xz;
    return sdBox(q, vec3(0.8, 2.0, 0.8));
  }
}

// 法线估计
vec3 getNormal(vec3 p) {
  vec2 e = vec2(0.001, 0);
  return normalize(vec3(
    sceneSDF(p + e.xyy) - sceneSDF(p - e.xyy),
    sceneSDF(p + e.yxy) - sceneSDF(p - e.yxy),
    sceneSDF(p + e.yyx) - sceneSDF(p - e.yyx)
  ));
}

// 软阴影
float softShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
  float res = 1.0;
  float t = mint;
  for (int i = 0; i < 32; i++) {
    float h = sceneSDF(ro + rd * t);
    res = min(res, k * h / t);
    t += clamp(h, 0.01, 0.5);
    if (res < 0.005 || t > maxt) break;
  }
  return clamp(res, 0.0, 1.0);
}

// 光线步进
float rayMarch(vec3 ro, vec3 rd) {
  float t = 0.0;
  for (int i = 0; i < 256; i++) {
    if (i >= uMaxSteps) break;
    vec3 p = ro + rd * t;
    float d = sceneSDF(p);
    if (d < 0.001) return t;
    t += d * 0.9;
    if (t > uMaxDist) break;
  }
  return -1.0;
}

// 着色
vec3 shade(vec3 p, vec3 rd, vec3 n) {
  vec3 lightDir = normalize(vec3(1, 1, -1));
  float diff = max(dot(n, lightDir), 0.0);
  float shadow = softShadow(p + n * 0.01, lightDir, 0.02, 10.0, 8.0);
  float ao = 1.0;

  vec3 baseColor = vec3(0.7, 0.5, 0.9);
  if (uScene == 1) baseColor = vec3(0.9, 0.3, 0.5);
  if (uScene == 3) baseColor = vec3(0.9, 0.7, 0.3);

  vec3 color = baseColor * (0.2 + diff * shadow * 0.8);

  // 镜面反射
  vec3 halfDir = normalize(lightDir - rd);
  float spec = pow(max(dot(n, halfDir), 0.0), 32.0);
  color += vec3(1.0) * spec * 0.5;

  return color;
}

void main() {
  vec2 uv = vUv;
  uv.x *= uResolution.x / uResolution.y;

  // 相机
  vec3 ro = vec3(sin(uAngle) * 5.0, uHeight, cos(uAngle) * 5.0);
  vec3 target = vec3(0, 0, 0);
  vec3 forward = normalize(target - ro);
  vec3 right = normalize(cross(vec3(0, 1, 0), forward));
  vec3 up = cross(forward, right);
  vec3 rd = normalize(forward + uv.x * right + uv.y * up);

  // 光线步进
  float t = rayMarch(ro, rd);
  vec3 color = vec3(0.05, 0.05, 0.1);

  if (t > 0.0) {
    vec3 p = ro + rd * t;
    vec3 n = getNormal(p);
    color = shade(p, rd, n);

    // 反射
    if (uReflections > 0) {
      vec3 reflDir = reflect(rd, n);
      float reflT = rayMarch(p + n * 0.01, reflDir);
      if (reflT > 0.0) {
        vec3 reflP = p + n * 0.01 + reflDir * reflT;
        vec3 reflN = getNormal(reflP);
        vec3 reflColor = shade(reflP, reflDir, reflN);
        color = mix(color, reflColor, 0.3);
      }
    }

    // 雾
    float fog = exp(-t * uFogDensity);
    color = mix(vec3(0.05, 0.05, 0.1), color, fog);
  }

  // 色调映射
  color = color / (color + vec3(1.0));
  color = pow(color, vec3(1.0 / 2.2));

  fragColor = vec4(color, 1.0);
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

function initWebGL() {
  if (!canvas.value || disposed) return false

  gl = canvas.value.getContext('webgl2', { preserveDrawingBuffer: false })
  if (!gl) {
    console.error('WebGL2 not available')
    return false
  }

  // 创建 quad
  quadBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

  // 创建程序
  const vs = createShader(gl.VERTEX_SHADER, vertexShader)
  const fs = createShader(gl.FRAGMENT_SHADER, fragmentShader)
  if (!vs || !fs) return false

  program = gl.createProgram()
  if (!program) return false

  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)

  gl.deleteShader(vs)
  gl.deleteShader(fs)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program))
    return false
  }

  return true
}

function render(time: number) {
  if (!gl || !program || !canvas.value || disposed) return

  const w = canvas.value.width
  const h = canvas.value.height

  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
  const posLoc = gl.getAttribLocation(program, 'aPos')
  gl.enableVertexAttribArray(posLoc)
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

  gl.uniform2f(gl.getUniformLocation(program, 'uResolution'), w, h)
  gl.uniform1f(gl.getUniformLocation(program, 'uTime'), time * 0.001)
  gl.uniform1f(gl.getUniformLocation(program, 'uAngle'), cameraAngle)
  gl.uniform1f(gl.getUniformLocation(program, 'uHeight'), cameraHeight)
  gl.uniform1i(gl.getUniformLocation(program, 'uMaxSteps'), maxSteps.value)
  gl.uniform1f(gl.getUniformLocation(program, 'uMaxDist'), maxDist.value)
  gl.uniform1f(gl.getUniformLocation(program, 'uSmoothness'), smoothness.value)
  gl.uniform1f(gl.getUniformLocation(program, 'uFogDensity'), fogDensity.value)
  gl.uniform1i(gl.getUniformLocation(program, 'uReflections'), reflections.value)

  const sceneIdx = { spheres: 0, fractal: 1, infinite: 2, molten: 3, twisted: 4 }[scene.value] ?? 0
  gl.uniform1i(gl.getUniformLocation(program, 'uScene'), sceneIdx)

  gl.viewport(0, 0, w, h)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}

let lastTime = performance.now()
let frameCount = 0

function loop(time: number) {
  if (disposed) return
  animationId = requestAnimationFrame(loop)

  frameCount++
  if (time - lastTime >= 1000) {
    fps.value = frameCount
    frameCount = 0
    lastTime = time
  }

  if (autoRotate.value) {
    cameraAngle += 0.005
  }

  render(time)
}

function pointerDown(e: PointerEvent) {
  mouseDown = true
  lastMouseX = e.clientX
  lastMouseY = e.clientY
}

function pointerMove(e: PointerEvent) {
  if (!mouseDown) return
  const dx = e.clientX - lastMouseX
  const dy = e.clientY - lastMouseY
  cameraAngle -= dx * 0.01
  cameraHeight = Math.max(0.5, Math.min(10, cameraHeight + dy * 0.02))
  lastMouseX = e.clientX
  lastMouseY = e.clientY
}

function pointerUp() {
  mouseDown = false
}

function init() {
  if (!canvas.value || disposed) return

  canvas.value.width = 800
  canvas.value.height = 600

  if (initWebGL()) {
    animationId = requestAnimationFrame(loop)
  }
}

watch([scene], () => {
  // 场景切换时继续渲染
})

setTimeout(init, 100)

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animationId)

  if (gl) {
    if (quadBuffer) {
      gl.deleteBuffer(quadBuffer)
      quadBuffer = null
    }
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
  cursor: grab;
}

canvas:active {
  cursor: grabbing;
}
</style>
