import { getContext, setContext } from "svelte"

import { usesNewLook } from "$lib/new_look"

const ACCOUNT_LOOK: string = "isNewAccountLook"

/**
 * The screens about the player's account are all made of the same few components. AccountScreen
 * says here which look is shown, and the buttons and fields inside it follow, so that none of those
 * screens has to know that there are two.
 */
export function startAccountLook(): boolean {
  const isNew: boolean = usesNewLook()
  setContext(ACCOUNT_LOOK, isNew)
  return isNew
}

/** Whether this component is inside an AccountScreen in the new look. */
export function isInNewAccountScreen(): boolean {
  return getContext<boolean | undefined>(ACCOUNT_LOOK) === true
}

const ACCOUNT_WINDOW: string = "closeAccountWindow"

/** The AccountScreens inside this component are the steps of one window, which `close` closes. */
export function startAccountWindow(close: () => void): void {
  setContext(ACCOUNT_WINDOW, close)
}

/** What closes the window that this AccountScreen is a step of, or undefined for a whole page. */
export function closeAccountWindow(): (() => void) | undefined {
  return getContext<(() => void) | undefined>(ACCOUNT_WINDOW)
}
