/**
 * The logic of PinInput.svelte: a row of boxes holding one digit each, filled from the left.
 *
 * The pin is a string of digits, never a number, so a code that starts with 0 keeps its 0.
 */

// Where the digits 0 to 9 start in the scripts a keyboard may type instead of 0-9:
// Arabic-Indic, Persian and fullwidth
const OTHER_ZEROS: number[] = [0x0660, 0x06f0, 0xff10]

/** The digits of `text`, written 0-9. Everything else is dropped. */
export function digitsOnly(text: string): string {
  let digits: string = ""
  for (const char of text) {
    const code: number = char.codePointAt(0) as number
    if (char >= "0" && char <= "9") {
      digits += char
      continue
    }
    const zero: number | undefined = OTHER_ZEROS.find((start) => code >= start && code <= start + 9)
    if (zero !== undefined) {
      digits += String(code - zero)
    }
  }
  return digits
}

/** `text` as a pin: its first `size` digits. */
export function toPin(text: string | null | undefined, size: number): string {
  return digitsOnly(text ?? "").slice(0, size)
}

/** One entry per box: the pin's digits, then empty boxes. */
export function toBoxes(pin: string, size: number): string[] {
  return Array.from({ length: size }, (_: unknown, index: number) => pin.charAt(index))
}

/** The box to type in: the first empty one, or the last one when the pin is complete. */
export function boxToFocus(pin: string, size: number): number {
  return Math.max(0, Math.min(pin.length, size - 1))
}

/**
 * The pin after `text` is typed, pasted or filled in by the browser.
 *
 * A text with `size` digits or more is a whole code and replaces the pin. Fewer digits go into
 * the next empty boxes, and those that don't fit are dropped.
 */
export function addDigits(pin: string, text: string, size: number): string {
  const digits: string = digitsOnly(text)
  return (digits.length >= size ? digits : pin + digits).slice(0, size)
}

/** The pin after Backspace: the last digit goes, wherever the focus is. */
export function afterBackspace(pin: string): string {
  return pin.slice(0, -1)
}

/**
 * The pin after an `input` event in the box at `index`.
 *
 * @param value What the box holds after the event: more than one character when a whole code
 *   was filled in, or when a digit was typed into a box that already had one.
 * @param data The text the event says it added (InputEvent.data), when the browser reports it.
 */
export function afterInput(
  pin: string,
  size: number,
  index: number,
  value: string,
  data?: string | null,
): string {
  const before: string = pin.charAt(index)
  if (before === "") {
    return addDigits(pin, value, size)
  }

  const digits: string = digitsOnly(value)
  if (digits === "") {
    // The digit was deleted in a way keydown doesn't see: Delete, cut, some phone keyboards
    return pin.slice(0, index) + pin.slice(index + 1)
  }
  if (digits.length === 1) {
    // The digit was selected and typed over
    return pin.slice(0, index) + digits + pin.slice(index + 1)
  }
  // More text in a box that was full: only a whole code changes the pin
  return addDigits(pin, data || value, size)
}
