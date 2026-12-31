import { fixture, encode } from '../src/lib/replay.js'
const recording = fixture()
const frames = encode(recording)
export function stream(req, res) {
  let index = Number(req.headers['last-event-id'] || 0)
  if (!Number.isInteger(index) || index < 0 || index >= frames.length) {
    res.writeHead(204)
    return res.end()
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
  if (!index) res.write('retry: 750\nevent: init\ndata: ' + JSON.stringify(recording.initial) + '\n\n')
  const timer = setInterval(() => {
    const frame = frames[index++]
    res.write('id: ' + index + '\ndata: ' + JSON.stringify(frame) + '\n\n')
    if (index === frames.length) { clearInterval(timer); res.end() }
  }, 100)
  res.on('close', () => clearInterval(timer))
}
