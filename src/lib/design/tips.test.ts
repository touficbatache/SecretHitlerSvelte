import { readFileSync } from "fs"

import { expect, test } from "@playwright/test"

import { TIPS } from "$lib/design/tips"

/** Without its tags, on one line. The start of a sentence can be the middle of one there. */
function wordsOf(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase()
}

test("the loading screen says what How to play says, word for word", () => {
  const rules: string = wordsOf(readFileSync("src/lib/components/Rules.svelte", "utf8"))
  expect(TIPS.length).toBeGreaterThan(0)
  expect(TIPS.filter((tip) => !rules.includes(wordsOf(tip)))).toEqual([])
})
