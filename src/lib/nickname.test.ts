import { expect, test } from "@playwright/test"

import { cleanNickname, nameInText, nicknameLength, nicknameProblem } from "./nickname"

test("a nickname is written in lowercase", () => {
  expect(cleanNickname("Alice")).toBe("alice")
  expect(cleanNickname("ÉLODIE")).toBe("élodie")
  expect(cleanNickname("ЮЛИЯ")).toBe("юлия")
})

test("letters of any language and digits are kept", () => {
  for (const name of [
    "zoé",
    "straße",
    "maría2",
    "علي",
    "דניאל",
    "李小龙",
    "さくら",
    "지민",
    "ณัฐ",
  ]) {
    expect(cleanNickname(name)).toBe(name)
  }
  expect(cleanNickname("123")).toBe("123")
  expect(cleanNickname("٣٤")).toBe("٣٤")
})

test("spaces, punctuation and emoji are dropped", () => {
  expect(cleanNickname("al 1-ce_ 😎")).toBe("al1ce")
  expect(cleanNickname("👨‍👩‍👧❤️🇫🇷👍🏽")).toBe("")
  expect(cleanNickname("1️⃣")).toBe("1")
  expect(cleanNickname("")).toBe("")
})

test("the marks a letter needs are kept, but not without a letter", () => {
  expect(cleanNickname("प्रिया")).toBe("प्रिया")
  expect(cleanNickname("عَلِيّ")).toBe("عَلِيّ")
  expect(cleanNickname("\u0301a")).toBe("a")
  expect(cleanNickname("a😎\u0301")).toBe("a")
  // A pile of marks would draw over the names around it
  expect(cleanNickname("x" + "\u0336".repeat(30) + "y")).toBe("x" + "\u0336".repeat(5) + "y")
})

test("characters that don't show are dropped", () => {
  expect(cleanNickname("a\u200Bl\u200Di\u202Ece\uFEFF")).toBe("alice")
  // These count as letters, so the name would look empty
  expect(cleanNickname("\u3164\u115F\uFFA0")).toBe("")
})

test("the same name is always stored the same way", () => {
  expect(cleanNickname("Zoe\u0301")).toBe("zo\u00E9")
  expect(cleanNickname("지민".normalize("NFD"))).toBe("지민")
})

test("Turkish keeps its two letters i", () => {
  expect(cleanNickname("İpek")).toBe("ipek")
  expect(cleanNickname("İpek".normalize("NFD"))).toBe("ipek")
  expect(cleanNickname("ışık")).toBe("ışık")
})

test("Greek is written the same way typed letter by letter or pasted", () => {
  for (const [typed, name] of [
    ["ΚΩΣΤΑΣ", "κωστας"],
    ["ΟΔΥΣΣΕΥΣ", "οδυσσευς"],
  ]) {
    expect(cleanNickname(typed)).toBe(name)
    let field: string = ""
    for (const letter of typed) field = cleanNickname(field + letter)
    expect(field).toBe(name)
  }
})

test("a nickname stops at 10 characters, not counting what was dropped", () => {
  expect(cleanNickname("abcdefghijkl")).toBe("abcdefghij")
  expect(cleanNickname("a-b-c-d-e-f-g-h-i-j-k-l")).toBe("abcdefghij")
  // A letter and its marks are one character, whatever it takes to write it
  expect(cleanNickname("कि".repeat(12))).toBe("कि".repeat(10))
  expect(cleanNickname("x\u0323\u0301".repeat(12))).toBe("x\u0323\u0301".repeat(10))
  expect(cleanNickname("𠮷".repeat(12))).toBe("𠮷".repeat(10))
  // Drawn side by side, even if they are one character for the browser
  expect(cleanNickname("ᄀ".repeat(40))).toBe("ᄀ".repeat(10))
  expect(cleanNickname("ก" + "ำ".repeat(40))).toBe("ก" + "ำ".repeat(9))
  expect(cleanNickname("a" + "ﾞ".repeat(40))).toBe("a" + "ﾞ".repeat(9))
})

test("a nickname fits in the 32 code points the server keeps, without half a character", () => {
  const letter: string = "x\u0323\u0301\u0336"
  expect(cleanNickname(letter.repeat(10))).toBe(letter.normalize("NFC").repeat(8))
})

test("cleaning a nickname again changes nothing", () => {
  for (const name of [
    "İpek",
    "Zoe\u0301",
    "प्रिया",
    "عَلِيّ",
    "지민".normalize("NFD"),
    "x\u0336".repeat(20),
  ]) {
    const cleaned: string = cleanNickname(name)
    expect(cleanNickname(cleaned)).toBe(cleaned)
  }
})

test("the length counts a letter and its marks as one", () => {
  expect(nicknameLength("")).toBe(0)
  expect(nicknameLength("abc")).toBe(3)
  expect(nicknameLength("किकि")).toBe(2)
  expect(nicknameLength("𠮷")).toBe(1)
  // Everyday names the newcomers' window must accept
  for (const name of ["李娜", "지민", "राम", "প্রিয়া", "ณัฐ", "lê"]) {
    expect(nicknameLength(name)).toBeGreaterThanOrEqual(2)
  }
})

test("only a right to left name gets marks around it in a sentence", () => {
  expect(nameInText("5علي")).toBe("\u20685علي\u2069")
  expect(nameInText("דניאל")).toBe("\u2068דניאל\u2069")
  for (const name of ["alice", "élodie2", "李小龙", "प्रिया"]) {
    expect(nameInText(name)).toBe(name)
  }
  expect(nameInText(undefined)).toBe("")
})

test("a nickname needs 2 characters, and can't be the player's Google name", () => {
  expect(nicknameProblem("", undefined)).toBe("Enter a nickname")
  expect(nicknameProblem("a", undefined)).toBe("At least 2 characters")
  expect(nicknameProblem("alice", "alice")).toBe("Choose something other than your Google name.")
  expect(nicknameProblem("al", "alice")).toBeUndefined()
})
