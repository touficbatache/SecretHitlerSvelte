import type { Wins } from "$lib/wins"

export interface Score {
  won: number
  lost: number
}

/** What a player's profile shows, as the server counts it (see its stats.ts). */
export interface PlayerRecord {
  liberal: Score
  /** Hitler's games too. */
  fascist: Score
  hitler: Score
  /** Wins in a row, up to their last game. */
  streak: number
  bestStreak: number
  electedAsHitler: number
  executedHitler: number
  timesExecuted: number
}

/** Another player, and the games they finished with the player signed in. */
export interface Companion {
  id: string
  name: string
  /** What the other player won and lost in all of them. */
  theirs: Score
  /** What both won and lost in the same team. */
  together: Score
  /** What the player signed in won and lost against the other one. */
  against: Score
}

export interface Stats {
  record: PlayerRecord
  players: readonly Companion[]
}

/** With fewer games, a win rate says more about luck than about the player. */
export const ENOUGH_GAMES: number = 5

export function gamesIn({ won, lost }: Score): number {
  return won + lost
}

/** The share of the games that were won, from 0 to 100. Undefined without any game. */
export function winRate(score: Score): number | undefined {
  return gamesIn(score) === 0 ? undefined : Math.round((score.won / gamesIn(score)) * 100)
}

export function allGames({ liberal, fascist }: PlayerRecord): Score {
  return { won: liberal.won + fascist.won, lost: liberal.lost + fascist.lost }
}

export function winsOf({ liberal, fascist }: PlayerRecord): Wins {
  return { liberal: liberal.won, fascist: fascist.won }
}

/** "1 win in 3 games" */
export function scoreText(score: Score): string {
  const games: number = gamesIn(score)
  return `${counted(score.won, "win")} in ${counted(games, "game")}`
}

export function counted(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

/** Best first: by win rate, and between two equal ones by number of games. */
function byScore<T extends { name: string }>(scoreOf: (item: T) => Score): (a: T, b: T) => number {
  const share: (item: T) => number = (item) =>
    scoreOf(item).won / Math.max(1, gamesIn(scoreOf(item)))
  return (a, b) =>
    share(b) - share(a) || gamesIn(scoreOf(b)) - gamesIn(scoreOf(a)) || a.name.localeCompare(b.name)
}

/** One line of the leaderboard. Without an id, it is the player signed in. */
export interface Rank {
  id?: string
  name: string
  score: Score
}

export interface Ranking {
  /** Best first. */
  ranked: Rank[]
  /** Those with too few games, the ones with the most first. */
  others: Rank[]
}

/** The leaderboard of the player signed in, who is in it too. */
export function rankingOf({ record, players }: Stats, ownName: string): Ranking {
  const everyone: Rank[] = players.map(({ id, name, theirs }) => ({ id, name, score: theirs }))
  const hasEnough: (rank: Rank) => boolean = ({ score }) => gamesIn(score) >= ENOUGH_GAMES
  const ranked: Rank[] = everyone.filter(hasEnough)
  const self: Rank = { name: ownName, score: allGames(record) }
  // Alone, there is nobody to compare with
  if (ranked.length > 0) ranked.push(self)
  return {
    ranked: ranked.sort(byScore(({ score }) => score)),
    others: everyone
      .filter((rank) => !hasEnough(rank))
      .sort((a, b) => gamesIn(b.score) - gamesIn(a.score) || a.name.localeCompare(b.name)),
  }
}

export interface Favourites {
  mostPlayed?: Companion
  /** Won the most games in the same team. */
  teammate?: Companion
  /** Beat the player signed in the most often. */
  opponent?: Companion
}

export function favouritesOf(players: readonly Companion[]): Favourites {
  const best: (scoreOf: (player: Companion) => Score) => Companion | undefined = (scoreOf) =>
    players.filter((player) => gamesIn(scoreOf(player)) >= ENOUGH_GAMES).sort(byScore(scoreOf))[0]
  return {
    mostPlayed: [...players].sort(
      (a, b) => gamesIn(b.theirs) - gamesIn(a.theirs) || a.name.localeCompare(b.name),
    )[0],
    teammate: best(({ together }) => together),
    opponent: best(({ against }) => ({ won: against.lost, lost: against.won })),
  }
}
