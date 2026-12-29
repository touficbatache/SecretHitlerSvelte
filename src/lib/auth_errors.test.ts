import { expect, test } from "@playwright/test"

import { authErrorCode, signInErrorText } from "$lib/auth_errors"

// The name of a page depends on the look
Object.assign(globalThis, { window: { location: { pathname: "/login" } } })

const UNKNOWN: string = "Something went wrong. Try again."

const textOf: (code: string) => string = (code) =>
  signInErrorText(Object.assign(new Error(`Firebase: Error (${code}).`), { code }))

test("the phone form says what is wrong with the number or the code", () => {
  expect(textOf("auth/invalid-phone-number")).toBe("Please enter a valid phone number")
  expect(textOf("auth/invalid-verification-code")).toBe("Invalid OTP")
  expect(textOf("auth/code-expired")).toContain("Reload the page")
})

test("a wrong password and an unknown email say the same", () => {
  for (const code of ["invalid-credential", "wrong-password", "user-not-found"]) {
    expect(textOf(`auth/${code}`)).toBe(
      "Wrong email or password. If you used Google with this email, continue with Google.",
    )
  }
})

test("every other known error has its own text", () => {
  const texts: string[] = [
    "email-already-in-use",
    "invalid-email",
    "weak-password",
    "account-exists-with-different-credential",
    "credential-already-in-use",
    "popup-blocked",
    "popup-closed-by-user",
    "network-request-failed",
    "too-many-requests",
    "requires-recent-login",
  ].map((code) => textOf(`auth/${code}`))
  expect(new Set(texts).size).toBe(texts.length)
  expect(texts).not.toContain(UNKNOWN)
  expect(texts).not.toContain("")
})

test("where Google can be added has another name in the old look", () => {
  const CODE: string = "auth/account-exists-with-different-credential"
  expect(textOf(CODE)).toMatch(/add Google in Account settings\.$/)
  Object.assign(globalThis, { localStorage: { getItem: () => "old" } })
  expect(textOf(CODE)).toMatch(/add Google in My account\.$/)
  Reflect.deleteProperty(globalThis, "localStorage")
})

test("a Google window replaced by another one shows nothing", () => {
  expect(textOf("auth/cancelled-popup-request")).toBe("")
})

test("an unknown error never shows Firebase's own message", () => {
  expect(textOf("auth/internal-error")).toBe(UNKNOWN)
  expect(signInErrorText(new Error("Firebase: no code"))).toBe(UNKNOWN)
  expect(signInErrorText(undefined)).toBe(UNKNOWN)
  expect(signInErrorText(null)).toBe(UNKNOWN)
})

test("only Firebase's errors have a code", () => {
  expect(authErrorCode({ code: "auth/weak-password" })).toBe("auth/weak-password")
  expect(authErrorCode(new Error("no code"))).toBeUndefined()
  expect(authErrorCode({ code: 42 })).toBeUndefined()
  expect(authErrorCode(null)).toBeUndefined()
})
