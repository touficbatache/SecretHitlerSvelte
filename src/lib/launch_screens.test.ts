import { readFileSync } from "node:fs"

import { expect, test } from "@playwright/test"

const LINK: RegExp =
  /rel="apple-touch-startup-image"\s+href="(\/launch\/[^"]+)"\s+media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\)/g

test("each iPhone's launch picture has exactly the size of its screen", () => {
  const html: string = readFileSync("src/app.html", "utf8")
  const links: RegExpMatchArray[] = [...html.matchAll(LINK)]
  expect(links).toHaveLength(html.split('"apple-touch-startup-image"').length - 1)
  expect(links.length).toBeGreaterThan(0)
  for (const [, path, width, height, ratio] of links) {
    const png: Buffer = readFileSync(`static${path}`)
    // Where a PNG says its size
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], path).toEqual([
      Number(width) * Number(ratio),
      Number(height) * Number(ratio),
    ])
  }
})
