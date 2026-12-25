import { tick } from "svelte"
import type { Action, ActionReturn } from "svelte/action"

const PER_ROW: number = 5
const SMALLEST_PX: number = 8.8
const TWO_LINES_PX: number = 9.5
/** Between two names side by side. */
const GAP_PX: number = 5

function widthOf(name: HTMLElement): number {
  const range: Range = document.createRange()
  range.selectNodeContents(name)
  return range.getBoundingClientRect().width
}

/** Beside the text: your own name is on a label, which takes some of the room. */
function paddingOf(name: HTMLElement): number {
  const { paddingLeft, paddingRight }: CSSStyleDeclaration = getComputedStyle(name)
  return parseFloat(paddingLeft) + parseFloat(paddingRight)
}

/** Makes a name smaller until it fits. False if it still doesn't at the smallest size. */
function shrink(name: HTMLElement, room: number): boolean {
  let size: number = parseFloat(getComputedStyle(name).fontSize)
  while (size > SMALLEST_PX && widthOf(name) > room) {
    size = Math.max(size - 0.2, SMALLEST_PX)
    name.style.fontSize = `${size}px`
  }
  return widthOf(name) <= room
}

/** Two lines of about the same length. */
function putOnTwoLines(name: HTMLElement, room: number) {
  name.style.fontSize = `${TWO_LINES_PX}px`
  const wholeWidth: number = widthOf(name)
  name.classList.add("two")
  const lineHeight: number = parseFloat(getComputedStyle(name).lineHeight)
  for (let part: number = 0.5; part < 0.8; part += 0.03) {
    name.style.maxWidth = `${Math.min(wholeWidth * part + 1, room) + paddingOf(name)}px`
    if (Math.round(name.offsetHeight / lineHeight) < 3) return
  }
}

function fitAll(list: HTMLElement) {
  const names: HTMLElement[] = [...list.querySelectorAll<HTMLElement>(".choice > .name")]
  if (names.length === 0) return
  for (const name of names) {
    name.style.fontSize = ""
    name.style.maxWidth = ""
    name.classList.remove("two")
  }
  const place: number = names[0].parentElement?.clientWidth ?? 0
  const own: number = place - GAP_PX
  const widths: number[] = names.map((name) => widthOf(name) + paddingOf(name))
  names.forEach((name, index) => {
    const isBeside: (other: number) => boolean = (other) =>
      widths[other] !== undefined && Math.floor(other / PER_ROW) === Math.floor(index / PER_ROW)
    // A shorter neighbour gives the room it doesn't use
    const rooms: number[] = [index - 1, index + 1]
      .filter(isBeside)
      .map((other) => 2 * place - 2 * GAP_PX - Math.min(widths[other], own))
    const room: number = Math.min(place + 8, ...rooms)
    const padding: number = paddingOf(name)
    if (widths[index] > room && !shrink(name, room - padding)) putOnTwoLines(name, own - padding)
  })
}

/** Runs again when the place gets wider or narrower, and when the font is there. */
function keepFitting(place: HTMLElement, fit: () => void): ActionReturn<unknown> {
  let width: number | undefined
  const observer: ResizeObserver = new ResizeObserver(() => {
    if (place.clientWidth === width) return
    width = place.clientWidth
    fit()
  })
  observer.observe(place)
  // The names have another width once their font is there
  document.fonts.addEventListener("loadingdone", fit)

  return {
    // The new names are in the page after the tick
    update: () => void tick().then(fit),
    destroy() {
      observer.disconnect()
      document.fonts.removeEventListener("loadingdone", fit)
    },
  }
}

function fitOne(name: HTMLElement) {
  name.style.fontSize = ""
  name.style.maxWidth = ""
  name.classList.remove("two")
  name.style.whiteSpace = "nowrap"
  const room: number = name.clientWidth - paddingOf(name)
  const isFitting: boolean = shrink(name, room)
  if (isFitting) return
  name.style.whiteSpace = ""
  putOnTwoLines(name, room)
}

/** Makes one name fit in its maximum width: smaller first, then on two lines of about the same length. */
export const fitName: Action<HTMLElement, string> = (name: HTMLElement) =>
  keepFitting(name.parentElement ?? name, () => fitOne(name))

/**
 * Makes the names of the players to pick fit side by side: a long one first takes the room its
 * neighbours leave, then gets smaller, then goes on two lines. The parameter only says when to do it
 * again: pass the players.
 */
export const fitNames: Action<HTMLElement, unknown> = (list: HTMLElement) =>
  keepFitting(list, () => fitAll(list))
