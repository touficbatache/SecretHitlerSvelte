import { expect, test } from "@playwright/test"

import {
  createTransitionDriver,
  JITTER_MS,
  RETRY_MAX_MS,
  type Scheduler,
  type TransitionDriver,
} from "$lib/transition_driver"

/** Timers that only run when the test moves the clock, with promises settled in between. */
class FakeClock implements Scheduler {
  now: number = 1_000_000
  private nextId: number = 1
  private timers: Map<number, { at: number; callback: () => void }> = new Map()

  setTimeout(callback: () => void, ms: number): number {
    const id: number = this.nextId++
    this.timers.set(id, { at: this.now + ms, callback })
    return id
  }

  clearTimeout(id: unknown): void {
    this.timers.delete(id as number)
  }

  async advance(ms: number): Promise<void> {
    const end: number = this.now + ms
    for (;;) {
      await settle()
      const due: [number, { at: number; callback: () => void }] | undefined = [...this.timers]
        .filter(([, timer]) => timer.at <= end)
        .sort(([, a], [, b]) => a.at - b.at)[0]
      if (due === undefined) break
      this.timers.delete(due[0])
      this.now = due[1].at
      due[1].callback()
    }
    this.now = end
    await settle()
  }
}

const settle: () => Promise<void> = () => new Promise((resolve) => setImmediate(resolve))

let clock: FakeClock
let calls: { gameCode: string; at: number }[]
let answer: () => Promise<number | undefined>
/** What the driver draws as its random number: 0 means no random wait at all. */
let random: number
let driver: TransitionDriver

test.beforeEach(() => {
  clock = new FakeClock()
  calls = []
  answer = async () => undefined
  random = 0
  driver = createTransitionDriver(
    (gameCode: string) => {
      calls.push({ gameCode, at: clock.now })
      return answer()
    },
    () => clock.now,
    clock,
    () => random,
  )
})

/** Runs `body` with console.error silenced: the driver logs every failed call. */
async function quietly(body: () => Promise<void>): Promise<void> {
  const consoleError: typeof console.error = console.error
  console.error = () => undefined
  try {
    await body()
  } finally {
    console.error = consoleError
  }
}

test.afterEach(() => driver.stop())

test("asks to move on exactly when the pause ends, on the server clock", async () => {
  driver.follow("123456", clock.now + 5000)
  await clock.advance(4999)
  expect(calls).toEqual([])
  await clock.advance(1)
  expect(calls).toEqual([{ gameCode: "123456", at: 1_005_000 }])
})

test("asks once per pause, however often the game data changes", async () => {
  const at: number = clock.now + 1000
  driver.follow("123456", at)
  driver.follow("123456", at)
  await clock.advance(1000)
  driver.follow("123456", at)
  await clock.advance(5000)
  expect(calls.length).toBe(1)
})

test("asks again when the server says the pause isn't over yet", async () => {
  const serverAt: number = clock.now + 3000
  answer = async () => (clock.now < serverAt ? serverAt : undefined)
  driver.follow("123456", clock.now + 1000) // this device's view of the deadline was early
  await clock.advance(1000)
  expect(calls.length).toBe(1)
  await clock.advance(2100)
  expect(calls.length).toBe(2)
  await clock.advance(10_000)
  expect(calls.length).toBe(2)
})

test("waits a random moment after the pause ends, so the players don't all ask at once", async () => {
  random = 0.5
  driver.follow("123456", clock.now + 5000)
  await clock.advance(5000 + JITTER_MS / 2 - 1)
  expect(calls).toEqual([])
  await clock.advance(1)
  expect(calls).toEqual([{ gameCode: "123456", at: 1_005_000 + JITTER_MS / 2 }])
})

test("the random wait is never longer than 300 ms", async () => {
  expect(JITTER_MS).toBe(300)
  random = 0.999999
  driver.follow("123456", clock.now + 5000)
  await clock.advance(5000 + JITTER_MS)
  expect(calls.length).toBe(1)
  expect(calls[0].at).toBeLessThan(1_005_000 + JITTER_MS)
})

test("doesn't ask when another player moved the game on during the random wait", async () => {
  random = 0.9
  const at: number = clock.now + 1000
  driver.follow("123456", at)
  await clock.advance(1100) // the pause is over, this app's turn to ask comes 170 ms later
  expect(calls).toEqual([])
  driver.follow("123456", undefined) // the game's data shows the next phase
  await clock.advance(60_000)
  expect(calls).toEqual([])
})

test("asks again after the same random wait when the server says the pause isn't over", async () => {
  random = 0.5
  const serverAt: number = clock.now + 3000
  answer = async () => (clock.now < serverAt ? serverAt : undefined)
  driver.follow("123456", clock.now + 1000)
  await clock.advance(10_000)
  expect(calls.map((call) => call.at - 1_000_000)).toEqual([
    1000 + JITTER_MS / 2,
    3000 + 50 + JITTER_MS / 2,
  ])
})

test("after a failure, waits longer and longer before asking again, up to 30 seconds", async () => {
  random = 0.999999 // the longest waits
  answer = async () => {
    throw new Error("503")
  }
  await quietly(async () => {
    driver.follow("123456", clock.now)
    await clock.advance(10 * 60_000)
  })
  const waits: number[] = calls
    .slice(1, 9)
    .map((call, index) => Math.round((call.at - calls[index].at) / 1000))
  expect(waits).toEqual([1, 2, 4, 8, 16, 30, 30, 30])
  expect(RETRY_MAX_MS).toBe(30_000)
  // Once per 30 seconds from then on, instead of once per second for ever
  expect(calls.length).toBeLessThan(30)
})

test("the wait after a failure is random, between half of it and all of it", async () => {
  random = 0 // the shortest waits
  answer = async () => {
    throw new Error("503")
  }
  await quietly(async () => {
    driver.follow("123456", clock.now)
    await clock.advance(60_000)
  })
  const waits: number[] = calls.slice(1, 8).map((call, index) => call.at - calls[index].at)
  expect(waits).toEqual([500, 1000, 2000, 4000, 8000, 15_000, 15_000])
})

test("retries after a failure until it works, then stops", async () => {
  let failures: number = 2
  answer = async () => {
    if (failures-- > 0) throw new Error("503")
    return undefined
  }
  await quietly(async () => {
    driver.follow("123456", clock.now)
    await clock.advance(60_000)
  })
  expect(calls.length).toBe(3)
})

test("stops retrying a failing call once the game's data shows the pause gone", async () => {
  answer = async () => {
    throw new Error("503")
  }
  await quietly(async () => {
    driver.follow("123456", clock.now)
    await clock.advance(0)
    expect(calls.length).toBe(1)
    driver.follow("123456", undefined)
    await clock.advance(60_000)
  })
  expect(calls.length).toBe(1)
})

test("the next pause starts again from a short wait after a failure", async () => {
  random = 0.999999
  let failing: boolean = true
  answer = async () => {
    if (failing) throw new Error("503")
    return undefined
  }
  await quietly(async () => {
    driver.follow("123456", clock.now)
    await clock.advance(40_000) // the waits have grown to 30 seconds
    failing = false
    await clock.advance(60_000)

    failing = true
    calls = []
    driver.follow("123456", clock.now + 1000)
    await clock.advance(2400)
  })
  // The call at the end of the pause, and one retry about a second later
  expect(calls.length).toBe(2)
  expect(Math.round((calls[1].at - calls[0].at) / 1000)).toBe(1)
})

test("stops when the pause ends some other way, or the player leaves", async () => {
  driver.follow("123456", clock.now + 1000)
  driver.follow("123456", undefined)
  await clock.advance(2000)
  expect(calls).toEqual([])

  driver.follow("123456", clock.now + 1000)
  driver.follow(undefined, clock.now + 1000)
  await clock.advance(2000)
  expect(calls).toEqual([])
})

test("asks right away for a pause that is already over", async () => {
  driver.follow("123456", clock.now - 60_000)
  await clock.advance(0)
  expect(calls.length).toBe(1)
})
