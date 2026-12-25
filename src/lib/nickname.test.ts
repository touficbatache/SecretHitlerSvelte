import { expect, test } from "@playwright/test"

import { cleanNickname } from "./nickname"

test("a nickname is written in lowercase", () => {
  expect(cleanNickname("Alice")).toBe("alice")
})

test("anything other than a to z is dropped", () => {
  expect(cleanNickname("al 1-ce_ 😎")).toBe("alce")
  expect(cleanNickname("Zoé")).toBe("zo")
  expect(cleanNickname("123")).toBe("")
  expect(cleanNickname("")).toBe("")
})

test("a nickname stops at 10 letters, not counting what was dropped", () => {
  expect(cleanNickname("abcdefghijkl")).toBe("abcdefghij")
  expect(cleanNickname("a-b-c-d-e-f-g-h-i-j-k-l")).toBe("abcdefghij")
})
