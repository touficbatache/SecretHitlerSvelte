import { expect, test } from "@playwright/test"

import { introMoment, LONG_INTRO, SHORT_INTRO } from "./intro"

const pageAt: (
  pages: readonly number[],
  lengthMs: number,
  afterMs: number,
) => number | undefined = (pages, lengthMs, afterMs) =>
  introMoment(pages, { startedAt: 1_000, endsAt: 1_000 + lengthMs }, 1_000 + afterMs).page

test("the long intro has 5 pages, then the last 3 seconds", () => {
  const starts: [number, number | undefined][] = [
    [0, 1],
    [4_999, 1],
    [5_000, 2],
    [12_000, 3],
    [19_000, 4],
    [26_000, 5],
    [33_999, 5],
    [34_000, undefined],
    [40_000, undefined],
  ]
  for (const [afterMs, page] of starts) {
    expect(pageAt(LONG_INTRO, 37_000, afterMs), `${afterMs} ms`).toBe(page)
  }
})

test("the short intro has the role, then the last 3 seconds", () => {
  expect(pageAt(SHORT_INTRO, 8_000, 0)).toBe(1)
  expect(pageAt(SHORT_INTRO, 8_000, 4_999)).toBe(1)
  expect(pageAt(SHORT_INTRO, 8_000, 5_000)).toBeUndefined()
})

test("the pages share the time that the server gives", () => {
  // 17 seconds of pages instead of 34: each one is twice as short
  expect(pageAt(LONG_INTRO, 20_000, 2_499)).toBe(1)
  expect(pageAt(LONG_INTRO, 20_000, 2_500)).toBe(2)
  expect(pageAt(LONG_INTRO, 20_000, 16_999)).toBe(5)
  expect(pageAt(LONG_INTRO, 20_000, 17_000)).toBeUndefined()
  // No time at all
  expect(pageAt(LONG_INTRO, 2_000, 0)).toBeUndefined()
})

test("a clock that is late starts at the first page", () => {
  expect(pageAt(LONG_INTRO, 37_000, -500)).toBe(1)
})

test("each page fills its own bar", () => {
  const { progress } = introMoment(LONG_INTRO, { startedAt: 0, endsAt: 37_000 }, 8_500)
  expect(progress).toEqual([1, 0.5, 0, 0, 0])
})
