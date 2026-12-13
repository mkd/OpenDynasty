// SPDX-License-Identifier: AGPL-3.0-only
// Sources are immutable. Replacing the canvas is the signal to refresh the texture.
type Draw = (source: HTMLCanvasElement, x: number, y: number, width: number, height: number) => void

function plane(gl: WebGL2RenderingContext): Draw {
  const program = gl.createProgram()!
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  attach(
    gl.VERTEX_SHADER,
    `#version 300 es
    uniform vec4 rect;
    out vec2 uv;
    void main() {
      uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      vec2 p = rect.xy + uv * rect.zw;
      gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
    }`,
  )
  attach(
    gl.FRAGMENT_SHADER,
    `#version 300 es
    precision highp float;
    uniform sampler2D atlas;
    in vec2 uv;
    out vec4 color;
    void main() { color = texture(atlas, uv, -0.25); }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'Failed to link the atlas shader')
  }
  gl.useProgram(program)
  const rect = gl.getUniformLocation(program, 'rect')
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.clearColor(24 / 255, 84 / 255, 99 / 255, 1)

  let uploaded: HTMLCanvasElement | undefined
  return (source, x, y, width, height) => {
    if (source !== uploaded) {
      let pixels = source
      const ratio = limit / Math.max(source.width, source.height)
      if (ratio < 1) {
        pixels = document.createElement('canvas')
        pixels.width = Math.round(source.width * ratio)
        pixels.height = Math.round(source.height * ratio)
        pixels.getContext('2d')!.drawImage(source, 0, 0, pixels.width, pixels.height)
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      gl.generateMipmap(gl.TEXTURE_2D)
      uploaded = source
    }
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
    gl.viewport(0, 0, w, h)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform4f(rect, x / w, y / h, width / w, height / h)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
}

export function surface(canvas: HTMLCanvasElement): { draw: Draw; kind: string } {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  if (!gl) {
    const ctx = canvas.getContext('2d', { alpha: false })!
    const draw: Draw = (source, x, y, width, height) => {
      ctx.fillStyle = '#185463'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(source, x, y, width, height)
    }
    return { kind: 'Canvas 2D', draw }
  }

  let render = plane(gl)
  let latest: Parameters<Draw> | undefined
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault())
  canvas.addEventListener('webglcontextrestored', () => {
    render = plane(gl)
    if (latest) render(...latest)
  })
  const draw: Draw = (...args) => {
    latest = args
    if (!gl.isContextLost()) render(...args)
  }
  return { kind: 'WebGL 2', draw }
}
