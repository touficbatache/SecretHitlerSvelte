/** What a page does under the fingers, and an app doesn't: zoom, and offer to save its pictures. */
export function behaveLikeAnApp(): void {
  // Two fingers in Safari, which doesn't always follow the CSS and the viewport
  window.addEventListener("gesturestart", (event) => event.preventDefault())
  // Two fingers on a trackpad: browsers send it as the wheel with Ctrl
  window.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey) event.preventDefault()
    },
    { passive: false },
  )
  window.addEventListener("contextmenu", (event) => {
    if (event.target instanceof Element && event.target.closest("img, svg") !== null) {
      event.preventDefault()
    }
  })
}
