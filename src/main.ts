// SPDX-License-Identifier: AGPL-3.0-only
import { createAtlas } from './atlas'

const gallery = document.querySelector<HTMLElement>('#gallery')!
const map = document.querySelector<HTMLElement>('#map')!
const art = document.querySelector<HTMLButtonElement>('#art')!
const explore = document.querySelector<HTMLButtonElement>('#explore')!
const clean = document.querySelector<HTMLButtonElement>('#clean')!
const guide = document.querySelector<HTMLDialogElement>('#guide')!
const architecture = document.querySelector<HTMLDialogElement>('#architecture')!
const choices = [...document.querySelectorAll<HTMLButtonElement>('[data-art]')]
const paintings = [...document.querySelectorAll<HTMLImageElement>('#paintings img')]
let current = 2
let atlas: ReturnType<typeof createAtlas> | undefined

function showArt(index: number) {
  current = (index + paintings.length) % paintings.length
  choices.forEach((choice, i) => {
    choice.ariaPressed = String(i === current)
    paintings[i].classList.toggle('active', i === current)
    paintings[i].ariaHidden = String(i !== current)
  })
  document.querySelector('#counter')!.textContent = '0' + (current + 1) + ' / 03'
}

function fullArt(active: boolean) {
  document.body.classList.toggle('clean', active)
  clean.ariaLabel = active ? 'Show art controls' : 'View full artwork'
  clean.title = clean.ariaLabel + ' (H)'
}

function navigate() {
  const viewMap = location.hash === '#valley'
  if (architecture.open) architecture.close()
  fullArt(false)
  map.hidden = !viewMap
  gallery.hidden = viewMap
  art.hidden = !viewMap
  document.querySelector<HTMLElement>('#benchmark')!.hidden = !viewMap
  document.querySelector<HTMLElement>('#epochs')!.hidden = !viewMap
  if (viewMap) {
    atlas ??= createAtlas()
    atlas.resume()
  } else {
    if (location.hash) explore.focus({ preventScroll: true })
  }
}

choices.forEach((button, i) => button.onclick = () => showArt(i))
clean.onclick = () => fullArt(!document.body.classList.contains('clean'))
explore.onclick = () => {
  location.hash = 'valley'
}
document.querySelector<HTMLButtonElement>('#brand')!.onclick = art.onclick = () => {
  location.hash = 'art'
}
document.querySelector<HTMLButtonElement>('#help')!.onclick = () => guide.showModal()
for (const modal of [guide, architecture]) {
  modal.addEventListener('click', (event) => {
    const b = modal.getBoundingClientRect()
    if (
      event.clientX < b.left || event.clientX > b.right || event.clientY < b.top ||
      event.clientY > b.bottom
    ) {
      modal.close()
    }
  })
}

window.addEventListener('hashchange', navigate)
window.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || guide.open || architecture.open) return
  const key = event.key.toLowerCase()
  if (key === '?') guide.showModal()
  if (map.hidden) {
    if (key === 'arrowright') showArt(current + 1)
    if (key === 'arrowleft') showArt(current - 1)
    if (key === 'h') clean.click()
    if (key === 'escape') fullArt(false)
  } else if (atlas?.handleKey(key)) event.preventDefault()
  else if (key === 'escape') art.click()
})

showArt(2)
navigate()
