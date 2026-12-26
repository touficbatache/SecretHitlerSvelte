/** Why the app signed the player out by itself, for the login page to tell them, once. */
let reason: string = ""

export function setSignOutReason(text: string): void {
  reason = text
}

export function hasSignOutReason(): boolean {
  return reason !== ""
}

export function takeSignOutReason(): string {
  const text: string = reason
  reason = ""
  return text
}
