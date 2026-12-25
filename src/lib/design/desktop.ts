import { readable, type Readable } from "svelte/store"

/**
 * The new look has two layouts: one for phones, and one for computers. A tablet held upright gets
 * the phone's, and so does a phone held sideways: it is wide, but too low for the computer's.
 */
const DESKTOP: string = "(min-width: 900px) and (min-height: 560px) and (orientation: landscape)"

/** Long enough for the tap or the click that ends the typing to reach its button. */
const AFTER_TYPING_MS: number = 300

/**
 * Whether this window has the layout for computers. It follows the window when its size changes, but
 * not while the player types: the field would be replaced by the other layout's, and lose the focus.
 */
export const isDesktop: Readable<boolean> = readable(
  typeof window !== "undefined" && window.matchMedia(DESKTOP).matches,
  (set) => {
    const query: MediaQueryList = window.matchMedia(DESKTOP)
    const follow: () => void = () => {
      if (!(document.activeElement instanceof HTMLInputElement)) set(query.matches)
    }
    const followLater: () => void = () => void setTimeout(follow, AFTER_TYPING_MS)
    set(query.matches)
    query.addEventListener("change", follow)
    document.addEventListener("focusout", followLater)
    return () => {
      query.removeEventListener("change", follow)
      document.removeEventListener("focusout", followLater)
    }
  },
)
