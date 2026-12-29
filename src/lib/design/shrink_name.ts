import type { Action } from "svelte/action"

const SMALLEST_PX: number = 9.5

/** Makes the letters of a name smaller until it fits on its line. The styles end a longer one with "…". */
export const shrinkName: Action<HTMLElement, string> = (name: HTMLElement) => {
  let size: number = parseFloat(getComputedStyle(name).fontSize)
  while (size > SMALLEST_PX && name.scrollWidth > name.clientWidth) {
    size -= 0.5
    name.style.fontSize = `${size}px`
  }
}
