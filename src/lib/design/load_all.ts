/**
 * Everything the new look downloads. These lists build themselves: a new page, screen or drawing is in
 * them as soon as its file exists.
 */
import { preloadCode } from "$app/navigation"
import { picturesLoaded } from "$lib/design/pictures"
import { pageIsThere } from "$lib/opening"
import { addressOf } from "$lib/routing"

/** Only their names are used: SvelteKit downloads a page with the layouts around it. */
const PAGES: Record<string, unknown> = import.meta.glob([
  "/src/routes/**/+page.svelte",
  "!/src/routes/design/**",
])

const SCREENS: Record<string, () => Promise<unknown>> = import.meta.glob([
  "./screens/*.svelte",
  "./screens/desktop/HomeTable.svelte",
])

/** Without those that only the previews show, and the icons and seals: so small that they come with the code. */
const ART: Record<string, string> = import.meta.glob<string>(
  [
    "./art/**/*.{svg,webp}",
    "!./art/{icons,seals}/*",
    "!./art/desktop/{hand,poster}-*",
    "!./art/logo-straight.svg",
  ],
  { eager: true, import: "default", query: "?url" },
)

const FONTS: string[] = ["New Look Text", "New Look Title"]

export async function loadFonts(): Promise<void> {
  await Promise.allSettled(FONTS.map((font) => document.fonts.load(`16px "${font}"`)))
}

/** How long everything else can hold the page. Then it only waits for what it shows itself. */
export const PATIENCE_MS: number = 5000
/** The page's own requests go between these. */
const AT_ONCE: number = 6

export const sleep: (ms: number) => Promise<void> = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms))

/** The pictures stay in memory, ready to be drawn. */
const pictures: HTMLImageElement[] = []

function loadPicture(url: string): Promise<void> {
  const picture: HTMLImageElement = new Image()
  pictures.push(picture)
  picture.src = url
  return picture.decode()
}

/** Runs them a few at a time, in order. */
async function inTurn(tasks: readonly (() => Promise<unknown>)[]): Promise<void> {
  const left: (() => Promise<unknown>)[] = [...tasks]
  async function work(): Promise<void> {
    while (left.length > 0) await left.shift()?.()
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
}

/**
 * Resolves once the page is there, and usually everything that the other pages need. What is still
 * missing after a while goes on downloading behind the page. One file that can't be loaded doesn't hold the others back: its
 * page then says so (see LoadFailed.svelte).
 */
export async function loadAll(onProgress: (fraction: number) => void): Promise<void> {
  let total: number = 0
  let done: number = 0

  /** Counts it for the progress, whether it worked or not. */
  function counted(task: () => Promise<unknown>): () => Promise<void> {
    total++
    return () =>
      task()
        .catch(() => undefined)
        .then(() => onProgress(++done / total))
  }

  const page: () => Promise<void> = counted(pageIsThere)
  const files: (() => Promise<void>)[] = [
    ...Object.values(SCREENS).map(counted),
    ...Object.keys(PAGES).map((file) => counted(() => preloadCode(addressOf(file)))),
    ...Object.values(ART)
      // Other small ones are in the code too: there is nothing to download
      .filter((url) => !url.startsWith("data:"))
      .map((url) => counted(() => loadPicture(url))),
  ]

  await Promise.all([page(), Promise.race([inTurn(files), sleep(PATIENCE_MS)])])
}

/** Resolves once the page that is there now can be shown whole. */
export async function pageIsWhole(): Promise<void> {
  async function isWhole(): Promise<void> {
    await pageIsThere()
    const page: HTMLElement | null | undefined = document.querySelector("main")?.parentElement
    if (page) await picturesLoaded(page)
  }
  await Promise.race([isWhole(), sleep(PATIENCE_MS)])
}
