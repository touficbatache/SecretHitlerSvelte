import { expect, test } from "@playwright/test"

import {
  addDigits,
  afterBackspace,
  afterInput,
  boxToFocus,
  digitsOnly,
  toBoxes,
  toPin,
} from "$lib/pin_input"

test.describe("digitsOnly", () => {
  test("keeps 0 to 9, zeros included", () => {
    expect(digitsOnly("0123456789")).toBe("0123456789")
    expect(digitsOnly("007")).toBe("007")
  })

  test("drops what a number field used to let through: e, +, -, . and spaces", () => {
    expect(digitsOnly("e")).toBe("")
    expect(digitsOnly("+1e-2.5")).toBe("125")
    expect(digitsOnly(" 12 34\n56 ")).toBe("123456")
  })

  test("reads the digits of Arabic, Persian and fullwidth keyboards", () => {
    expect(digitsOnly("٠١٢٣٤٥٦٧٨٩")).toBe("0123456789")
    expect(digitsOnly("۰۱۲۳۴۵۶۷۸۹")).toBe("0123456789")
    expect(digitsOnly("０１２３４５６７８９")).toBe("0123456789")
  })
})

test.describe("toPin and toBoxes", () => {
  test("a pin is at most `size` digits, and a missing one is empty", () => {
    expect(toPin("1234567", 6)).toBe("123456")
    expect(toPin("12-34", 6)).toBe("1234")
    expect(toPin(undefined, 6)).toBe("")
    expect(toPin(null, 6)).toBe("")
  })

  test("a leading zero stays", () => {
    expect(toPin("012345", 6)).toBe("012345")
    expect(toBoxes("012345", 6)).toEqual(["0", "1", "2", "3", "4", "5"])
  })

  test("the boxes after the digits are empty", () => {
    expect(toBoxes("", 4)).toEqual(["", "", "", ""])
    expect(toBoxes("09", 4)).toEqual(["0", "9", "", ""])
  })
})

test.describe("boxToFocus", () => {
  test("is the first empty box", () => {
    expect(boxToFocus("", 6)).toBe(0)
    expect(boxToFocus("123", 6)).toBe(3)
  })

  test("is the last box when the pin is complete", () => {
    expect(boxToFocus("123456", 6)).toBe(5)
  })
})

test.describe("addDigits", () => {
  test("a typed digit goes into the next empty box, 0 like any other", () => {
    expect(addDigits("", "0", 6)).toBe("0")
    expect(addDigits("0", "0", 6)).toBe("00")
    expect(addDigits("12", "3", 6)).toBe("123")
  })

  test("anything else changes nothing", () => {
    expect(addDigits("12", "e", 6)).toBe("12")
    expect(addDigits("12", "-", 6)).toBe("12")
    expect(addDigits("12", "", 6)).toBe("12")
  })

  test("a digit typed into a complete pin is dropped", () => {
    expect(addDigits("123456", "7", 6)).toBe("123456")
  })

  test("a pasted whole code replaces the pin, with its spaces and words removed", () => {
    expect(addDigits("", "012345", 6)).toBe("012345")
    expect(addDigits("99", " 012 345 ", 6)).toBe("012345")
    expect(addDigits("999999", "Your code is 012345.", 6)).toBe("012345")
  })

  test("a longer text gives its first `size` digits", () => {
    expect(addDigits("", "12345678", 6)).toBe("123456")
  })

  test("a shorter text continues the pin, up to `size`", () => {
    expect(addDigits("12", "345", 6)).toBe("12345")
    expect(addDigits("1234", "567", 6)).toBe("123456")
  })

  test("the length of a whole code follows `size`, not 6", () => {
    expect(addDigits("", "12345678", 4)).toBe("1234")
    expect(addDigits("", "12345678", 8)).toBe("12345678")
  })
})

test.describe("afterBackspace", () => {
  test("removes the last digit", () => {
    expect(afterBackspace("123456")).toBe("12345")
    expect(afterBackspace("0")).toBe("")
  })

  test("does nothing on the empty first box", () => {
    expect(afterBackspace("")).toBe("")
  })
})

test.describe("afterInput", () => {
  test("a digit typed into the empty box", () => {
    expect(afterInput("", 6, 0, "0")).toBe("0")
    expect(afterInput("12", 6, 2, "3", "3")).toBe("123")
  })

  test("a letter or a sign typed into the empty box", () => {
    expect(afterInput("12", 6, 2, "e", "e")).toBe("12")
    expect(afterInput("12", 6, 2, "-", "-")).toBe("12")
  })

  test("a whole code filled into one box, like the code of a text message", () => {
    expect(afterInput("", 6, 0, "012345")).toBe("012345")
    expect(afterInput("12", 6, 2, "987654", null)).toBe("987654")
  })

  test("a whole code filled into the last, full box", () => {
    expect(afterInput("123456", 6, 5, "987654", null)).toBe("987654")
    expect(afterInput("123456", 6, 5, "6987654", "987654")).toBe("987654")
  })

  test("a digit typed into the last, full box is dropped, before or after the one there", () => {
    expect(afterInput("123456", 6, 5, "67", "7")).toBe("123456")
    expect(afterInput("123456", 6, 5, "76", "7")).toBe("123456")
    expect(afterInput("123456", 6, 5, "67")).toBe("123456")
  })

  test("a letter typed into a full box leaves its digit", () => {
    expect(afterInput("123456", 6, 5, "6e", "e")).toBe("123456")
  })

  test("the digit of a box deleted without Backspace", () => {
    expect(afterInput("123456", 6, 5, "")).toBe("12345")
    expect(afterInput("0", 6, 0, "")).toBe("")
  })

  test("the digit of a box selected and typed over", () => {
    expect(afterInput("123456", 6, 5, "0", "0")).toBe("123450")
  })
})
