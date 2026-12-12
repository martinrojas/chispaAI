// Renders the brand images in public/ from public/favicon.svg (the source of the mark).
// Needs Playwright with Chromium, which is not a project dependency:
//   node scripts/render-brand-assets.mjs
// Outputs: favicon.ico (16 + 32), apple-touch-icon.png (180), og-image.png (1200x630).
// Colours and fonts follow DESIGN.md (Bamboo Breeze, Brand mark).
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const root = fileURLToPath(new URL('..', import.meta.url))
const pub = (f) => `${root}public/${f}`
const font = (pkg, file) => `file://${root}node_modules/@fontsource/${pkg}/files/${file}`
const mark = readFileSync(pub('favicon.svg'), 'utf8')
const sized = (n) => mark.replace('<svg ', `<svg width="${n}" height="${n}" `)

const ogHtml = `<!doctype html><html><head><style>
@font-face { font-family: 'Playfair Display'; font-weight: 700; src: url(${font('playfair-display', 'playfair-display-latin-700-normal.woff2')}); }
@font-face { font-family: 'Lora'; font-style: italic; src: url(${font('lora', 'lora-latin-400-italic.woff2')}); }
@font-face { font-family: 'JetBrains Mono'; src: url(${font('jetbrains-mono', 'jetbrains-mono-latin-400-normal.woff2')}); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; background: #fbfcf5; color: #1c2a29; display: flex; flex-direction: column; padding: 72px 88px 56px; }
main { flex: 1; display: flex; align-items: center; gap: 64px; }
h1 { font: 700 104px/1 'Playfair Display', serif; letter-spacing: -0.01em; }
p { font: italic 44px/1.25 'Lora', serif; margin-top: 20px; }
.meta { font: 400 22px/1 'JetBrains Mono', monospace; letter-spacing: 0.05em; text-transform: uppercase; }
.where { color: #916955; margin-bottom: 28px; }
footer { border-top: 1px solid #e3e3dc; padding-top: 24px; color: #5f6e6d; font-size: 18px; }
</style></head><body>
<main>${sized(300)}<div>
  <div class="meta where">Atlanta · Outages · Injuries · Surprise bills</div>
  <h1>oh-shit.fyi</h1>
  <p>Your next step when<br>things go wrong.</p>
</div></main>
<footer class="meta">Not medical or legal advice · Life in danger? Call 911</footer>
</body></html>`

const browser = await chromium.launch()
async function render(html, w, h, transparent) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.setContent(html)
  await page.evaluate(() => document.fonts.ready)
  const png = await page.screenshot({ omitBackground: transparent })
  await page.close()
  return png
}
const icon = (n, bg = 'transparent', pad = 0) =>
  render(`<body style="margin:0;background:${bg};display:grid;place-items:center;width:${n}px;height:${n}px">${sized(n - 2 * pad)}</body>`, n, n, bg === 'transparent')

// iOS rounds the corners itself, so the home-screen icon is a full square on `neutral`.
writeFileSync(pub('apple-touch-icon.png'), await icon(180, '#fbfcf5', 18))
writeFileSync(pub('og-image.png'), await render(ogHtml, 1200, 630, false))

// favicon.ico: an ICO directory holding two PNG images.
const pngs = [[16, await icon(16)], [32, await icon(32)]]
const head = Buffer.alloc(6)
head.writeUInt16LE(1, 2)
head.writeUInt16LE(pngs.length, 4)
let offset = 6 + 16 * pngs.length
const entries = pngs.map(([n, png]) => {
  const e = Buffer.alloc(16)
  e[0] = n
  e[1] = n
  e.writeUInt16LE(1, 4)
  e.writeUInt16LE(32, 6)
  e.writeUInt32LE(png.length, 8)
  e.writeUInt32LE(offset, 12)
  offset += png.length
  return e
})
writeFileSync(pub('favicon.ico'), Buffer.concat([head, ...entries, ...pngs.map(([, png]) => png)]))

await browser.close()
console.log('Wrote public/favicon.ico, public/apple-touch-icon.png, public/og-image.png')
