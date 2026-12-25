import { tick } from "svelte"
import type { Action } from "svelte/action"

/** Most names of 10 letters fit on one line, with 5 players side by side on a phone. */
const SMALLEST_PX: number = 9

/**
 * Makes a text smaller until it fits on one line in its maximum width. A text that is still too
 * wide at the smallest size takes a second line. The element needs `width: max-content` and a
 * `max-width`. The parameter only says when to do it again: pass whatever changes the width of
 * the text.
 */
export const fitWidth: Action<HTMLElement, string | undefined> = (node: HTMLElement) => {
  function fit() {
    node.style.fontSize = ""
    node.style.lineHeight = ""
    node.style.paddingTop = ""
    node.style.whiteSpace = "nowrap"
    const maxWidth: number = node.offsetWidth
    // Without its maximum, the element is as wide as its text and its padding
    node.style.maxWidth = "none"
    const isTooWide: () => boolean = () => node.offsetWidth > maxWidth

    let size: number = parseFloat(getComputedStyle(node).fontSize)
    while (size > SMALLEST_PX && isTooWide()) {
      size = Math.max(size - 0.5, SMALLEST_PX)
      node.style.fontSize = `${size}px`
    }
    if (isTooWide()) {
      node.style.lineHeight = "1.2"
      // Lines this close would start under the ring around a highlighted player's picture
      node.style.paddingTop = "4px"
      node.style.whiteSpace = "normal"
    }
    node.style.maxWidth = ""
  }

  // Only the width matters: a second line changes the height, which must not start this again
  let width: number | undefined
  const observer: ResizeObserver = new ResizeObserver(() => {
    if (node.parentElement?.clientWidth === width) return
    width = node.parentElement?.clientWidth
    fit()
  })
  if (node.parentElement !== null) observer.observe(node.parentElement)
  // The text has another width once its font is there
  document.fonts.addEventListener("loadingdone", fit)

  return {
    // The new text is in the page after the tick
    update: () => void tick().then(fit),
    destroy() {
      observer.disconnect()
      document.fonts.removeEventListener("loadingdone", fit)
    },
  }
}
