import { expect, test } from "@playwright/test"

import { FullGame } from "./driver"

let game: FullGame | undefined

test.afterEach(async () => {
  await game?.close()
  game = undefined
})

test("5 players: chaos, a policy peek, two executions, two vetoes, then 6 fascist policies", async ({
  browser,
}, { parallelIndex }) => {
  game = await FullGame.start(browser, 5, parallelIndex)

  await game.failElection()
  await game.failElection()
  await game.failElection(["fascist"])
  await game.enact("fascist")
  expect(await game.board()).toEqual({ liberal: 0, fascist: 2, failedGovernments: 0 })

  await game.enact("fascist")
  await game.peek()
  await game.enact("fascist")
  await game.execute()
  await game.enact("fascist")
  await game.execute()

  // From 5 fascist policies, the Chancellor can ask to discard both cards
  await game.electGovernment(["fascist", "fascist", "liberal"])
  await game.discardAsPresident("fascist")
  await game.askForVeto()
  await game.refuseVeto()
  await game.discardAsChancellor("fascist")
  expect(await game.board()).toEqual({ liberal: 1, fascist: 5, failedGovernments: 0 })

  await game.electGovernment(["fascist", "fascist", "liberal"])
  await game.discardAsPresident("fascist")
  await game.askForVeto()
  await game.acceptVeto()
  expect(await game.board()).toMatchObject({ liberal: 1, fascist: 5 })

  await game.enact("fascist")
  await game.expectEnding("Fascists", "Six fascist policies were enacted")
})

test("7 players: an investigation, a special election, then Hitler elected Chancellor", async ({
  browser,
}, { parallelIndex }) => {
  game = await FullGame.start(browser, 7, parallelIndex)

  // Hitler has to be eligible in the end, and the last elected President isn't
  await game.enact("fascist", false)
  await game.enact("fascist", false)
  await game.investigate()
  await game.enact("fascist", false)
  await game.callSpecialElection()
  await game.electHitler()
  await game.expectEnding("Fascists", "Hitler was elected Chancellor")
})

test("5 players: 5 liberal policies, then everyone plays again", async ({ browser }, {
  parallelIndex,
}) => {
  game = await FullGame.start(browser, 5, parallelIndex)

  for (let i: number = 0; i < 5; i++) await game.enact("liberal")
  await game.expectEnding("Liberals", "Five liberal policies were enacted")
  await game.playAgain("Liberals")
})
