import { expect, test } from "@playwright/test"

import { wayFrom } from "./glide"

type Box = Parameters<typeof wayFrom>[0]

const box: (left: number, top: number, width: number, height: number) => Box = (
  left,
  top,
  width,
  height,
) => ({ left, top, width, height })

test("a piece starts from its old place, at its old size", () => {
  expect(wayFrom(box(10, 100, 200, 80), box(10, 40, 200, 80))).toBe("translate(0px, 60px) scale(1)")
  // Twice as small, around another middle
  expect(wayFrom(box(0, 0, 100, 40), box(0, 0, 200, 80))).toBe("translate(-50px, -20px) scale(0.5)")
})

test("a piece that changes shape isn't stretched, and one that stays doesn't move", () => {
  expect(wayFrom(box(0, 0, 100, 40), box(0, 0, 200, 40))).toBe("translate(-50px, 0px) scale(1)")
  expect(wayFrom(box(5, 5, 100, 40), box(5.4, 5, 100, 40))).toBeUndefined()
  // Hidden before: no width to compare
  expect(wayFrom(box(0, 0, 0, 0), box(0, 0, 0, 0))).toBeUndefined()
})
