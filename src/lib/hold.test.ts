import { expect, test } from "@playwright/test"

import { createHold, type Hold, type HoldTarget } from "$lib/hold"

/** Stands in for the window: remembers its listeners, and sends them events. */
class FakeWindow implements HoldTarget {
  private listeners: Map<string, Set<(event: Event) => void>> = new Map()

  addEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.set(type, (this.listeners.get(type) ?? new Set()).add(listener))
  }

  removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.get(type)?.delete(listener)
  }

  /** An event of this type, on the window itself unless `on` says where. */
  send(type: string, on: unknown = this): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener({ type, target: on } as Event)
    }
  }

  get listenerCount(): number {
    return [...this.listeners.values()].reduce((count, set) => count + set.size, 0)
  }
}

let fakeWindow: FakeWindow
let changes: boolean[]
let hold: Hold

const mouseDown: Event = { type: "mousedown" } as Event
const touchStart: Event = { type: "touchstart" } as Event

test.beforeEach(() => {
  fakeWindow = new FakeWindow()
  changes = []
  hold = createHold(
    (held: boolean) => changes.push(held),
    () => fakeWindow,
  )
})

test("holds from the press until the release", () => {
  hold.press(mouseDown)
  expect(changes).toEqual([true])
  fakeWindow.send("mouseup")
  expect(changes).toEqual([true, false])
})

test("a mouse released anywhere on the page ends the hold, not only on the button", () => {
  hold.press(mouseDown)
  fakeWindow.send("mouseup", { some: "other element" })
  expect(changes).toEqual([true, false])
})

for (const type of ["touchend", "touchcancel", "blur", "contextmenu"]) {
  test(`"${type}" ends a hold started with the mouse`, () => {
    hold.press(mouseDown)
    fakeWindow.send(type)
    expect(changes).toEqual([true, false])
  })
}

test("a touch ends with the finger lifted or the touch cancelled", () => {
  hold.press(touchStart)
  fakeWindow.send("touchend")
  hold.press(touchStart)
  fakeWindow.send("touchcancel")
  expect(changes).toEqual([true, false, true, false])
})

test("the menu a long touch opens doesn't end the hold: the finger is still down", () => {
  hold.press(touchStart)
  fakeWindow.send("contextmenu")
  expect(changes).toEqual([true])
  fakeWindow.send("touchend")
  expect(changes).toEqual([true, false])
})

test("another element losing the focus doesn't end the hold, the window losing it does", () => {
  hold.press(mouseDown)
  fakeWindow.send("blur", { some: "button that had the focus" })
  expect(changes).toEqual([true])
  fakeWindow.send("blur")
  expect(changes).toEqual([true, false])
})

test("stops watching the window once released, and releasing twice changes nothing", () => {
  hold.press(mouseDown)
  expect(fakeWindow.listenerCount).toBeGreaterThan(0)
  hold.release()
  expect(fakeWindow.listenerCount).toBe(0)
  hold.release()
  fakeWindow.send("mouseup")
  expect(changes).toEqual([true, false])
})

test("pressing twice in a row is one hold", () => {
  hold.press(touchStart)
  hold.press(mouseDown)
  fakeWindow.send("mouseup")
  expect(changes).toEqual([true, false])
  expect(fakeWindow.listenerCount).toBe(0)
})
