import type { GameDataPolicies } from "$lib/game_data"

export const LIBERAL_POLICIES_TO_WIN: number = 5
export const FASCIST_POLICIES_TO_WIN: number = 6
/** After this many failed governments in a row, the top policy of the pile is enacted. */
export const FAILED_GOVERNMENTS_LIMIT: number = 3

/** The board in words: the one on screen is a picture, which screen readers can't read. */
export function boardText(board: GameDataPolicies["board"], electionTracker: number): string {
  return [
    `Liberal policies ${board?.liberal ?? 0} of ${LIBERAL_POLICIES_TO_WIN}`,
    `fascist policies ${board?.fascist ?? 0} of ${FASCIST_POLICIES_TO_WIN}`,
    `failed governments ${electionTracker} of ${FAILED_GOVERNMENTS_LIMIT}`,
  ].join(", ")
}
