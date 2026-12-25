import { expect, type Locator, type Page, test } from "@playwright/test"

import {
  ALICE,
  apiCalls,
  failApi,
  pinBoxes,
  playfulButton,
  requestSmsCode,
  resetApi,
  signIn,
  until,
} from "./helpers"

/*
 * The code field (PinInput.svelte) in a real browser: on the login and join pages, and on its own.
 * No page shows two of them or a short one, so those tests add the component to a page themselves,
 * loading it from the dev server like the app does.
 */

interface Props {
  hidden?: boolean
  isEnabled?: boolean
  pin?: string
  size?: number
}

/** Adds a PinInput to the page, in a new element with this id. Returns its boxes. */
async function mount(page: Page, id: string, props: Props = {}): Promise<Locator> {
  const allProps: Props & Record<string, unknown> = {
    activeClass: "active",
    inactiveClass: "inactive",
    pin: "",
    ...props,
  }
  await page.addScriptTag({
    type: "module",
    content: `
      import PinInput from "/src/lib/components/PinInput.svelte"
      const target = document.createElement("div")
      target.id = ${JSON.stringify(id)}
      // Above the page, one below the other, so the boxes can be clicked
      const top = document.querySelectorAll(".pin-test").length * 80
      target.className = "pin-test"
      target.style.cssText = "position:fixed;left:0;top:" + top + "px;width:320px;z-index:9999"
      document.body.append(target)
      window[${JSON.stringify(id)}] = new PinInput({ target, props: ${JSON.stringify(allProps)} })
    `,
  })
  const boxes: Locator = pinBoxes(page, `#${id}`)
  await boxes.first().waitFor()
  return boxes
}

/** Changes the props of a mounted PinInput, like its parent would. */
async function setProps(page: Page, id: string, props: Props): Promise<void> {
  await page.evaluate(
    ([id, props]) =>
      (window as unknown as Record<string, { $set: (props: Props) => void }>)[id as string].$set(
        props as Props,
      ),
    [id, props],
  )
}

/** What the boxes show, "_" for an empty one. */
async function shown(boxes: Locator): Promise<string> {
  const values: string[] = await boxes.evaluateAll((inputs) =>
    inputs.map((input) => (input as HTMLInputElement).value || "_"),
  )
  return values.join("")
}

/** Which box has the focus, -1 for none. */
function focused(boxes: Locator): Promise<number> {
  return boxes.evaluateAll((inputs) => inputs.indexOf(document.activeElement as HTMLElement))
}

async function paste(box: Locator, text: string): Promise<void> {
  await box.evaluate((input, text) => {
    const clipboardData: DataTransfer = new DataTransfer()
    clipboardData.setData("text/plain", text)
    input.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    )
  }, text)
}

/** A page of the app that needs no sign-in, to add the component to. */
async function openApp(page: Page): Promise<void> {
  await page.goto("/login")
  await page.getByRole("button", { name: "Use my phone number" }).waitFor()
}

test.beforeEach(async () => {
  await resetApi()
})

test("a sign-in code filled into one box, like a phone does from the text message, signs in", async ({
  page,
}) => {
  const code: string = await requestSmsCode(page, ALICE)
  const boxes: Locator = pinBoxes(page)
  await expect(boxes.first()).toHaveAttribute("autocomplete", "one-time-code")

  // The whole code arrives in the focused box, in one go
  await boxes.first().fill(code)
  expect(await shown(boxes)).toBe(code)

  await playfulButton(page, "Sign in").click()
  await page.waitForURL((url) => url.pathname !== "/login")
})

test("a game code that starts with 0 is sent whole", async ({ page }) => {
  await signIn(page, ALICE)
  await failApi("joinGame", 404, "GAME_NOT_FOUND")
  // The fake API answers this call with an object where the real one sends a list, which leaves
  // the join page blank
  await page.route("**/getActivePublicGames", (route) =>
    route.fulfill({ json: [], headers: { "Access-Control-Allow-Origin": "*" } }),
  )
  await page.goto("/joinGame")
  await page.getByText("Enter game code").waitFor()

  const boxes: Locator = pinBoxes(page)
  await boxes.first().click()
  await page.keyboard.type("012340")
  expect(await shown(boxes)).toBe("012340")
  await page.getByRole("button", { name: "Join" }).click()

  let sent: unknown
  await until(async () => {
    sent = (await apiCalls()).find((call) => call.endpoint === "joinGame")?.body.code
    return sent !== undefined
  }, "the joinGame call")
  expect(sent).toBe("012340")
})

test("letters and signs are not typed, and 0 is a digit like the others", async ({ page }) => {
  await openApp(page)
  const boxes: Locator = await mount(page, "pin")
  await boxes.first().click()

  await page.keyboard.type("e+-.")
  expect(await shown(boxes)).toBe("______")
  expect(await focused(boxes)).toBe(0)

  await page.keyboard.type("0e07")
  expect(await shown(boxes)).toBe("007___")
  expect(await focused(boxes)).toBe(3)
})

test("a digit typed after the last box is filled changes nothing", async ({ page }) => {
  await openApp(page)
  const boxes: Locator = await mount(page, "pin")
  await boxes.first().click()
  await page.keyboard.type("1234567")
  expect(await shown(boxes)).toBe("123456")
  expect(await focused(boxes)).toBe(5)
})

test("Backspace removes the last digit, and does nothing in the empty first box", async ({
  page,
}) => {
  await openApp(page)
  const boxes: Locator = await mount(page, "pin")
  await boxes.first().click()
  await page.keyboard.type("120")

  await page.keyboard.press("Backspace")
  expect(await shown(boxes)).toBe("12____")
  expect(await focused(boxes)).toBe(2)

  await page.keyboard.press("Backspace")
  await page.keyboard.press("Backspace")
  await page.keyboard.press("Backspace")
  expect(await shown(boxes)).toBe("______")
  expect(await focused(boxes)).toBe(0)

  await page.keyboard.type("5")
  expect(await shown(boxes)).toBe("5_____")
})

test("a paste keeps the digits of the text, as many as there are boxes", async ({ page }) => {
  await openApp(page)
  const six: Locator = await mount(page, "six")
  await six.first().click()
  await paste(six.first(), "Your code is 012 345.")
  expect(await shown(six)).toBe("012345")
  expect(await focused(six)).toBe(5)

  const four: Locator = await mount(page, "four", { size: 4 })
  await four.first().click()
  await paste(four.first(), "12345678")
  await expect(four).toHaveCount(4)
  expect(await shown(four)).toBe("1234")
})

test("a whole code replaces what was typed, however the browser fills it in", async ({ page }) => {
  await openApp(page)
  const boxes: Locator = await mount(page, "pin")
  await boxes.first().click()
  await page.keyboard.type("99")

  // As inserted text, in the empty box that has the focus
  await boxes.nth(2).fill("012345")
  expect(await shown(boxes)).toBe("012345")

  // As a new value of the last, full box, with a bare input event
  await boxes.nth(5).evaluate((input) => {
    ;(input as HTMLInputElement).value = "543210"
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
  expect(await shown(boxes)).toBe("543210")
})

test("two code fields on a page keep their focus and their digits apart", async ({ page }) => {
  await openApp(page)
  const first: Locator = await mount(page, "first")
  const second: Locator = await mount(page, "second")

  await second.nth(3).click()
  expect(await focused(second)).toBe(0)
  await page.keyboard.type("12")
  expect(await shown(first)).toBe("______")
  expect(await shown(second)).toBe("12____")
  expect(await focused(second)).toBe(2)

  await first.first().click()
  await page.keyboard.type("9")
  expect(await shown(first)).toBe("9_____")
  expect(await shown(second)).toBe("12____")
})

test("Tab leaves the field, and comes back to the box to fill", async ({ page }) => {
  await openApp(page)
  const first: Locator = await mount(page, "first")
  const second: Locator = await mount(page, "second")
  await first.first().click()
  await page.keyboard.type("12")

  await page.keyboard.press("Tab")
  expect(await focused(first)).toBe(-1)
  expect(await focused(second)).toBe(0)

  await page.keyboard.press("Shift+Tab")
  expect(await focused(first)).toBe(2)
  await expect(first.nth(2)).toHaveClass(/(^| )active( |$)/)
  await expect(first.nth(0)).toHaveClass(/(^| )inactive( |$)/)
})

test("a code changed by the parent is shown", async ({ page }) => {
  await openApp(page)
  const boxes: Locator = await mount(page, "pin", { pin: "123456", isEnabled: false })
  expect(await shown(boxes)).toBe("123456")

  await setProps(page, "pin", { pin: "012345" })
  expect(await shown(boxes)).toBe("012345")

  await setProps(page, "pin", { pin: "" })
  expect(await shown(boxes)).toBe("______")
})

test("a code that is only shown can't be changed", async ({ page }) => {
  await openApp(page)
  const boxes: Locator = await mount(page, "pin", { pin: "123456", isEnabled: false })

  await boxes.last().focus()
  await page.keyboard.press("Backspace")
  await page.keyboard.type("9")
  await paste(boxes.last(), "000000")
  expect(await shown(boxes)).toBe("123456")
  expect(await focused(boxes)).toBe(-1)
})

test("a phone keyboard that deletes without a Backspace key event still deletes", async ({
  page,
}) => {
  // Simulated: the events such a keyboard sends, dispatched by hand
  await openApp(page)
  const boxes: Locator = await mount(page, "pin")
  await boxes.first().click()
  await page.keyboard.type("123456")

  // In the last, full box the browser deletes the digit itself and says so with an input event
  await boxes.nth(5).evaluate((input) => {
    ;(input as HTMLInputElement).value = ""
    input.dispatchEvent(new InputEvent("input", { inputType: "deleteContentBackward" }))
  })
  expect(await shown(boxes)).toBe("12345_")
  expect(await focused(boxes)).toBe(5)

  // In an empty box there is nothing to delete: only beforeinput tells
  await boxes
    .nth(5)
    .evaluate((input) =>
      input.dispatchEvent(
        new InputEvent("beforeinput", { inputType: "deleteContentBackward", cancelable: true }),
      ),
    )
  expect(await shown(boxes)).toBe("1234__")
  expect(await focused(boxes)).toBe(4)
})
