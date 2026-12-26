import type { Navigation } from "@sveltejs/kit"
import { backInOut } from "svelte/easing"
import { get } from "svelte/store"
import { fade, scale, type TransitionConfig } from "svelte/transition"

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

/** How long a window that opens or closes now takes: 0 when nothing moves. */
export function overlayMs(): number {
  return isLeaving() || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : OVERLAY_MS
}

/** A window grows a little as it appears, like the menu of the home page. */
export function pop(node: Element): TransitionConfig {
  const duration: number = overlayMs()
  return duration === 0 ? { duration } : scale(node, { duration, easing: backInOut, start: START })
}

/** What is behind it only goes dark. */
export function dim(node: Element): TransitionConfig {
  const duration: number = overlayMs()
  return duration === 0 ? { duration } : fade(node, { duration })
}

/**
 * Plays the closing of a window that is about to be removed: `pop` and `dim`, the other way around.
 *
 * It plays on a copy, which takes the window's place and does nothing else. Svelte would keep the
 * window itself, and any page around it, until the end of the movement. When something else changes
 * meanwhile, Svelte 4 can lose track of them, and they stay on the screen for good.
 */
export function playClosing(overlay: HTMLElement): void {
  const duration: number = overlayMs()
  // Already gone with what was around it
  if (duration === 0 || !overlay.isConnected) return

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

  for (const element of copy.children) {
    const isWindow: boolean = element === copy.lastElementChild
    const frames: Keyframe[] = Array.from({ length: STEPS + 1 }, (_: unknown, step: number) => {
      const left: number = 1 - step / STEPS
      const shown: number = progress * (isWindow ? backInOut(left) : left)
      return isWindow
        ? { opacity: shown, transform: `scale(${START + (1 - START) * shown})` }
        : { opacity: shown }
    })
    element.animate(frames, { duration, fill: "forwards" })
  }
  setTimeout(() => copy.remove(), duration)
}
