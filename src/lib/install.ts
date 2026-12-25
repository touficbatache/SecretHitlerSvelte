/**
 * Installing the app on the player's device. Where the browser can do it (Chrome, on phones and
 * computers), it says so with an event that app.html keeps, and the home page's menu has a button
 * for it. Safari has nothing of the kind: iPhones and iPads get a hint instead.
 *
 * There is no service worker, on purpose: the game needs a connection anyway, and a cache could
 * keep an old version of the app alive after a deploy.
 */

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

/** Opens the browser's own window to install the app. It has to be called from a click. */
export async function install(): Promise<void> {
  const prompt: InstallPromptEvent | undefined = window.installPrompt
  // It only works once. If the player says no, the browser sends another when it sees fit.
  window.installPrompt = undefined
  try {
    await prompt?.prompt()
  } catch (error) {
    console.error("Couldn't install the app:", error)
  }
}
