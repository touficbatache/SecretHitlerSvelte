import { readdirSync, readFileSync } from "fs"
import { join } from "path"

import { expect, test } from "@playwright/test"

const OVERLAY: string = join("src", "lib", "components", "Overlay.svelte")

const components: { path: string; code: string }[] = readdirSync("src", {
  recursive: true,
  encoding: "utf8",
})
  .filter((file) => file.endsWith(".svelte"))
  .map((file) => join("src", file))
  .map((path) => ({ path, code: readFileSync(path, "utf8").replace(/<!--[\s\S]*?-->/g, "") }))

test("every window is made with Overlay, so that it closes as it opens", () => {
  const others: string[] = components
    .filter(({ path, code }) => path !== OVERLAY && !code.includes("<Overlay"))
    .filter(({ code }) => /role="dialog"|<dialog\b|aria-modal/.test(code) || hasWindow(code))
    .map(({ path }) => path)
  expect(others, "use Overlay.svelte: see Windows in docs/new-look.md").toEqual([])
})

/** On top of everything, and in the way of the page: messages let clicks through. */
function hasWindow(code: string): boolean {
  const classes: string[] = code.match(/class="[^"]*\bz-max\b[^"]*"/g) ?? []
  return classes.some((list) => !list.includes("pointer-events-none"))
}

test("Svelte never keeps a window, or the page around it, until it has closed", () => {
  const code: string = components.find(({ path }) => path === OVERLAY)?.code ?? ""
  expect(code.match(/\b(in|out|transition):\w+(\|\w+)?/g)).toEqual([
    "in:dim|global",
    "in:pop|global",
  ])
})
