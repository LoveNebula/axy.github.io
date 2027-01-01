// Use one vertex per valid DEM sample. Scale x and y by the ground resolution.
export function relief(canvas: HTMLCanvasElement, data: ArrayLike<number>, w: number, h: number, ratio: number) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!gl) throw Error('WebGL2 unavailable')
  const program = gl.createProgram()
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER, `
    layout(location=0) in vec3 position;
    uniform vec2 scale;
    uniform float center;
    uniform float angle;
    out vec3 point;
    void main() {
      point = position;
      vec2 p = mat2(cos(angle),sin(angle),-sin(angle),cos(angle)) * position.xy;
      float rise = (point.z - 1650.) * .0017;
      gl_Position = vec4(vec2(p.x, -.47*p.y + rise - center) * scale, -.48*p.y - rise*.35, 1.);
    }`)
  attach(gl.FRAGMENT_SHADER, `
    in vec3 point;
    uniform float band;
    out vec4 color;
    void main() {
      vec3 v = point * vec3(1.,1.,.0017);
      vec3 n = normalize(cross(dFdx(v), dFdy(v)));
      if(n.z<0.) n=-n;
      float light = .53+.51*dot(n,normalize(vec3(-.65,-.7,.62)));
      vec3 ink = mix(vec3(.065,.155,.40),vec3(.075,.69,.78),smoothstep(1530.,1720.,point.z));
      ink = mix(ink,vec3(.82,1.,.88),smoothstep(1680.,1850.,point.z));
      float t=point.z/10.;
      float line=1.-smoothstep(0.,min(.49,max(.012,fwidth(t)*1.3)),abs(fract(t+.5)-.5));
      float focus=1.-smoothstep(0.,max(fwidth(point.z)*2.,2.),abs(point.z-band));
      vec3 rgb=ink*light+line*vec3(.14,.34,.42);
      color=vec4(mix(rgb,vec3(1.,.86,.42),focus),1.);
    }`)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const vertices = new Float32Array(data.length * 3)
  const indices = []
  for (let i = 0; i < data.length; i++) {
    const x = i % w, y = Math.floor(i/w)
    vertices.set([x/(w-1)*2-1,(y/(h-1)*2-1)*ratio,data[i]], i*3)
    if (x && y && data[i] && data[i-1] && data[i-w] && data[i-w-1]) {
      indices.push(i-w-1,i-w,i,i-1,i-w-1,i)
    }
  }
  const positions = gl.createBuffer(), elements = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, positions)
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW)
  gl.enable(gl.DEPTH_TEST)
  const scale = gl.getUniformLocation(program,'scale')
  const rotation = gl.getUniformLocation(program,'angle')
  const center = gl.getUniformLocation(program,'center')
  let lastAngle: number, low: number, high: number
  const highlight = gl.getUniformLocation(program,'band')
  return {
    draw(angle: number, elevation: number) {
      const dpr = Math.min(devicePixelRatio, 2)
      const width = Math.floor(canvas.clientWidth*dpr), height = Math.floor(canvas.clientHeight*dpr)
      if (!width || !height) return
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      gl.viewport(0,0,width,height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      if (angle !== lastAngle) {
        low=Infinity; high=-Infinity
        const s=Math.sin(angle), c=Math.cos(angle)
        for (let i=0;i<vertices.length;i+=3) {
          if (!vertices[i+2]) continue
          const y = -.47*(s*vertices[i]+c*vertices[i+1]) + (vertices[i+2]-1650)*.0017
          low=Math.min(low,y)
          high=Math.max(high,y)
        }
        lastAngle=angle
      }
      const zoom = Math.min(.94 / (Math.cos(angle)+Math.abs(Math.sin(angle))*ratio), 1.53*height/width/(high-low))
      gl.uniform1f(center,(high+low)/2+.015)
      gl.uniform2f(scale,zoom,zoom*width/height)
      gl.uniform1f(rotation,angle)
      gl.uniform1f(highlight,elevation)
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0)
    },
    dispose() {
      gl.deleteBuffer(positions)
      gl.deleteBuffer(elements)
      gl.deleteProgram(program)
      // 强制释放 WebGL 上下文（浏览器限制 ~16 个 WebGL 上下文，不释放会卡死）
      const ext = gl.getExtension('WEBGL_lose_context')
      if (ext) ext.loseContext()
    }
  }
}
