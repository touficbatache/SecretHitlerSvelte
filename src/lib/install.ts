/**
 * Installing the app on the player's device. Where the browser can do it (Chrome, on phones and
 * computers), it says so with an event that app.html keeps, and the home page has a button for it:
 * in its menu, or at the bottom right on a computer. Safari has nothing of the kind: on iPhones and
 * iPads, the button of the new look opens a window with the steps, and the old look shows a hint.
 *
 * There is no service worker, on purpose: the game needs a connection anyway, and a cache could
 * keep an old version of the app alive after a deploy.
 */

import { type Readable, readable } from "svelte/store"

/** What decides whether to show the hint. */
export interface Device {
  userAgent: string
  maxTouchPoints: number
  /** The app was opened from the Home Screen. */
  isInstalled: boolean
}

export function currentDevice(): Device {
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    isInstalled: matchMedia("(display-mode: standalone)").matches,
  }
}

/** Whether this is an iPhone or an iPad. */
export function isAppleMobile(device: Device): boolean {
  return (
    /iPhone|iPad|iPod/.test(device.userAgent) ||
    // iPads pretend to be Macs, but no Mac has a touch screen
    (/Macintosh/.test(device.userAgent) && device.maxTouchPoints > 1)
  )
}

/**
 * Whether the app is open in the browser of another app, such as a chat. Google refuses to sign
 * anyone in there. Some may be missed: they then get Google's own explanation.
 */
export function isInsideAnotherApp(device: Device): boolean {
  if (device.isInstalled) return false
  // Android's say that they are a "WebView". Apple's don't name Safari, unlike every real browser,
  // and Meta's apps add their own names on both.
  return (
    /; wv\)|\bFBA[NV]\/|\bInstagram\b/.test(device.userAgent) ||
    (isAppleMobile(device) && !/Safari\//.test(device.userAgent))
  )
}

/**
 * Whether the app never hears that a Google window was closed: nothing may wait for it then. That
 * is so in the app installed on an iPhone.
 */
export function isWindowSilent(device: Device): boolean {
  return device.isInstalled && isAppleMobile(device)
}

/** Whether to tell this player how to add the app to their Home Screen. */
export function needsInstallHint(device: Device, isDismissed: boolean): boolean {
  if (device.isInstalled || isDismissed) return false
  // The browsers inside other apps can't add to the Home Screen
  return isAppleMobile(device) && !isInsideAnotherApp(device)
}

/** Whether the browser can install the app now. */
export function canInstall(): boolean {
  return window.installPrompt !== undefined
}

/** What can change it: the first two are the browser's own, after the listeners of app.html. */
const INSTALL_EVENTS: string[] = ["beforeinstallprompt", "appinstalled", "installprompted"]

/** The same, for a page that shows its button all the time. */
export const isInstallable: Readable<boolean> = readable(false, (set) => {
  const update: () => void = () => set(canInstall())
  update()
  for (const event of INSTALL_EVENTS) window.addEventListener(event, update)
  return () => {
    for (const event of INSTALL_EVENTS) window.removeEventListener(event, update)
  }
})

/** Opens the browser's own window to install the app. It has to be called from a click. */
export async function install(): Promise<void> {
  const prompt: InstallPromptEvent | undefined = window.installPrompt
  // It only works once. If the player says no, the browser sends another when it sees fit.
  window.installPrompt = undefined
  window.dispatchEvent(new Event("installprompted"))
  try {
    await prompt?.prompt()
  } catch (error) {
    console.error("Couldn't install the app:", error)
  }
}
