import type { Navigation } from "@sveltejs/kit"
import { backInOut } from "svelte/easing"
import { get } from "svelte/store"

import { navigating } from "$app/stores"
import { leavesPage } from "$lib/page_groups"

/** How long a window takes to open, and to close. */
const OVERLAY_MS: number = 200
/** Its size when it starts to open. */
const START: number = 0.9
/** Enough steps to draw the curve of `backInOut`, which the browser doesn't have. */
const STEPS: number = 20

/** The page itself changes, with its windows: only a window that comes or goes alone moves. */
function isLeaving(): boolean {
  const navigation: Navigation | null = get(navigating)
  return navigation !== null && leavesPage(navigation.from?.route.id, navigation.to?.route.id)
}

/** Whether a window that opens or closes now moves. */
function moves(): boolean {
  return !isLeaving() && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches
}

/**
 * Moves the window, which is the last element of the overlay, and what darkens the page behind it,
 * which only fades. `shownAt` says how open they are, from 0 to 1, along the movement.
 *
 * The time only starts once the first frame is on the screen. Safari draws the page behind again in
 * that frame, and an iPhone can take longer to do it than the whole movement: with the time already
 * running, it would only show the end.
 */
function move(
  overlay: HTMLElement,
  shownAt: (time: number, curve: (time: number) => number) => number,
  fill: FillMode,
): Animation[] {
  const animations: Animation[] = [...overlay.children].map((element) => {
    const isWindow: boolean = element === overlay.lastElementChild
    const frames: Keyframe[] = Array.from({ length: STEPS + 1 }, (_: unknown, step: number) => {
      const shown: number = shownAt(step / STEPS, isWindow ? backInOut : (time) => time)
      return isWindow
        ? { opacity: shown, transform: `scale(${START + (1 - START) * shown})` }
        : { opacity: shown }
    })
    return element.animate(frames, { duration: OVERLAY_MS, fill })
  })
  for (const animation of animations) animation.pause()
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      for (const animation of animations) animation.play()
    }),
  )
  return animations
}

/** A window grows a little as it appears, like the menu of the home page. */
export function playOpening(overlay: HTMLElement): void {
  if (moves()) move(overlay, (time, curve) => curve(time), "backwards")
}

/**
 * Plays the closing of a window that is about to be removed: its opening, the other way around.
 * `onClosed` is called once nothing of it is left.
 *
 * It plays on a copy, which takes the window's place and does nothing else. Svelte would keep the
 * window itself, and any page around it, until the end of the movement. When something else changes
 * meanwhile, Svelte 4 can lose track of them, and they stay on the screen for good.
 */
export function playClosing(overlay: HTMLElement, onClosed?: () => void): void {
  // It can already be gone, with what was around it
  if (!moves() || !overlay.isConnected) {
    onClosed?.()
    return
  }

  const copy: HTMLElement = overlay.cloneNode(true) as HTMLElement
  copy.inert = true
  copy.setAttribute("aria-hidden", "true")

  // What a copy doesn't have: how far things were scrolled, and what icons draw in their own root
  const originals: Element[] = [overlay, ...overlay.querySelectorAll("*")]
  const copies: Element[] = [copy, ...copy.querySelectorAll("*")]
  const scrolls: [Element, number, number][] = originals.flatMap((original, index) =>
    original.scrollTop !== 0 || original.scrollLeft !== 0
      ? [[copies[index], original.scrollLeft, original.scrollTop]]
      : [],
  )
  // Closed before it was fully open: it goes on from there
  const progress: number = Number(getComputedStyle(overlay.lastElementChild ?? overlay).opacity)

  overlay.before(copy)
  for (const [element, left, top] of scrolls) element.scrollTo({ left, top, behavior: "instant" })
  originals.forEach(({ shadowRoot }, index) => {
    const root: ShadowRoot | null = copies[index].shadowRoot
    if (shadowRoot !== null && root !== null) root.innerHTML = shadowRoot.innerHTML
  })
  // The cards and the players it holds have already made their entrance
  for (const animation of copy.getAnimations({ subtree: true })) {
    if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish()
  }

  const animations: Animation[] = move(copy, (time, curve) => progress * curve(1 - time), "both")
  animations[animations.length - 1].onfinish = () => {
    copy.remove()
    onClosed?.()
  }
}
