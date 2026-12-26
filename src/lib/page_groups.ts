/** "/(home)/login" is in "(home)": the pages of a group share a layout, which stays between them. */
function groupOf(routeId: string | null | undefined): string | undefined {
  return routeId?.match(/^\/(\([^/]+\))/)?.[1]
}

/** Whether going from one route to the other replaces everything on the screen. */
export function leavesPage(
  from: string | null | undefined,
  to: string | null | undefined,
): boolean {
  if (from === to) return false
  const group: string | undefined = groupOf(from)
  return group === undefined || group !== groupOf(to)
}
