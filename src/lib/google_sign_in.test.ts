import { expect, test } from "@playwright/test"

import { googleWay } from "$lib/google_sign_in"
import type { Device } from "$lib/install"

const IPHONE: Device = {
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  maxTouchPoints: 5,
  isInstalled: false,
}
const ANDROID: Device = {
  userAgent:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36",
  maxTouchPoints: 5,
  isInstalled: false,
}

test("Google opens in a window in every browser, and in the app installed elsewhere", () => {
  for (const isOwnDomain of [true, false]) {
    expect(googleWay(IPHONE, isOwnDomain)).toBe("window")
    expect(googleWay(ANDROID, isOwnDomain)).toBe("window")
    expect(googleWay({ ...ANDROID, isInstalled: true }, isOwnDomain)).toBe("window")
  }
})

test("the app installed on an iPhone uses a page, if it can come back from it", () => {
  // Without Safari's name, as in the installed app
  const installed: Device = {
    ...IPHONE,
    userAgent: IPHONE.userAgent.replace(" Version/18.5", "").replace(" Safari/604.1", ""),
    isInstalled: true,
  }
  expect(googleWay(installed, true)).toBe("page")
  expect(googleWay(installed, false)).toBe("window")
})

test("a blocked window is replaced by a page, if the app can come back from it", () => {
  for (const device of [IPHONE, ANDROID]) {
    expect(googleWay(device, true, true)).toBe("page")
    expect(googleWay(device, false, true)).toBe("none")
  }
})
