import { expect, test } from "@playwright/test"

import { boardText } from "$lib/board"

test("the board in words, also before anything is on it", () => {
  expect(boardText({ liberal: 3, fascist: 2 }, 1)).toBe(
    "Liberal policies 3 of 5, fascist policies 2 of 6, failed governments 1 of 3",
  )
  expect(boardText(undefined, 0)).toBe(
    "Liberal policies 0 of 5, fascist policies 0 of 6, failed governments 0 of 3",
  )
})
