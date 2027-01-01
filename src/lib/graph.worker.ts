import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'

let simulation, nodes, timer, running = true

// 手动推进布局，限制坐标消息频率；传输缓冲区而非整个对象图。
function step() {
  simulation.tick()
  const done = simulation.alpha() < simulation.alphaMin()
  const positions = new Float32Array(nodes.length * 2)
  for (let i = 0; i < nodes.length; i++) {
    positions[2 * i] = nodes[i].x
    positions[2 * i + 1] = nodes[i].y
  }
  self.postMessage({ positions, done }, {transfer: [positions.buffer]})
  if (running && !done) timer = setTimeout(step, 16)
}

self.onmessage = ({ data }) => {
  if (data.running !== undefined) running = data.running
  if (data.nodes) {
    nodes = data.nodes
    simulation = forceSimulation(nodes).stop()
      .force('charge', forceManyBody().strength(-data.charge).distanceMax(160))
      .force('link', forceLink(data.links).distance(data.distance).strength(.15))
      .force('collide', forceCollide().radius(d => d.r + data.gap))
      .force('cx', forceX(d => data.centers[d.cluster].x).strength(.12))
      .force('cy', forceY(d => data.centers[d.cluster].y).strength(.12))
      .alphaDecay(.08).velocityDecay(.5)
  } else if (data.running === undefined) {
    if (data.pin) Object.assign(nodes[data.pin.id - 1], data.pin)
    simulation.alpha(data.pin ? .2 : .8)
  }
  clearTimeout(timer)
  if (running || data.nodes) step()
}
