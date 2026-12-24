/**
 * A button that does something only while it is held down, such as showing the game code in
 * streamer mode.
 *
 * The release is watched on the whole window, not on the button: a mouse released after sliding
 * off the button, a cancelled touch or a switch to another window all end the hold. Watching
 * the button alone left the code on screen in those cases.
 */
export interface Hold {
  /** Call it when the press starts (mousedown, touchstart), with that event. */
  press: (event?: Event) => void
  /** Ends the hold. Also call it when the component is destroyed. */
  release: () => void
}

/** The window, or a stand-in for it in tests. */
export interface HoldTarget {
  addEventListener: (type: string, listener: (event: Event) => void, capture: boolean) => void
  removeEventListener: (type: string, listener: (event: Event) => void, capture: boolean) => void
}

/** Whatever ends a press. "blur" is the window losing focus; "contextmenu" a right click. */
const RELEASE_EVENTS: string[] = ["mouseup", "touchend", "touchcancel", "blur", "contextmenu"]

export function createHold(
  onChange: (held: boolean) => void,
  target: () => HoldTarget = () => window,
): Hold {
  let watched: HoldTarget | undefined
  let startedByTouch: boolean = false

  function onRelease(event: Event) {
    // A button taking the focus makes another element lose it: only the window's own blur counts
    if (event.type === "blur" && event.target !== watched) return
    // A long touch opens the context menu on some phones while the finger is still down
    if (event.type === "contextmenu" && startedByTouch) return
    release()
  }

  function release() {
    if (watched === undefined) return
    for (const type of RELEASE_EVENTS) {
      watched.removeEventListener(type, onRelease, true)
    }
    watched = undefined
    onChange(false)
  }

  return {
    press(event?: Event) {
      if (watched !== undefined) return
      startedByTouch = event?.type === "touchstart"
      watched = target()
      for (const type of RELEASE_EVENTS) {
        // While the event goes down to its element, so nothing on the page can swallow it first
        watched.addEventListener(type, onRelease, true)
      }
      onChange(true)
    },
    release,
  }
}
