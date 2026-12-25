/** Shows another screen of the previews: see routes/design/[screen]. */
export function openPreview(screen: string): void {
  window.location.assign(`/design/${screen}`)
}
