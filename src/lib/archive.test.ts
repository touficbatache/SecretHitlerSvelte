import { expect, test } from "@playwright/test"

import { archiveKey, codeOfKey, historyPath, keyFromHistoryPath } from "$lib/archive"

test.describe("the page of an archived game", () => {
  test("is found again from its address", () => {
    for (const key of [
      "1766923200123-123456",
      "1766923200123-000007",
      "1700000100002-999999",
      // A damaged game without its creation time
      "0-990013",
      "0-000042",
    ]) {
      const path: string = historyPath(key)
      expect(path).toMatch(/^\/history\/[0-9a-z]+$/)
      expect(keyFromHistoryPath(path.split("/")[2])).toBe(key)
    }
  })

  test("doesn't show the game's code in its address", () => {
    expect(historyPath("1766923200123-123456")).not.toContain("123456")
  })

  test("refuses an address that isn't one", () => {
    for (const id of ["", "ABC", "a/b", "é", "a".repeat(17), "z".repeat(16)]) {
      expect(keyFromHistoryPath(id)).toBeUndefined()
    }
    expect(historyPath("nothing")).toBe("/history")
  })
})

test.describe("the key of a game", () => {
  test("has its creation time and its code", () => {
    expect(archiveKey({ code: "012345", createdAt: 5000 })).toBe("5000-012345")
    expect(archiveKey({ code: "012345", createdAt: undefined as unknown as number })).toBe(
      "0-012345",
    )
    expect(codeOfKey("5000-012345")).toBe("012345")
    expect(codeOfKey("012345")).toBeUndefined()
  })
})
