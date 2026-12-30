/**
 * The change from one page to another in the new look: the page fades out as soon as the player asks for
 * another one, whatever the connection. For a moment the screen is black, then the next page fades
 * in, whole. src/routes/+layout.svelte calls it for every page, so a new one needs nothing.
 */
import type { BeforeNavigate, Navigation } from "@sveltejs/kit"
import { tick } from "svelte"
import { get, type Writable, writable } from "svelte/store"

import { navigating } from "$app/stores"
import { isDesktop } from "$lib/design/desktop"
import { picturesLoaded } from "$lib/design/pictures"
import { usesNewLook } from "$lib/new_look"
import { isCovered, pageIsThere } from "$lib/opening"
import { leavesPage } from "$lib/page_groups"

const FADE_OUT_MS: number = 200
const FADE_IN_MS: number = 350
/** A fade starts without its first frame after this long: nothing is drawn while the app is in the background. */
const FIRST_FRAME_MS: number = 300
/** Nobody sees it on black, but Safari draws the page then. At 0 it doesn't, until the fade has started. */
const ALMOST_GONE: number = 0.01
/** The next page can miss something for this long. Then it shows with what says that it is loading. */
const PATIENCE_MS: number = 500
/** With nothing to show yet after this long, a wheel says that something is on its way. */
const SLOW_MS: number = 800

/** On what holds the place of something that the page still waits for. */
const LOADING: string = "[data-loading]"
/** On <html>: what moves on the next page waits until it can be seen (see app.postcss). */
const CHANGING: string = "changing"

/** The main layout then shows a wheel in place of the page. */
export const isSlow: Writable<boolean> = writable(false)

const sleep: (ms: number) => Promise<void> = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms))

let isChanging: boolean = false
/** Resolves once nothing of the page before can be seen. */
let isGone: Promise<void> = Promise.resolve()

const reducesMotion: () => boolean = () => matchMedia("(prefers-reduced-motion: reduce)").matches

/** Whether everything on the screen is replaced, and not only a window that comes or goes. */
export function changesPage({ from, to }: Pick<Navigation, "from" | "to">): boolean {
  return leavesPage(from?.route.id, to?.route.id, usesNewLook() && !get(isDesktop))
}

const canFade: () => boolean = () => !isCovered() && !document.hidden && !reducesMotion()

function isAnimated(navigation: BeforeNavigate): boolean {
  return (
    !navigation.willUnload &&
    changesPage(navigation) &&
    // A swipe to go back on an iPhone: Safari has moved the pages already
    !(navigation.type === "popstate" && navigation.event.hasUAVisualTransition) &&
    canFade()
  )
}

/** Resolves once the next page can be shown. Some only send the player on to another one. */
async function nextPage(): Promise<void> {
  do {
    while (get(navigating) !== null) await sleep(10)
    const deadline: number = performance.now() + PATIENCE_MS
    await Promise.race([pageIsWhole(deadline), sleep(PATIENCE_MS)])
  } while (get(navigating) !== null)
}

async function pageIsWhole(deadline: number): Promise<void> {
  while (performance.now() < deadline) {
    await pageIsThere()
    const page: HTMLElement | null = document.querySelector("main")
    if (page !== null) await picturesLoaded(page)
    if (page?.querySelector(LOADING) == null && get(navigating) === null) return
    await sleep(10)
  }
}

/**
 * Starts a fade that is paused, once its first frame is on the screen. Safari draws the whole page in that
 * frame, which can take an iPhone as long as the fade: with the time already running, it would only show the
 * end. The first callback comes before that frame is drawn, and the second one after it.
 */
async function start(fade: Animation): Promise<void> {
  const firstFrame: Promise<void> = new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )
  await Promise.race([firstFrame, sleep(FIRST_FRAME_MS)])
  fade.play()
}

async function change(page: HTMLElement, replace?: () => void): Promise<void> {
  isChanging = true
  // A second tap would open something else
  page.style.pointerEvents = "none"
  const fadeOut: Animation = page.animate([{}, { opacity: 0 }], {
    duration: FADE_OUT_MS,
    easing: "ease-out",
    fill: "forwards",
  })
  fadeOut.pause()
  // Not fadeOut.finished, which never comes while the app is in the background
  isGone = start(fadeOut)
    .then(() => sleep(FADE_OUT_MS))
    .then(() => document.documentElement.classList.add(CHANGING))
  await isGone
  replace?.()
  await tick()
  const wheel: ReturnType<typeof setTimeout> = setTimeout(() => isSlow.set(true), SLOW_MS)
  await nextPage()

  clearTimeout(wheel)
  isSlow.set(false)
  const fadeIn: Animation = page.animate([{ opacity: ALMOST_GONE }, {}], {
    duration: FADE_IN_MS,
    easing: "ease-out",
  })
  // The screen looks black while the next page is drawn for the first time
  fadeIn.pause()
  fadeOut.cancel()
  // Before the wait: starting what moves on the page takes a frame too
  document.documentElement.classList.remove(CHANGING)
  await start(fadeIn)
  page.style.pointerEvents = ""
  isChanging = false
}

/** For `beforeNavigate`: the page goes at once. */
export function leavePage(navigation: BeforeNavigate): void {
  const page: HTMLElement | null = document.querySelector("main")
  // When it is gone already, the player only passed by the one in between
  if (page !== null && !isChanging && isAnimated(navigation)) void change(page)
}

/** For `onNavigate`, which waits for the promise: the next page only takes its place once it is gone. */
export function whenGone(): Promise<void> | void {
  if (isChanging) return isGone
}

/**
 * For a page that opens without a navigation, such as what `pushState` shows: `replace` puts it on the screen
 * once nothing of the one before can be seen.
 */
export function changePage(replace: () => void): void {
  const page: HTMLElement | null = document.querySelector("main")
  if (isChanging) void isGone.then(replace)
  else if (page !== null && canFade()) void change(page, replace)
  else replace()
}

/**
 * What comes after its page fades in, in the place of what said that it was loading. Returns what stops it.
 */
export function fadeInWhatComesLate(): () => void {
  const observer: MutationObserver = new MutationObserver((mutations) => {
    const isLoaded: boolean = mutations
      .flatMap(({ removedNodes }) => [...removedNodes])
      .some(
        (node) =>
          node instanceof Element &&
          (node.matches(LOADING) || node.querySelector(LOADING) !== null),
      )
    // With a change of page, everything fades already
    if (!isLoaded || isChanging || reducesMotion()) return
    const added: Element[] = mutations
      .flatMap(({ addedNodes }) => [...addedNodes])
      .filter((node): node is Element => node instanceof Element && node.isConnected)
    for (const element of added) {
      if (added.some((other) => other !== element && other.contains(element))) continue
      if (element.matches(LOADING) || element.querySelector(LOADING) !== null) continue
      element.animate([{ opacity: 0 }, {}], { duration: FADE_IN_MS, easing: "ease-out" })
    }
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}
