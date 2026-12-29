import { expect, test } from "@playwright/test"

import { leavesPage } from "$lib/page_groups"

test("the home page stays behind the windows with an address of their own", () => {
  expect(leavesPage("/(home)", "/(home)/account")).toBe(false)
  expect(leavesPage("/(home)", "/(home)/profile")).toBe(false)
  expect(leavesPage("/(home)", "/(home)/login")).toBe(false)
  expect(leavesPage("/(home)/login", "/(home)")).toBe(false)
})

test("any other page replaces the one before", () => {
  expect(leavesPage("/(home)/login", "/createGame")).toBe(true)
  expect(leavesPage("/gameplay", "/(home)")).toBe(true)
  expect(leavesPage("/waitingRoom", "/intro")).toBe(true)
  expect(leavesPage("/gameplay", null)).toBe(true)
})

test("the same page with another address stays", () => {
  expect(leavesPage("/gameplay", "/gameplay")).toBe(false)
})
