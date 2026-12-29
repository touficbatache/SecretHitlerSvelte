/**
 * Keeps a window in the middle of what the keyboard of a phone leaves of the screen. The browser doesn't:
 * for the page, the screen is as high as before, and the keyboard is over it.
 */

const MOVE_MS: number = 300
/** Fast, then soft, like the keyboard of an iPhone. */
const EASING: string = "cubic-bezier(0.2, 0.8, 0.2, 1)"
/** Browsers' own bars also change the height, but by less than any keyboard. */
const KEYBOARD_MIN_PX: number = 120

const middleOf: (element: Element) => number = (element) => {
  const { top, bottom }: DOMRect = element.getBoundingClientRect()
  return (top + bottom) / 2
}

/** `box` is the window, and `place` what holds it in its middle: it covers the screen, and scrolls. */
export function stayAboveKeyboard(place: HTMLElement, box: HTMLElement): (() => void) | undefined {
  const seen: VisualViewport | null = window.visualViewport
  if (seen === null) return undefined
  let move: Animation | undefined
  let shown: string = ""

  function follow() {
    if (seen === null) return
    const isOpen: boolean = place.offsetHeight - seen.height > KEYBOARD_MIN_PX && seen.scale < 1.01
    // Safari can also have moved the page up, to show the field
    const above: number = Math.round(seen.offsetTop)
    const under: number = Math.max(0, Math.round(place.offsetHeight - above - seen.height))
    const next: string = isOpen ? `${above} ${under}` : ""
    if (next === shown) return
    shown = next

    // From where it is now, even if it was still moving. Not its top: it grows while it opens
    const from: number = middleOf(box)
    move?.cancel()
    place.classList.toggle("over-keyboard", isOpen)
    place.style.setProperty("--above", `${above}px`)
    place.style.setProperty("--under", `${under}px`)
    const field: Element | null = document.activeElement
    if (isOpen && field !== box && box.contains(field)) field?.scrollIntoView({ block: "nearest" })
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    // "translate" and not "transform", which is the movement of a window that opens
    move = box.animate([{ translate: `0 ${from - middleOf(box)}px` }, { translate: "0 0" }], {
      duration: MOVE_MS,
      easing: EASING,
    })
  }

  follow()
  seen.addEventListener("resize", follow)
  seen.addEventListener("scroll", follow)
  return () => {
    seen.removeEventListener("resize", follow)
    seen.removeEventListener("scroll", follow)
  }
}
