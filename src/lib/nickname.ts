const MAX_LENGTH: number = 10

/** The server cuts names there (see its display-name.ts), which could split a character. */
const MAX_CODE_POINTS: number = 32

/** Burmese stacks up to 5 marks on a letter. More would only draw over the rest of the screen. */
const LETTER_OR_DIGIT: RegExp = /[\p{L}\p{Nd}][\p{Mn}\p{Mc}]{0,5}/gu

/** Some of these count as letters or marks, but nothing shows: names could look empty or equal. */
const INVISIBLE: RegExp = /\p{Default_Ignorable_Code_Point}/gu

/**
 * The letters and digits of a text, each with its marks. Intl.Segmenter would count some letters
 * that are drawn side by side as one, so a very long name could look like a single character.
 */
function characters(text: string): string[] {
  return text.match(LETTER_OR_DIGIT) ?? []
}

export function nicknameLength(nickname: string): number {
  return characters(nickname).length
}

/**
 * What a nickname field keeps of the text typed in it: letters of any language with their marks,
 * and digits, in lowercase, 10 at most. The same name is always written with the same characters.
 */
export function cleanNickname(text: string): string {
  const lowercase: string = text
    .replace(INVISIBLE, "")
    .toLowerCase()
    // The Turkish capital İ becomes an i with a second dot
    .replace(/i\u0307/g, "i")
  const kept: string = characters(lowercase)
    .join("")
    .normalize("NFC")
    // A Greek sigma typed last gets its end of word form, which it loses when more letters follow
    .replace(/ς(?=\p{L})/gu, "σ")

  let nickname: string = ""
  for (const character of characters(kept).slice(0, MAX_LENGTH)) {
    if (Array.from(nickname + character).length > MAX_CODE_POINTS) break
    nickname += character
  }
  return nickname
}

/** Why a clean nickname can't be saved, if it can't. */
export function nicknameProblem(
  nickname: string,
  googleName: string | undefined,
): string | undefined {
  if (nickname.length === 0) return "Enter a nickname"
  if (nicknameLength(nickname) < 2) return "At least 2 characters"
  if (nickname === googleName) return "Choose something other than your Google name."
  return undefined
}

/**
 * Whether a character is still being put together: an accent waiting for its letter, or Chinese,
 * Japanese or Korean typed with a Latin keyboard. Changing the field then would undo it, so it is
 * cleaned once that ends (compositionend).
 */
export function isComposing(event: Event): boolean {
  return (event as InputEvent).isComposing === true
}

/** Hebrew, Arabic and the other scripts written from right to left. */
const RIGHT_TO_LEFT: RegExp =
  /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u

/**
 * A name to put in a sentence. The marks around a right to left name keep it from moving the
 * words and digits next to it.
 */
export function nameInText(name: string | undefined): string {
  if (name === undefined) return ""
  return RIGHT_TO_LEFT.test(name) ? `\u2068${name}\u2069` : name
}
