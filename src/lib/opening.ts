/**
 * While the app opens in the new look, its page is covered: otherwise it would come bit by bit, and what
 * moves when it appears would be over before anybody sees it. src/lib/design/open_app.ts decides when to uncover it.
 */

const COVERED: string = "opening"

/** src/app.html covers it, before anything is downloaded. */
export function isCovered(): boolean {
  return document.documentElement.classList.contains(COVERED)
}

let endOpening: () => void
const opened: Promise<void> = new Promise((resolve) => (endOpening = resolve))
if (!isCovered()) finishOpening()

let isPageThere: boolean = false
/** Whether the page is on the screen, with its game if it has one. src/routes/+layout.svelte says so. */
export function setPageThere(isThere: boolean): void {
  isPageThere = isThere
}

/** A page that has nothing to show for this long is shown as it is: the app must never stay covered. */
const EMPTY_MS: number = 10_000

/** Its frame can come before what it holds, which has its own file. */
function isFilled(page: HTMLElement): boolean {
  return page.textContent?.trim() !== "" || page.querySelector("img, svg") !== null
}

/**
 * Resolves once there is a page to see: its own code comes after it. A page can also send the player to
 * another one, and there is nothing in between. The nickname window is next to the page, not in it.
 */
export async function pageIsThere(): Promise<void> {
  let emptySince: number | undefined
  for (;;) {
    const main: HTMLElement | null = document.querySelector("main")
    const hasContent: boolean = !!main && (isFilled(main) || !!main.nextElementSibling)
    if (isPageThere && hasContent) return
    if (main !== null) emptySince ??= performance.now()
    if (emptySince !== undefined && performance.now() - emptySince > EMPTY_MS) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

/** The page can be seen again, and what moves on it starts. */
export function uncoverPage(): void {
  document.documentElement.classList.remove(COVERED)
}

/** Nothing is in front of the page any more. */
export function finishOpening(): void {
  uncoverPage()
  endOpening()
}

/** For what should only start once the player sees it. Already over when the app isn't opening. */
export function whenOpened(): Promise<void> {
  return opened
}
