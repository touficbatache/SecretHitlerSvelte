import { getContext, setContext } from "svelte"
import { type Writable, writable } from "svelte/store"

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

const ACCOUNT_WINDOW: string = "accountWindow"

export interface AccountWindow {
  close: () => void
  /** Not while the step it shows is doing something that has to be seen to its end. */
  canClose: Writable<boolean>
}

/** The AccountScreens inside this component are the steps of one window, which `close` closes. */
export function startAccountWindow(close: () => void): AccountWindow {
  const accountWindow: AccountWindow = { close, canClose: writable(true) }
  setContext(ACCOUNT_WINDOW, accountWindow)
  return accountWindow
}

/** The window that this AccountScreen is a step of, or undefined for a whole page. */
export function accountWindow(): AccountWindow | undefined {
  return getContext<AccountWindow | undefined>(ACCOUNT_WINDOW)
}
