import { readable, type Readable } from "svelte/store"

/**
 * The new look has two layouts: one for phones, and one for computers. A tablet held upright gets
 * the phone's, and so does a phone held sideways: it is wide, but too low for the computer's.
 */
const DESKTOP: string = "(min-width: 900px) and (min-height: 560px) and (orientation: landscape)"

/** Whether this window has the layout for computers. It follows the window when its size changes. */
export const isDesktop: Readable<boolean> = readable(
  typeof window !== "undefined" && window.matchMedia(DESKTOP).matches,
  (set) => {
    const query: MediaQueryList = window.matchMedia(DESKTOP)
    const follow: () => void = () => set(query.matches)
    follow()
    query.addEventListener("change", follow)
    return () => query.removeEventListener("change", follow)
  },
)
