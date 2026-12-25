import { type Device, isAppleMobile } from "$lib/install"

/**
 * How to open Google's sign-in: in a window over the app, or as a page that takes the app's place
 * and comes back to it. "none" when the window was blocked and the page couldn't come back.
 */
export type GoogleWay = "window" | "page" | "none"

/**
 * The window comes first: the app stays where it is. In the app installed on an iPhone, a window
 * may never report back, so the page is better there.
 *
 * @param device see install.ts
 * @param isOwnDomain whether Google's sign-in pages are on the app's own address (see
 * live_site.ts). Some browsers can't come back from another one.
 * @param isWindowBlocked whether the browser has just blocked the window
 */
export function googleWay(
  device: Device,
  isOwnDomain: boolean,
  isWindowBlocked: boolean = false,
): GoogleWay {
  if (isOwnDomain && (isWindowBlocked || (device.isInstalled && isAppleMobile(device)))) {
    return "page"
  }
  return isWindowBlocked ? "none" : "window"
}
