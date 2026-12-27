import { expect, test } from "@playwright/test"

import { closeExecutedNotice, isExecutedNoticeClosed } from "$lib/executed_notice"

test.afterEach(() => {
  Reflect.deleteProperty(globalThis, "localStorage")
})

function useStorage(storage: Partial<Storage>) {
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
}

test("the screen stays closed for that game only", () => {
  const kept: Map<string, string> = new Map()
  useStorage({
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
  })
  expect(isExecutedNoticeClosed("first")).toBe(false)
  closeExecutedNotice("first")
  expect(isExecutedNoticeClosed("first")).toBe(true)
  expect(isExecutedNoticeClosed("second")).toBe(false)
})

test("a blocked storage doesn't break the game", () => {
  const refuse: () => never = () => {
    throw new Error("blocked")
  }
  useStorage({ getItem: refuse, setItem: refuse })
  closeExecutedNotice("first")
  expect(isExecutedNoticeClosed("first")).toBe(false)
})
