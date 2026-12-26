import { expect, test } from "@playwright/test"

import { appLink, isGameCode, joinLink, joinPath, loginPath, pathAfterLogin } from "./join_link"

test("a game code is 6 digits, and 0 is one of them", () => {
  for (const code of ["123456", "012345", "000000"]) {
    expect(isGameCode(code), code).toBe(true)
  }
  for (const code of ["", "12345", "1234567", "12345a", " 123456", "123456\n", "١٢٣٤٥٦"]) {
    expect(isGameCode(code), JSON.stringify(code)).toBe(false)
  }
})

test("a join link is on the app's own site, and keeps the zeros", () => {
  expect(joinLink("https://example.web.app", "012345")).toBe("https://example.web.app/join/012345")
  expect(joinLink("http://127.0.0.1:5180", "700050")).toBe("http://127.0.0.1:5180/join/700050")
})

test("the live app shares its own domain, whichever address the player opened", () => {
  for (const origin of [
    "https://secret-hitler-test-app.web.app",
    "https://secrethitler.batache.com",
  ]) {
    expect(joinLink(origin, "012345")).toBe("https://secrethitler.batache.com/join/012345")
    expect(appLink(origin, "/")).toBe("https://secrethitler.batache.com/")
  }
})

test("the login page goes on to the join link or the button it was opened for", () => {
  for (const next of [joinPath("123456"), joinPath("012345"), "/createGame", "/joinGame"]) {
    const login: URL = new URL(loginPath(next), "https://example.web.app")
    expect(login.pathname).toBe("/login")
    expect(pathAfterLogin(login.searchParams.get("next"))).toBe(next)
  }
})

test("the login page goes home for anything else", () => {
  const refused: (string | null)[] = [
    null,
    "",
    "/",
    "/history",
    "/createGame/",
    "/createGame?x=//evil.com",
    "/createGame#x",
    "/createGame\n",
    "/creategame",
    "createGame",
    "/joinGame/x",
    "/joinGame\\@evil.com",
    "//evil.com/createGame",
    "https://evil.com/joinGame",
    "/join",
    "/join/",
    "/join/12",
    "/join/1234567",
    "/join/123456/x",
    "/join/123456?next=//evil.com",
    "/join/123456#x",
    "/join/123456\n",
    "/x/join/123456",
    "//evil.com",
    "//evil.com/join/123456",
    "https://evil.com/join/123456",
    "/\\evil.com",
    "javascript:alert(1)",
    "join/123456",
  ]
  for (const next of refused) {
    expect(pathAfterLogin(next), JSON.stringify(next)).toBe("/")
  }
})
