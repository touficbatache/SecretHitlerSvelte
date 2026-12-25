const MAX_LENGTH: number = 10

/** What a nickname field keeps of the text typed in it: lowercase a to z, 10 letters at most. */
export function cleanNickname(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z]+/g, "")
    .slice(0, MAX_LENGTH)
}
