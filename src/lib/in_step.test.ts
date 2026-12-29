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
