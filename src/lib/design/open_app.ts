/** Opens the app behind the loading screen (see src/lib/opening.ts and screens/Loading.svelte). */
import { type Writable, writable } from "svelte/store"

import { loadAll, loadFonts, pageIsWhole, PATIENCE_MS, sleep } from "$lib/design/load_all"
import Loading from "$lib/design/screens/Loading.svelte"
import { finishOpening, uncoverPage } from "$lib/opening"
import { isGameAddress } from "$lib/routing"

/** Left in the browser once everything has been downloaded: from then on, most of it is there. */
const LOADED_KEY: string = "loaded"

/** Once it has started, all its pieces have the time to come in: it would only flash otherwise. */
const SHOWN_MS: number = 1100
/** For the bar to be seen full, once everything is there. */
const FULL_MS: number = 250

/** For how long app.html has been showing the loading screen, in ms. Negative as long as it waits. */
function startedFor(): number {
  const [turning]: Animation[] =
    document.querySelector("#first-scene .beams")?.getAnimations() ?? []
  return Number(turning?.currentTime ?? 0) - (turning?.effect?.getTiming().delay ?? 0)
}

function rememberLoaded(): void {
  try {
    localStorage.setItem(LOADED_KEY, "yes")
  } catch {
    // The next visit then shows the loading screen at once: nothing is lost
  }
}

export async function openApp(): Promise<void> {
  // Who goes back to a game doesn't wait any longer than they have to
  const isHurried: boolean = isGameAddress(window.location.pathname)
  const progress: Writable<number> = writable(0)
  const screen: Loading = new Loading({ target: document.body, props: { progress } })
  let isReady: boolean = false

  // Its own files come first: on a slow connection, it would share it with all that it is there for
  const canShow: Promise<unknown> = Promise.race([
    Promise.all([screen.pictures, loadFonts()]),
    sleep(PATIENCE_MS),
  ])
  const ready: Promise<void> = canShow
    .then(() => loadAll((fraction) => progress.set(fraction)))
    .then(pageIsWhole)
    .then(() => {
      isReady = true
      // Also when the rest goes on behind the page
      progress.set(1)
      rememberLoaded()
    })

  await Promise.race([ready, canShow.then(() => sleep(-startedFor()))])
  // It may have started before its own files were there
  const isShown: boolean = !isReady || startedFor() > 0
  if (isShown) {
    void screen.show(Math.max(0, startedFor()))
    await ready
    if (!isHurried) await sleep(Math.max(FULL_MS, SHOWN_MS - startedFor()))
    // The page may have changed meanwhile
    await pageIsWhole()
  }
  uncoverPage()
  if (isShown) await screen.leave()
  screen.$destroy()
  finishOpening()
}
