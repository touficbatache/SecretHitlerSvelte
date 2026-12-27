/**
 * Draws the paper grain of the stamped frames: `node scripts/paper.mjs` writes src/lib/design/art/paper.webp.
 *
 * Fine and even, with as much light as dark: the paper keeps its colour and its brightness. A grain that
 * only darkens makes it look dirty, a coarse one looks like stains, and fibres look like hair.
 * It repeats without a seam, and always comes out the same.
 */
import { writeFileSync } from "node:fs"

import { chromium } from "@playwright/test"

const OUT = process.argv[2] ?? "src/lib/design/art/paper.webp"

const browser = await chromium.launch()
const page = await browser.newPage()
const picture = await page.evaluate(() => {
  const SIZE = 256
  const LIGHT = [255, 255, 255]
  const DARK = [96, 58, 10]
  /** How see-through the grain is: the strongest of its steps, of 255. */
  const STRONGEST = 24
  const STEPS = 4

  let seed = 20261227
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const at = (x, y) => (((y % SIZE) + SIZE) % SIZE) * SIZE + (((x % SIZE) + SIZE) % SIZE)
  const even = (values) => {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    const spread = Math.sqrt(
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
    )
    return values.map((value) => (value - mean) / spread)
  }
  const blurred = (values, radius) => {
    const weights = []
    for (let i = -Math.ceil(radius * 3); i <= radius * 3; i++)
      weights.push([i, Math.exp(-(i * i) / (2 * radius * radius))])
    const along = (from, dx, dy) =>
      from.map((_, i) =>
        weights.reduce(
          (sum, [step, weight]) =>
            sum + weight * from[at((i % SIZE) + step * dx, Math.floor(i / SIZE) + step * dy)],
          0,
        ),
      )
    return along(along(values, 1, 0), 0, 1)
  }
  const noise = (radius) =>
    even(
      blurred(
        Array.from({ length: SIZE * SIZE }, () => random() - 0.5),
        radius,
      ),
    )

  const grain = noise(0.6)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = SIZE
  const context = canvas.getContext("2d")
  const image = context.createImageData(SIZE, SIZE)
  grain.forEach((value, i) => {
    const step = Math.min(STEPS, Math.round((Math.abs(value) / 2.6) * STEPS))
    image.data.set([...(value > 0 ? LIGHT : DARK), (step / STEPS) * STRONGEST], i * 4)
  })
  context.putImageData(image, 0, 0)
  return canvas.toDataURL("image/webp", 1).split(",")[1]
})
await browser.close()
writeFileSync(OUT, Buffer.from(picture, "base64"))
