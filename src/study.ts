// SPDX-License-Identifier: AGPL-3.0-only
// Isolated camera and silhouette experiment. No engine state or external textures.
import { tiles } from './world'

type P = [x: number, height: number, z: number]
const vertices: number[] = []
const TAU = Math.PI * 2
const tint = {
  sea: 0x2989a1,
  river: 0x55b8ba,
  grass: 0x9ebd66,
  forest: 0x6a9857,
  marsh: 0x80af80,
  sand: 0xedd492,
  mountain: 0x87948a,
  hill: 0x91a459,
}
let seed = 261
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

function tri(a: P, b: P, c: P, color: number, light = 1) {
  const r = (color >> 16) * light / 255
  const g = ((color >> 8) & 255) * light / 255
  const blue = (color & 255) * light / 255
  vertices.push(...a, r, g, blue, ...b, r, g, blue, ...c, r, g, blue)
}

// Tapered polygon, with painted facets lit from the upper left.
function form(
  x: number,
  y: number,
  z: number,
  radius: number,
  h: number,
  top: number,
  color: number,
  sides = 6,
  stretch = 1,
) {
  function edge(i: number, r: number, level: number): P {
    const angle = TAU * i / sides - Math.PI / sides
    return [x + r * Math.cos(angle), level, z + stretch * r * Math.sin(angle)]
  }
  for (let i = 0; i < sides; i++) {
    const a = edge(i, radius, y), b = edge(i + 1, radius, y)
    const c = edge(i + 1, top, y + h), d = edge(i, top, y + h)
    const light = .81 - .17 * Math.cos(TAU * i / sides + .25)
    if (h > 0) tri(a, b, d, color, light)
    if (top > 0) {
      if (h > 0) tri(b, c, d, color, light)
      tri([x, y + h, z], d, c, color)
    }
  }
}

function box(x: number, y: number, z: number, w: number, h: number, depth: number, color: number) {
  form(x, y, z, w / Math.SQRT2, h, w / Math.SQRT2, color, 4, depth / w)
}

function tree(x: number, y: number, z: number, h: number) {
  form(x + .05, y + .002, z, h * .38, 0, h * .38, 0x456942, 6, .64)
  box(x, y, z, .043, h * .53, .043, 0x7c5039)
  if (noise() > .25) {
    form(x, y + h * .16, z, h * .32, h * .65, 0, 0x1e6354)
    form(x, y + h * .44, z, h * .24, h * .56, 0, noise() > .5 ? 0x368760 : 0x277562)
  } else {
    form(x, y + h * .22, z, .04, h * .38, h * .35, 0x5d9246)
    form(x, y + h * .6, z, h * .35, h * .35, h * .16, 0x92be48)
  }
}

function town(x: number, y: number, z: number, flag: number) {
  form(x, y, z, .48, .055, .445, 0xd6b67d)
  for (let i = 0; i < 7; i++) {
    const a = TAU * i / 6
    const px = x + (i ? .31 * Math.cos(a) : 0)
    const pz = z + (i ? .31 * Math.sin(a) : 0)
    const w = i ? .16 : .25, h = i ? .13 + .08 * noise() : .44
    box(px, y + .055, pz, w, h, w, 0xffe6bc)
    box(px, y + .055, pz + w * .51, .041, .095, .01, 0x523c35)
    form(px, y + h + .055, pz, w * .87, w * .8, 0, i ? 0xc65332 : 0x405265, 4)
  }
  box(x, y + .65, z, .022, .3, .022, 0x5d4532)
  tri([x, y + .95, z], [x + .27, y + .88, z], [x, y + .8, z], flag)
}

function buildValley() {
  const structures: Array<() => void> = []
  for (const { col, row, kind } of tiles) {
    const x = col + (row % 2) * .5 - 7.75, z = (row - 5.5) * Math.sqrt(3) / 2
    const water = kind === 'sea' || kind === 'river'
    const y = water ? 0 : kind === 'hill' ? .28 : kind === 'mountain' ? .32 : .15
    const color = kind === 'sea' && noise() < .4 ? 0x328fa6 : tint[kind]
    form(x, -.48, z, .578, .44, .578, 0x51493e)
    form(x, -.04, z, .578, y + .04, water ? .578 : .55, color)
    const mouth = col === 5 && row === 7, pass = col === 11 && row === 3
    if (mouth || pass || (col === 12 && row === 7)) {
      structures.push(() => town(x, y, z, mouth ? 0x006a95 : pass ? 0xb6282a : 0xffbe29))
      if (mouth) {
        structures.push(() => {
          box(x, y, z + .93, .18, .045, 1.24, 0xa97743)
          for (const side of [-1, 1]) box(x + side * .09, 0, z + 1.52, .04, y + .09, .04, 0x66442a)
        })
      }
    } else if (col === 5 && row === 5) {
      structures.push(() => {
        for (const side of [-1, 1]) {
          box(x + side * .38, 0, z, .15, .26, .31, 0xd2c7a6)
          box(x, .26, z + side * .14, 1.24, .075, .035, 0x704831)
        }
        box(x, .195, z, 1.28, .065, .32, 0xbe873e)
      })
    } else if (kind === 'mountain') {
      const h = .95 + noise() * 1.22
      form(x, y, z, .57, h * .65, .195, 0x92908a)
      form(x, y + h * .65, z, .199, h * .35, 0, 0xfefbe6)
    } else if (water) {
      if (kind === 'sea' && (col + row * 5) % 17 === 0) {
        structures.push(() => {
          form(x, 0, z, .18, .10, .28, 0x955836, 6, .35)
          box(x, .1, z, .02, .44, .02, 0x583a26)
          tri([x, .52, z], [x, .14, z], [x - .24, .14, z], 0xffffe8)
          tri([x, .48, z], [x + .19, .17, z], [x + .024, .17, z], 0xf0cd73)
        })
      }
      for (let i = 0; i < 3; i++) {
        const px = x + noise() * .56 - .28, pz = z + noise() * .6 - .3
        tri([px, .004, pz], [px + .12, .004, pz], [px + .08, .004, pz + .024], 0x9fded7)
      }
    } else if (kind === 'forest' || kind === 'hill') {
      const count = kind === 'forest' ? 8 : 3
      for (let i = 0; i < count; i++) {
        const a = TAU * i / count, d = noise() * .31 + .07
        tree(x + Math.cos(a) * d, y, z + Math.sin(a) * d, noise() * .36 + .31)
      }
    } else if (kind === 'grass' && Math.abs(col - 12) + Math.abs(row - 7) <= 2) {
      structures.push(() => {
        for (let i = 0; i < 6; i++) {
          box(x + i * .12 - .3, y, z, .106, .025, .57, i % 2 ? 0xdbab4f : 0xf3cb66)
        }
      })
    } else if (kind === 'grass' && noise() > .47) {
      tree(x - .1, y, z + .14, .46)
    }
  }
  const terrainCount = vertices.length / 6
  structures.forEach((build) => build())
  return terrainCount
}

function renderStudy(canvas: HTMLCanvasElement, gl: WebGLRenderingContext, toggle: HTMLButtonElement) {
  const program = gl.createProgram()!
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw Error(gl.getShaderInfoLog(shader) ?? 'Shader compilation failed')
    }
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  attach(
    gl.VERTEX_SHADER,
    `
    attribute vec3 position, color;
    uniform vec2 scale;
    varying vec3 pigment;
    void main() {
      vec2 p = mat2(.995, .10, -.10, .995) * position.xz;
      vec2 view = vec2(p.x, position.y * .707 - p.y * .707 - .5);
      gl_Position = vec4(view * scale, -(position.y + p.y) * .09, 1.);
      pigment = color;
    }`,
  )
  attach(
    gl.FRAGMENT_SHADER,
    `
    precision mediump float;
    varying vec3 pigment;
    void main() { gl_FragColor = vec4(pigment, 1.); }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw Error(gl.getProgramInfoLog(program) ?? 'Shader link failed')
  }
  gl.useProgram(program)
  const terrainCount = buildValley()
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW)
  for (const [offset, attr] of ['position', 'color'].entries()) {
    const index = gl.getAttribLocation(program, attr)
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index, 3, gl.FLOAT, false, 24, offset * 12)
  }
  gl.enable(gl.DEPTH_TEST)
  const scale = gl.getUniformLocation(program, 'scale')
  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    const fit = Math.min(w / 9.1, h / 5.5)
    gl.viewport(0, 0, w, h)
    gl.uniform2f(scale, fit / w, fit / h)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, toggle.ariaPressed === 'true' ? vertices.length / 6 : terrainCount)
  }
  toggle.onclick = () => {
    toggle.ariaPressed = String(toggle.ariaPressed !== 'true')
    draw()
  }
  new ResizeObserver(draw).observe(canvas)
  draw()
}

const map = document.querySelector('canvas')!
const button = document.querySelector('button')!
const context = map.getContext('webgl', { antialias: true })
if (context) {
  renderStudy(map, context, button)
} else {
  const message = document.createElement('p')
  message.textContent = 'This study requires WebGL. Enable graphics acceleration or return to the atlas.'
  map.replaceWith(message)
  button.hidden = true
}
