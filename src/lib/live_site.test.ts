import { expect, test } from "@playwright/test"

import { signInDomain } from "./live_site"

const CONFIGURED: string = "example.firebaseapp.com"

test("each address of the live app signs in with Google on itself", () => {
  for (const host of ["secrethitler.batache.com", "secret-hitler-test-app.web.app"]) {
    expect(signInDomain(`https://${host}`, CONFIGURED)).toBe(host)
  }
})

test("anywhere else, Google sign-in uses the configured address", () => {
  for (const origin of [
    "http://localhost:5173",
    "http://127.0.0.1:5180",
    "http://secrethitler.batache.com",
    "https://secrethitler.batache.com.example.com",
    "https://secret-hitler-test-app--preview.web.app",
  ]) {
    expect(signInDomain(origin, CONFIGURED), origin).toBe(CONFIGURED)
  }
})
