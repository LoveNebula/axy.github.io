<template>
  <DemoFrame title="WebGPU · 计算粒子" :fps="fps">
    <template #tools>
      <q-toggle dense v-model="running" label="运行" />
      <q-btn flat dense icon="refresh" label="重置" @click="reset" />
    </template>
    <canvas ref="canvas" />
    <div v-if="!supported" class="fallback">
      <q-icon name="warning" size="48px" color="warning" />
      <p>当前浏览器不支持 WebGPU</p>
      <p class="text-caption">请使用 Chrome 113+ 或 Edge 113+ 浏览器</p>
    </div>
    <div class="stats">
      <div class="stat">粒子数: <b>{{ particleCount.toLocaleString() }}</b></div>
      <div class="stat">后端: <b>{{ backend }}</b></div>
    </div>
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'

const canvas = ref<HTMLCanvasElement>()
const running = param('running', true)
const particleCount = param('particleCount', 100000)
const gravity = param('gravity', 0.5)
const damping = param('damping', 0.99)
const fieldMode = param('fieldMode', 'vortex')

const fps = ref(0)
const supported = ref(false)
const backend = ref('检测中...')

// WebGPU 资源
let device: GPUDevice | null = null
let context: GPUCanvasContext | null = null
let pipeline: GPUComputePipeline | null = null
let renderPipeline: GPURenderPipeline | null = null
let particleBuffer: GPUBuffer | null = null
let uniformBuffer: GPUBuffer | null = null
let bindGroup: GPUBindGroup | null = null
let animationId = 0
let disposed = false

// 计算着色器：更新粒子位置
const computeShader = `
struct Particle {
  pos: vec2f,
  vel: vec2f,
  color: vec4f,
}

struct Uniforms {
  dt: f32,
  gravity: f32,
  damping: f32,
  fieldMode: f32,
  width: f32,
  height: f32,
}

@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(1) var<uniform> uniforms: Uniforms;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) global_id: vec3u) {
  let idx = global_id.x;
  if (idx >= arrayLength(&particles)) {
    return;
  }

  var p = particles[idx];

  // 计算力场
  var force = vec2f(0.0, 0.0);
  let center = vec2f(uniforms.width / 2.0, uniforms.height / 2.0);
  let toCenter = center - p.pos;
  let dist = length(toCenter);

  if (uniforms.fieldMode < 0.5) {
    // 涡旋
    force = vec2f(-toCenter.y, toCenter.x) / max(dist, 1.0) * uniforms.gravity;
  } else if (uniforms.fieldMode < 1.5) {
    // 引力
    force = normalize(toCenter) * uniforms.gravity * 100.0 / max(dist * dist, 100.0);
  } else {
    // 斥力
    force = -normalize(toCenter) * uniforms.gravity * 100.0 / max(dist * dist, 100.0);
  }

  // 更新速度和位置
  p.vel = (p.vel + force * uniforms.dt) * uniforms.damping;
  p.pos = p.pos + p.vel * uniforms.dt;

  // 边界反弹
  if (p.pos.x < 0.0 || p.pos.x > uniforms.width) {
    p.vel.x = -p.vel.x * 0.8;
    p.pos.x = clamp(p.pos.x, 0.0, uniforms.width);
  }
  if (p.pos.y < 0.0 || p.pos.y > uniforms.height) {
    p.vel.y = -p.vel.y * 0.8;
    p.pos.y = clamp(p.pos.y, 0.0, uniforms.height);
  }

  particles[idx] = p;
}
`

// 渲染着色器
const renderShader = `
struct Particle {
  pos: vec2f,
  vel: vec2f,
  color: vec4f,
}

struct Uniforms {
  width: f32,
  height: f32,
}

@group(0) @binding(0) var<storage, read> particles: array<Particle>;
@group(0) @binding(1) var<uniform> uniforms: Uniforms;

struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) color: vec4f,
}

@vertex
fn vertexMain(@builtin(vertex_index) vertexIndex: u32) -> VertexOutput {
  let p = particles[vertexIndex];

  var output: VertexOutput;
  // 转换到 NDC 坐标
  output.position = vec4f(
    (p.pos.x / uniforms.width) * 2.0 - 1.0,
    1.0 - (p.pos.y / uniforms.height) * 2.0,
    0.0,
    1.0
  );
  output.color = p.color;
  return output;
}

@fragment
fn fragmentMain(input: VertexOutput) -> @location(0) vec4f {
  return input.color;
}
`

async function initWebGPU() {
  if (!canvas.value || disposed) return false

  // 检查 WebGPU 支持
  if (!navigator.gpu) {
    supported.value = false
    backend.value = '不支持'
    return false
  }

  try {
    const adapter = await navigator.gpu.requestAdapter()
    if (!adapter) {
      supported.value = false
      backend.value = '无适配器'
      return false
    }

    device = await adapter.requestDevice()
    if (!device) {
      supported.value = false
      backend.value = '无设备'
      return false
    }

    context = canvas.value.getContext('webgpu')
    if (!context) {
      supported.value = false
      backend.value = '无上下文'
      return false
    }

    const format = navigator.gpu.getPreferredCanvasFormat()
    context.configure({
      device,
      format,
      alphaMode: 'premultiplied',
    })

    supported.value = true
    backend.value = 'WebGPU'

    // 创建粒子数据
    const particleData = new Float32Array(particleCount.value * 8) // pos(2) + vel(2) + color(4)
    for (let i = 0; i < particleCount.value; i++) {
      const idx = i * 8
      particleData[idx] = Math.random() * canvas.value.width
      particleData[idx + 1] = Math.random() * canvas.value.height
      particleData[idx + 2] = (Math.random() - 0.5) * 50
      particleData[idx + 3] = (Math.random() - 0.5) * 50
      particleData[idx + 4] = Math.random() * 0.5 + 0.5
      particleData[idx + 5] = Math.random() * 0.5 + 0.5
      particleData[idx + 6] = Math.random() * 0.5 + 0.5
      particleData[idx + 7] = 1.0
    }

    // 创建缓冲区
    particleBuffer = device.createBuffer({
      size: particleData.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    })
    device.queue.writeBuffer(particleBuffer, 0, particleData)

    uniformBuffer = device.createBuffer({
      size: 24, // 6 floats
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    })

    // 创建计算管线
    const computeModule = device.createShaderModule({ code: computeShader })
    pipeline = device.createComputePipeline({
      layout: 'auto',
      compute: {
        module: computeModule,
        entryPoint: 'main',
      },
    })

    // 创建渲染管线
    const renderModule = device.createShaderModule({ code: renderShader })
    renderPipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: {
        module: renderModule,
        entryPoint: 'vertexMain',
      },
      fragment: {
        module: renderModule,
        entryPoint: 'fragmentMain',
        targets: [{ format }],
      },
      primitive: {
        topology: 'point-list',
      },
    })

    // 创建绑定组
    bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: particleBuffer } },
        { binding: 1, resource: { buffer: uniformBuffer } },
      ],
    })

    return true
  } catch (e) {
    console.error('WebGPU init error:', e)
    supported.value = false
    backend.value = '初始化失败'
    return false
  }
}

let lastTime = performance.now()
let frameCount = 0

function loop() {
  if (disposed || !device || !supported.value) return
  animationId = requestAnimationFrame(loop)

  const now = performance.now()
  frameCount++
  if (now - lastTime >= 1000) {
    fps.value = frameCount
    frameCount = 0
    lastTime = now
  }

  if (!running.value || !canvas.value) return

  const dt = Math.min((now - lastTime) / 1000, 0.016)

  // 更新 uniforms
  const uniforms = new Float32Array([
    dt,
    gravity.value,
    damping.value,
    { vortex: 0, attract: 1, repel: 2 }[fieldMode.value] ?? 0,
    canvas.value.width,
    canvas.value.height,
  ])
  device.queue.writeBuffer(uniformBuffer!, 0, uniforms)

  // 计算 pass
  const commandEncoder = device.createCommandEncoder()
  const computePass = commandEncoder.beginComputePass()
  computePass.setPipeline(pipeline!)
  computePass.setBindGroup(0, bindGroup!)
  computePass.dispatchWorkgroups(Math.ceil(particleCount.value / 64))
  computePass.end()

  // 渲染 pass
  const renderPass = commandEncoder.beginRenderPass({
    colorAttachments: [{
      view: context!.getCurrentTexture().createView(),
      clearValue: { r: 0.04, g: 0.06, b: 0.1, a: 1 },
      loadOp: 'clear',
      storeOp: 'store',
    }],
  })
  renderPass.setPipeline(renderPipeline!)
  renderPass.setBindGroup(0, bindGroup!)
  renderPass.draw(particleCount.value)
  renderPass.end()

  device.queue.submit([commandEncoder.finish()])
}

function reset() {
  if (!device || disposed) return

  const particleData = new Float32Array(particleCount.value * 8)
  for (let i = 0; i < particleCount.value; i++) {
    const idx = i * 8
    particleData[idx] = Math.random() * canvas.value!.width
    particleData[idx + 1] = Math.random() * canvas.value!.height
    particleData[idx + 2] = (Math.random() - 0.5) * 50
    particleData[idx + 3] = (Math.random() - 0.5) * 50
    particleData[idx + 4] = Math.random() * 0.5 + 0.5
    particleData[idx + 5] = Math.random() * 0.5 + 0.5
    particleData[idx + 6] = Math.random() * 0.5 + 0.5
    particleData[idx + 7] = 1.0
  }
  device.queue.writeBuffer(particleBuffer!, 0, particleData)
}

async function init() {
  if (!canvas.value || disposed) return

  canvas.value.width = 800
  canvas.value.height = 600

  if (await initWebGPU()) {
    loop()
  }
}

watch([particleCount], () => {
  // 粒子数变化需要重新初始化
  if (device) {
    init()
  }
})

setTimeout(init, 100)

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animationId)

  if (particleBuffer) {
    particleBuffer.destroy()
    particleBuffer = null
  }
  if (uniformBuffer) {
    uniformBuffer.destroy()
    uniformBuffer = null
  }
  if (device) {
    device.destroy()
    device = null
  }
  context = null
  pipeline = null
  renderPipeline = null
  bindGroup = null
})
</script>

<style scoped>
canvas {
  width: 100%;
  height: clamp(320px, 54vh, 600px);
  touch-action: none;
  background: #0a0e1a;
}

.fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 400px;
  color: #7e94b2;
}

.stats {
  display: flex;
  gap: 20px;
  padding: 12px;
  background: #111827;
  border-radius: 6px;
  margin-top: 8px;
}

.stat {
  font-size: 13px;
  color: #7e94b2;
}

.stat b {
  color: #47d9f2;
  font-family: monospace;
}
</style>
