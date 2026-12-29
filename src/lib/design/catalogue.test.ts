import { existsSync, readdirSync, readFileSync } from "fs"
import { basename, join } from "path"

import { expect, test } from "@playwright/test"

import { GROUPS, PIECES } from "$lib/design/catalogue"

const DESIGN: string = "src/lib/design"
const GALLERY: string = join(DESIGN, "gallery")
const PAGE: string = "src/routes/design/+page.svelte"

/** The files in a folder and its subfolders, relative to it. */
function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? filesIn(join(folder, entry.name)).map((file) => `${entry.name}/${file}`)
      : [entry.name],
  )
}

/** What a file says without its comments: what is commented out isn't used. */
function codeOf(path: string): string {
  return readFileSync(path, "utf8")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
}

const art: string[] = filesIn(join(DESIGN, "art"))

/** The pieces themselves: everything but the page, the list and the drawings. */
const pieceFiles: string[] = filesIn(DESIGN).filter(
  (file) => /\.(css|svelte|ts)$/.test(file) && !/^(gallery|art)\/|^catalogue/.test(file),
)

const gallery: Map<string, string> = new Map(
  filesIn(GALLERY).map((file) => [file, codeOf(join(GALLERY, file))]),
)

/** The tiles of the page, with what is written inside. */
const tiles: { id: string; content: string }[] = [...gallery.values()].flatMap((code) =>
  [...code.matchAll(/<Tile\s[^>]*?\bid="([^"]+)"[^>]*>([\s\S]*?)<\/Tile>/g)].map(
    ([, id, content]) => ({ id, content }),
  ),
)
const tileIds: string[] = tiles.map((tile) => tile.id)
const ids: string[] = PIECES.map((piece) => piece.id)

test("every file in art/ is used by the styles or by a component", () => {
  // Not by the page or the list: showing a picture doesn't make it part of the new look
  const code: string = pieceFiles.map((file) => codeOf(join(DESIGN, file))).join("\n")
  expect(art.filter((file) => !code.includes(`art/${file}`))).toEqual([])
})

test("the logo that shows before anything is downloaded is the same one", () => {
  const [first, logo]: string[] = ["static/logo.svg", join(DESIGN, "art/logo.svg")].map((file) =>
    readFileSync(file, "utf8"),
  )
  expect(first).toBe(logo)
})

test("every component is used by another one or by the page", () => {
  const code: Map<string, string> = new Map(
    filesIn("src")
      .filter((file) => file.endsWith(".svelte"))
      .map((file) => [join("src", file), codeOf(join("src", file))]),
  )
  const unused: string[] = [...code.keys()].filter((file) => {
    // The previews are opened by their address, and the screens are loaded when they are needed
    if (!file.startsWith(DESIGN) || file.includes("/previews/")) return false
    const name: string = basename(file, ".svelte")
    const use: RegExp = new RegExp(`<${name}[\\s/>]|/${name}\\.svelte"`)
    return ![...code].some(([other, text]) => other !== file && use.test(text))
  })
  expect(unused).toEqual([])
})

test("the page shows every group", () => {
  const page: string = codeOf(PAGE)
  const shown: string[] = [...gallery]
    .filter(([file]) => page.includes(`<${basename(file, ".svelte")} />`))
    .flatMap(([, code]) => [...code.matchAll(/<Group\s[^>]*?\bname="([^"]+)"/g)])
    .map(([, name]) => name)
  expect(shown.sort()).toEqual([...GROUPS].sort())
  expect(GROUPS.filter((group) => !PIECES.some((piece) => piece.group === group))).toEqual([])
})

test("every piece has one tile, and every tile a piece", () => {
  expect(ids.filter((id) => !tileIds.includes(id))).toEqual([])
  expect(tileIds.filter((id) => !ids.includes(id))).toEqual([])
  expect(tileIds.filter((id, index) => tileIds.indexOf(id) !== index)).toEqual([])
  expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([])
})

test("every variant is written in its tile", () => {
  const missing: string[] = PIECES.flatMap((piece) => {
    const content: string = tiles.find((tile) => tile.id === piece.id)?.content ?? ""
    // These two show the variants of the catalogue, whatever they are
    if (/<(Swatches|IconLooks)\s/.test(content)) return []
    // Some tiles take their names, or all they show, from another file
    const texts: string[] = [content]
    if (content.includes("<Movements")) texts.push(gallery.get("Movements.svelte") ?? "")
    if (content.includes("<ReactionLooks")) texts.push(gallery.get("ReactionLooks.svelte") ?? "")
    if (content.includes("CHARACTER_NAMES")) texts.push(gallery.get("character_names.ts") ?? "")
    return piece.variants
      .filter((variant) => !texts.some((text) => text.includes(`"${variant}"`)))
      .map((variant) => `${piece.id}: ${variant}`)
  })
  expect(missing).toEqual([])
})

test("every piece says where it is used, and has a name and variants", () => {
  for (const piece of PIECES) {
    expect(
      piece.screens.filter((screen) => screen.trim() !== ""),
      piece.id,
    ).not.toEqual([])
    expect(piece.variants, piece.id).not.toEqual([])
    expect(piece.name.trim(), piece.id).not.toBe("")
  }
})

test("the files of the pieces exist, and no file in art/ is left out", () => {
  const files: string[] = PIECES.flatMap((piece) => piece.files)
  const missing: string[] = files.filter(
    (file) => !existsSync(file.startsWith("/") ? join("static", file) : join(DESIGN, file)),
  )
  expect(missing).toEqual([])
  // Those of the home page on a computer are larger copies of drawings that are in the list
  const listed: string[] = art.filter((file) => !file.startsWith("desktop/"))
  expect(listed.filter((file) => !files.includes(`art/${file}`))).toEqual([])
})

test("no picture is cut out with a mask, which Safari draws blurred", () => {
  // Two icons need one: they have a single colour and go on any background, so nothing can cover a line
  const pictures: string[] = art.filter((file) => /\.svg$/.test(file) && !file.startsWith("icons/"))
  expect(pictures.length).toBeGreaterThan(0)
  const masked: string[] = pictures.filter((file) =>
    readFileSync(join(DESIGN, "art", file), "utf8").includes("<mask"),
  )
  expect(masked).toEqual([])
})

test("the colours shown are those of the pieces", () => {
  const styles: string = pieceFiles.map((file) => codeOf(join(DESIGN, file))).join("\n")
  const drawings: string = art
    .filter((file) => file.endsWith(".svg"))
    .map((file) => readFileSync(join(DESIGN, "art", file), "utf8"))
    .join("\n")
  const shown: string[] = PIECES.filter((piece) => piece.id.startsWith("colour-")).flatMap(
    (piece) => piece.variants.map((variant) => variant.slice(variant.lastIndexOf("#"))),
  )
  expect(shown.filter((colour) => !`${styles}\n${drawings}`.includes(colour))).toEqual([])

  // The other way round, for the colours that have a name
  const named: RegExpMatchArray[] = [
    ...codeOf(join(DESIGN, "base.css")).matchAll(/(--[\w-]+): (#[0-9a-f]{6});/g),
  ]
  expect(named.length).toBeGreaterThan(0)
  expect(named.filter(([, , colour]) => !shown.includes(colour)).map(([, name]) => name)).toEqual(
    [],
  )
  expect(named.filter(([, name]) => !styles.includes(`var(${name})`))).toEqual([])
})

test("every style sits under .new-look, away from the old pages", () => {
  for (const file of filesIn(DESIGN).filter((name) => name.endsWith(".css"))) {
    const css: string = codeOf(join(DESIGN, file))
      .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, "")
      .replace(/@import[^;]+;/g, "")
    // Commas inside :is() don't separate selectors
    const selectors: string[] = [...css.matchAll(/([^{};]+)\{/g)]
      .map(([, selector]) => selector.trim())
      .filter((selector) => !selector.startsWith("@"))
      .flatMap((selector) => selector.split(/,(?![^(]*\))/))
      .map((selector) => selector.trim())
    expect(
      selectors.filter((selector) => !/^\.new-look(?![\w-])/.test(selector)),
      file,
    ).toEqual([])
  }
})

test("a component styles nothing outside itself", () => {
  const paths: string[] = [
    PAGE,
    ...filesIn(DESIGN)
      .filter((file) => file.endsWith(".svelte"))
      .map((file) => join(DESIGN, file)),
  ]
  for (const path of paths) {
    const styles: string = codeOf(path).match(/<style[^>]*>([\s\S]*)<\/style>/)?.[1] ?? ""
    // :global() is for what comes after a class of the component
    expect(styles.match(/(^|[{},;])\s*:global.*/g) ?? [], path).toEqual([])
  }
})

test("the middle of a frame has the colour that its picture has around it", () => {
  const css: string = filesIn(DESIGN)
    .filter((file) => file.endsWith(".css"))
    .map((file) => codeOf(join(DESIGN, file)))
    .join("\n")
  const colours: Map<string, string> = new Map(
    [...css.matchAll(/(--[\w-]+): (#[0-9a-f]+);/g)].map(([, name, colour]) => [name, colour]),
  )
  const framed: string[][] = [...css.matchAll(/\{([^{}]*)\}/g)].flatMap(([, rule]) => {
    const frame: string | undefined = /--fr: url\((.+?)\)/.exec(rule)?.[1]
    const middle: string | undefined = /--in: (.+?);/.exec(rule)?.[1]
    return frame && middle
      ? [[frame, colours.get(/var\((.+)\)/.exec(middle)?.[1] ?? "") ?? middle]]
      : []
  })
  expect(framed.length).toBeGreaterThan(15)
  const different: string[][] = framed.filter(
    ([frame, middle]) => !codeOf(join(DESIGN, frame)).includes(`stroke="${middle}"`),
  )
  expect(different).toEqual([])
})
