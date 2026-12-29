import { expect, test } from "@playwright/test"

import { leavesPage } from "$lib/page_groups"

test("the home page stays behind the windows with an address of their own", () => {
  expect(leavesPage("/(home)", "/(home)/account", false)).toBe(false)
  expect(leavesPage("/(home)", "/(home)/profile", false)).toBe(false)
  for (const isOnPhone of [false, true]) {
    expect(leavesPage("/(home)", "/(home)/login", isOnPhone)).toBe(false)
    expect(leavesPage("/(home)/login", "/(home)", isOnPhone)).toBe(false)
  }
})

test("on a phone, My profile and Account settings are pages", () => {
  expect(leavesPage("/(home)", "/(home)/account", true)).toBe(true)
  expect(leavesPage("/(home)", "/(home)/profile", true)).toBe(true)
  expect(leavesPage("/(home)/profile", "/(home)", true)).toBe(true)
  expect(leavesPage("/(home)/profile", "/(home)/profile", true)).toBe(false)
})

test("any other page replaces the one before", () => {
  expect(leavesPage("/(home)/login", "/createGame", false)).toBe(true)
  expect(leavesPage("/gameplay", "/(home)", false)).toBe(true)
  expect(leavesPage("/waitingRoom", "/intro", false)).toBe(true)
  expect(leavesPage("/gameplay", null, false)).toBe(true)
})

test("the same page with another address stays", () => {
  expect(leavesPage("/gameplay", "/gameplay", false)).toBe(false)
})
