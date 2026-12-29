/**
 * The start of a game: a few pages, then 3, 2, 1. The server says when it ends. The pages share the
 * time that is left before the last seconds, so that they always fit in it.
 */

/** The last seconds of the intro, which are counted in the middle of the screen. */
export const INTRO_COUNT_MS: number = 3_000

/**
 * The pages of the long intro, and how long each one lasts: your role, how you win, how you lose, the
 * vote, the policies.
 */
export const LONG_INTRO: readonly number[] = [5_000, 7_000, 7_000, 7_000, 8_000]
/** The short one only has the role. */
export const SHORT_INTRO: readonly number[] = [5_000]

export interface IntroMoment {
  /** The page to show, from 1. Undefined during the last seconds. */
  page: number | undefined
  /** How much of each page has gone by, from 0 to 1. */
  progress: number[]
}

export function introMoment(
  pages: readonly number[],
  {
    startedAt,
    endsAt,
    countMs = INTRO_COUNT_MS,
  }: { startedAt: number; endsAt: number; countMs?: number },
  now: number,
): IntroMoment {
  const total: number = pages.reduce((sum, page) => sum + page, 0)
  const room: number = endsAt - countMs - startedAt
  if (now >= endsAt - countMs || room <= 0) return { page: undefined, progress: pages.map(() => 1) }

  // In the time of the pages: what the server gives can be shorter or longer
  let left: number = Math.max(0, ((now - startedAt) / room) * total)
  const progress: number[] = pages.map((page) => {
    const share: number = Math.min(1, left / page)
    left = Math.max(0, left - page)
    return share
  })
  return { page: progress.findIndex((share) => share < 1) + 1 || pages.length, progress }
}
