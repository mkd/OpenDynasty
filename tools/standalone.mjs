// SPDX-License-Identifier: AGPL-3.0-only
// Bundle both views for file://, without requiring a local HTTP server.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'

const output = 'OpenDynasty-Preview.html'
const read = (path) => readFile(path, 'utf8')

function swap(html, expected, replacement) {
  if (!html.includes(expected)) throw new Error(`Missing template marker: ${expected}`)
  // A string replacement would interpret dollar sequences in the bundled JS.
  return html.replace(expected, () => replacement)
}

async function page(template, entry) {
  const { outputFiles } = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    legalComments: 'inline',
    minify: false,
  })
  const js = outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script')
  return swap(
    await read(template),
    `<script type="module" src="./${entry}"></script>`,
    `<script type="module">\n${js}</script>`,
  )
}

// Keeping the atlas in place avoids navigating from a blob back to a local
// Safari file URL. The child can request dismissal but cannot access the atlas.
const study = swap(
  await page('study.html', 'src/study.ts'),
  'href="./"',
  `href="#" onclick="parent.postMessage('close-study', '*');return false"`,
)
const studyURL = 'data:text/html;charset=utf-8;base64,' + Buffer.from(study).toString('base64')
const openStudy = `<script type="module">
const link = document.querySelector('[data-offline-study]')
link.addEventListener('click', event => {
  event.preventDefault()
  const modal = document.createElement('dialog')
  modal.style.cssText = 'width:100%;height:100%;max-width:none;max-height:none;padding:0;margin:0;border:none;inset:0'
  const frame = document.createElement('iframe')
  frame.title = 'OpenDynasty 3D study'
  frame.style.cssText = 'display:block;width:100%;height:100%;border:0'
  frame.src = '${studyURL}'
  modal.append(frame)
  document.body.append(modal)
  function receive(message) {
    if (message.source === frame.contentWindow && message.data === 'close-study') modal.close()
  }
  window.addEventListener('message', receive)
  modal.onclose = () => {
    window.removeEventListener('message', receive)
    modal.remove()
    link.focus()
  }
  modal.showModal()
  frame.focus()
})
</script>`

let html = await page('atlas.html', 'src/main.ts')
html = swap(
  html,
  '<link rel="stylesheet" href="./src/style.css">',
  `<style>\n${await read('src/style.css')}\n</style>`,
)
html = swap(html, 'href="./study.html"', 'href="#study" data-offline-study')
html = swap(html, '</body>', openStudy + '\n</body>')

const concepts = (await readdir('public/concepts')).filter((file) => file.endsWith('.png')).sort()
if (concepts.length === 0) throw new Error('Concept images are missing')
// Store each original once. The art selector reuses the full-screen image.
for (const file of concepts) {
  const path = `src="./concepts/${file}"`
  const png = await readFile(`public/concepts/${file}`)
  const key = `data-concept="${file}"`
  html = swap(html, path, `${key} src="data:image/png;base64,${png.toString('base64')}"`)
  html = html.replaceAll(path, key)
}
html = swap(
  html,
  '</body>',
  `<script>
for (const image of document.querySelectorAll('img[data-concept]:not([src])')) {
  image.src = document.querySelector('img[data-concept="' + image.dataset.concept + '"][src]').src
}
</script>
</body>`,
)
if (html.includes('./concepts/')) throw new Error('Unresolved concept image')
await writeFile(output, html)
console.log(
  `${output} · ${concepts.length} original PNGs · ${(Buffer.byteLength(html) / 1048576).toFixed(1)} MiB`,
)

// A small, separate file lets players start a match without decoding the gallery.
let campaign = await page('index.html', 'src/game/play.ts')
campaign = swap(campaign, '<link rel="stylesheet" href="./src/game/game.css">',
  '<style>' + await read('src/game/game.css') + '</style>')
campaign = swap(campaign, 'src="./concepts/quay.png"', 'src="data:image/png;base64,' +
  (await readFile('public/concepts/quay.png')).toString('base64') + '"')
await writeFile('OpenDynasty.html', campaign)
console.log('OpenDynasty.html · playable offline · ' + (Buffer.byteLength(campaign)/1048576).toFixed(1) + ' MiB')
