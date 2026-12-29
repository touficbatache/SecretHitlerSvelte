/** "/(home)/login" is in "(home)": the pages of a group share a layout, which stays between them. */
function groupOf(routeId: string | null | undefined): string | undefined {
  return routeId?.match(/^\/(\([^/]+\))/)?.[1]
}

/** Over the home page, but only on a computer: on a phone, they take the whole screen. */
const WINDOWS_ON_COMPUTERS: string[] = ["/(home)/profile", "/(home)/account"]

/** Whether going from one route to the other replaces everything on the screen. */
export function leavesPage(
  from: string | null | undefined,
  to: string | null | undefined,
  isOnPhone: boolean,
): boolean {
  if (from === to) return false
  if (isOnPhone && [from, to].some((id) => id != null && WINDOWS_ON_COMPUTERS.includes(id))) {
    return true
  }
  const group: string | undefined = groupOf(from)
  return group === undefined || group !== groupOf(to)
}
