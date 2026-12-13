// SPDX-License-Identifier: AGPL-3.0-only
import { bounds, type Point } from './world.ts'

const limit = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b))
export class Camera {
  x = bounds.width / 2
  y = bounds.height / 2
  zoom = 1
  width = 1
  height = 1
  get scale() {
    return this.zoom * Math.min(this.width / bounds.width, this.height / bounds.height)
  }
  screen(p: Point) {
    return {
      x: this.width / 2 + (p.x - this.x) * this.scale,
      y: this.height / 2 + (p.y - this.y) * this.scale,
    }
  }
  world(p: Point) {
    return {
      x: this.x + (p.x - this.width / 2) / this.scale,
      y: this.y + (p.y - this.height / 2) / this.scale,
    }
  }
  focus(p: Point) {
    this.x = limit(p.x, 0, bounds.width)
    this.y = limit(p.y, 0, bounds.height)
  }
  pan(dx: number, dy: number) {
    this.focus({ x: this.x - dx / this.scale, y: this.y - dy / this.scale })
  }
  zoomAt(zoom: number, p: Point = { x: this.width / 2, y: this.height / 2 }) {
    const anchor = this.world(p)
    this.zoom = limit(zoom, 1, 4)
    const end = this.screen(anchor)
    this.pan(p.x - end.x, p.y - end.y)
  }
  home() {
    this.x = bounds.width / 2
    this.y = bounds.height / 2
    this.zoom = 1
  }
}
