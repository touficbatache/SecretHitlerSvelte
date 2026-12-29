import { expect, test } from "@playwright/test"
import { type Writable, writable } from "svelte/store"

import { inStep } from "./in_step"

/** Lets the promises that are already settled go on. */
const settle: () => Promise<void> = () => new Promise((resolve) => setTimeout(resolve))

test("each value waits for the movement before it, and none is skipped", async () => {
  const source: Writable<number> = writable(1)
  const played: string[] = []
  let land: () => void = () => undefined
  const shown: number[] = []
  const stop: () => void = inStep(source, (before, after) => {
    // Only 3 comes with a movement
    if (after !== 3) return undefined
    played.push(`${before} to ${after}`)
    return new Promise<void>((resolve) => (land = resolve))
  }).subscribe((value) => shown.push(value))

  source.set(2)
  expect(shown).toEqual([1, 2])
  source.set(3)
  source.set(4)
  source.set(5)
  await settle()
  expect(shown).toEqual([1, 2])
  expect(played).toEqual(["2 to 3"])
  land()
  await settle()
  expect(shown).toEqual([1, 2, 3, 4, 5])
  stop()
})

test("the page draws each of the values that waited for the same movement", async () => {
  const source: Writable<number> = writable(1)
  const drawn: number[] = []
  let latest: number = 0
  let isDrawing: boolean = false
  // As a page does: it draws once for all that changed at the same time
  const stop: () => void = inStep(source, (before) =>
    before === 1 ? settle() : undefined,
  ).subscribe((value) => {
    latest = value
    if (isDrawing) return
    isDrawing = true
    queueMicrotask(() => {
      isDrawing = false
      drawn.push(latest)
    })
  })
  await settle()
  source.set(2)
  source.set(3)
  source.set(4)
  await expect.poll(() => drawn).toEqual([1, 2, 3, 4])
  stop()
})

test("a movement that fails doesn't hold the values back, and nothing comes after the end", async () => {
  const source: Writable<number> = writable(1)
  const shown: number[] = []
  const stop: () => void = inStep(source, () => Promise.reject(new Error("no card"))).subscribe(
    (value) => shown.push(value),
  )
  source.set(2)
  await settle()
  expect(shown).toEqual([1, 2])
  source.set(3)
  stop()
  await settle()
  expect(shown).toEqual([1, 2])
})
