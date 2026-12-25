import { expect, test } from "@playwright/test"

import { type Device, needsInstallHint } from "$lib/install"

const SAFARI: string =
  "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"

const IPHONE: Device = {
  userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) ${SAFARI}`,
  maxTouchPoints: 5,
  isInstalled: false,
}
const MAC: Device = {
  userAgent: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${SAFARI}`,
  maxTouchPoints: 0,
  isInstalled: false,
}

test("iPhones and iPads get the hint", () => {
  expect(needsInstallHint(IPHONE, false)).toBe(true)
  // An iPad says it is a Mac: only its touch screen gives it away
  expect(needsInstallHint({ ...MAC, maxTouchPoints: 5 }, false)).toBe(true)
})

test("nobody else gets it", () => {
  expect(needsInstallHint(MAC, false)).toBe(false)
  const android: string =
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36"
  expect(needsInstallHint({ ...IPHONE, userAgent: android }, false)).toBe(false)
})

test("no hint once installed or dismissed", () => {
  expect(needsInstallHint({ ...IPHONE, isInstalled: true }, false)).toBe(false)
  expect(needsInstallHint(IPHONE, true)).toBe(false)
})

test("no hint in the browser of another app, which can't follow it", () => {
  const inApp: string =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"
  expect(needsInstallHint({ ...IPHONE, userAgent: inApp }, false)).toBe(false)
})
