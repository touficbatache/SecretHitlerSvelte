import { askedPlayers } from "$lib/design/screens/previews/players"
import type { GameData } from "$lib/game_data"
import type { GameSubStatus } from "$lib/phase"
import type { Player, Vote } from "$lib/player"

const NAMES: readonly string[] = [
  "rim",
  "phishman",
  "sambankman",
  "seif",
  "loyloiloy",
  "olivier",
  "vivi",
  "saba",
  "dali",
  "georges",
]

const PICTURES: readonly string[] = [
  "liberal_6",
  "fascist_frog",
  "liberal_1",
  "hitler",
  "liberal_2",
  "liberal_3",
  "fascist_lizard",
  "liberal_4",
  "fascist_snake",
  "liberal_5",
]

/**
 * A made-up game for the previews, set from the address: ?players=7&team=fascist&phase=vote. With
 * ?players=ann:liberal_3,bob:hitler these are the players, "you" first, with their characters (see
 * characters.ts), and ?president=bob is the President. With
 * &offline=phishman,seif these players are away: the game says so after 5 seconds. With &dead, this player
 * was executed. ?fails=2: the governments that failed in a
 * row, the one of the vote included. ?liberal=2&fascist=3: the policies on the boards, and ?draw=9&discard=0
 * those in the piles. ?old: a game from the archive, where nobody is away.
 */
export function previewGame(subStatus: GameSubStatus, query: URLSearchParams): GameData {
  const chosen: ReturnType<typeof askedPlayers> = askedPlayers(query)
  const names: string[] =
    chosen.length > 0
      ? chosen.map(([name]) => name)
      : NAMES.slice(0, Number(query.get("players") ?? 6))
  const count: number = names.length
  const ownPicture: string | undefined = chosen[0]?.[1]
  const isFascist: boolean =
    ownPicture === undefined ? query.get("team") === "fascist" : !ownPicture.startsWith("liberal")
  // Hitler only knows the fascists in the smallest games
  const knowsFascists: boolean = isFascist && (ownPicture !== "hitler" || count <= 6)
  const me: string | null = query.get("me")
  const askedPresident: number = names.indexOf(query.get("president") ?? "")
  const president: number = askedPresident >= 0 ? askedPresident : me === "president" ? 0 : 1
  const offline: string[] = (query.get("offline") ?? (query.has("old") ? "" : "olivier")).split(",")
  const isOver: boolean = subStatus.startsWith("gameEnded")
  const isVote: boolean = subStatus.startsWith("election_voting")
  const pictures: string[] = names.map((_, index) => chosen[index]?.[1] ?? PICTURES[index])
  if (isFascist && ownPicture === undefined) pictures[0] = "fascist_lizard"

  function isExecuted(index: number): boolean {
    return ((count > 6 || isOver) && index === 4) || (index === 0 && query.has("dead"))
  }

  function vote(index: number): Vote | undefined {
    if (!isVote || isExecuted(index)) return undefined
    if (subStatus === "election_votingEnded") return index % 3 !== 1
    if (index === 0) return query.has("voted") ? true : undefined
    return index % 2 === 0 ? "secret" : undefined
  }

  /** ?used: the President has used their power. ?done: the pause that follows. */
  const isPowerUsed: boolean = query.has("used") || query.has("done")
  const isSession: boolean = subStatus.startsWith("legislativeSession")
  const chancellor: number = me === "chancellor" ? 0 : president === 2 ? 1 : 2

  const board: { liberal: number; fascist: number } = {
    liberal: Number(query.get("liberal") ?? 1),
    fascist: Number(query.get("fascist") ?? 2),
  }

  // The policies in this player's hand
  const hand: string[] = ["fascist", "liberal", "fascist"].slice(
    subStatus.startsWith("legislativeSession_president") ? 0 : 1,
  )

  const all: Player[] = names.map(
    (name, index): Player => ({
      id: name,
      name,
      assetReference: pictures[index],
      role: undefined,
      membership: pictures[index].startsWith("liberal") ? "liberal" : "fascist",
      self: index === 0,
      isConnected: !offline.includes(name),
      isExecuted: isExecuted(index),
      isInvestigated: count > 6 && index === 2,
      isPresident: index === president,
      isPreviousPresident: index === 3 && index !== president,
      isChancellor: (isVote || isSession || isOver) && index === chancellor,
      isPreviousChancellor: false,
      vote: () => vote(index),
    }),
  )
  const alive: Player[] = all.filter((player) => !player.isExecuted)

  /** The President and the Chancellor can't react while they choose policies. */
  const isChoosing: boolean =
    isSession &&
    !subStatus.includes("sessionEnded") &&
    (president === 0 || (chancellor === 0 && !isOver))

  return {
    canReact:
      isOver || isChoosing || query.has("old") || query.has("watching")
        ? undefined
        : isExecuted(0)
        ? "executed"
        : "all",
    connected: {},
    currentSession: {
      president: () => all[president],
      presidentId: all[president].id,
      chancellor: () => all.find((player) => player.isChancellor),
      chancellorId: all.find((player) => player.isChancellor)?.id,
      hand,
      votes: undefined,
      hasSucceeded: isVote ? !query.has("fails") : undefined,
      beingInvestigatedPlayerId: isPowerUsed ? names[3] : undefined,
      enactedPolicy:
        subStatus === "legislativeSession_sessionEndedWithPolicyEnactment" ? "liberal" : undefined,
      executedPlayerId: query.has("done") ? names[3] : undefined,
      isVetoRefused: query.has("refused") ? true : undefined,
    },
    electionTracker: Number(query.get("fails") ?? 1),
    endedAt: undefined,
    gameType: undefined,
    isOwner: true,
    key: undefined,
    nextGameCode: undefined,
    // The pause after a vote is as long as in a game, then nobody moves the preview on
    pendingTransition:
      subStatus === "election_votingEnded"
        ? { at: Date.now() + 6000, kind: "nextElection" }
        : undefined,
    pictures,
    place: query.has("old") ? "archived" : "live",
    players: {
      self: all[0],
      all,
      others: all.slice(1),
      owner: all[0],
      fascists: all.filter((player) => player.membership === "fascist"),
      liberals: all.filter((player) => player.membership === "liberal"),
      alive: () => alive,
      eligibleForChancellor: () =>
        alive.filter((player) => !player.isPresident && player.isPreviousPresident !== true),
      visibleRolePlayerIds: () =>
        knowsFascists ? all.filter((p) => p.membership === "fascist").map((p) => p.id) : [],
    },
    policies: {
      board,
      drawPileCount: Number(query.get("draw") ?? 8),
      discardPileCount: Number(query.get("discard") ?? 6),
    },
    presidentialPower: query.has("done") ? "done" : query.has("used") ? "consumed" : undefined,
    rev: 1,
    settings: undefined,
    specialElectionPlayer: query.has("done") ? names[3] : undefined,
    startedAt: undefined,
    visibility: "private",
    status: subStatus.split("_")[0] as GameData["status"],
    subStatus,
  }
}
