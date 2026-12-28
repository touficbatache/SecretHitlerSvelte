/**
 * Gives the width of an element, in pixels, at once and each time it changes: for what is drawn for
 * the room it has. It is known before the first frame, so nothing is seen changing its size.
 */
export function room(node: HTMLElement, set: (width: number) => void): { destroy: () => void } {
  const measure: () => void = () => set(node.clientWidth)
  measure()
  const observer: ResizeObserver = new ResizeObserver(measure)
  observer.observe(node)
  return { destroy: () => observer.disconnect() }
}
