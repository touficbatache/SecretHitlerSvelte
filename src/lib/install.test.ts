import { expect, test } from "@playwright/test"

import { type Device, isInsideAnotherApp, needsInstallHint } from "$lib/install"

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

// Real user agents, which is all that tells these browsers apart
const IOS: string = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15"
const ANDROID: string = "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv)"

const browserNamed: (userAgent: string) => Device = (userAgent) => ({ ...IPHONE, userAgent })

test("a real browser and the installed app can open Google", () => {
  const browsers: Record<string, Device> = {
    "Safari on an iPhone": IPHONE,
    "Safari on an iPad": { ...MAC, maxTouchPoints: 5 },
    "Safari on a Mac": MAC,
    "Chrome on an iPhone": browserNamed(
      `${IOS} (KHTML, like Gecko) CriOS/139.0.7258.76 Mobile/15E148 Safari/604.1`,
    ),
    "Firefox on an iPhone": browserNamed(
      `${IOS} (KHTML, like Gecko) FxiOS/141.0 Mobile/15E148 Safari/605.1.15`,
    ),
    "Chrome on Android": browserNamed(
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36",
    ),
    "Chrome on Windows": browserNamed(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36",
    ),
    "the app installed on an iPhone": {
      ...browserNamed(`${IOS} (KHTML, like Gecko) Mobile/15E148`),
      isInstalled: true,
    },
  }
  for (const [name, device] of Object.entries(browsers)) {
    expect(isInsideAnotherApp(device), name).toBe(false)
  }
})

test("the browsers inside chat apps can't", () => {
  const chromium: string =
    "AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/139.0.7258.94 Mobile Safari/537.36"
  const browsers: Record<string, string> = {
    "Messenger on an iPhone": `${IOS} (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerLiteForiOS;FBAV/517.0.0.45.107;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.5]`,
    "Instagram on an iPhone": `${IOS} (KHTML, like Gecko) Mobile/15E148 Instagram 390.0.0.28.85 (iPhone15,2; iOS 18_5; en_US; en; scale=3.00; 1179x2556; 766920845)`,
    "Instagram on an iPhone, naming Safari": `${IOS} (KHTML, like Gecko) Mobile/15E148 Instagram 390.0.0.28.85 (iPhone15,2; iOS 18_5; en_US) Safari/604.1`,
    "Messenger on Android": `${ANDROID} ${chromium} [FB_IAB/Orca-Android;FBAV/517.0.0.45.107;]`,
    "Instagram on Android": `${ANDROID} ${chromium} Instagram 390.0.0.43.81 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 8; shiba; shiba; en_US)`,
    "another app on Android": `${ANDROID} ${chromium}`,
  }
  for (const [name, userAgent] of Object.entries(browsers)) {
    expect(isInsideAnotherApp(browserNamed(userAgent)), name).toBe(true)
  }
})
