import type {
  GameData,
  GameDataPolicies,
  GameType,
  GameVisibility,
  PendingTransition,
  Policy,
  PresidentialPower,
} from "$lib/game_data"
import type { GameStatus, GameSubStatus } from "$lib/phase"
import type { Player, PlayerMembership, PlayerRole, Vote } from "$lib/player"
import type { AllowedReactions } from "$lib/reactions"

/** Who is connected, by player id. Players who never opened the game are absent. */
export type Connections = { readonly [playerId: string]: boolean }

/**
 * One player's view of a game, as the server stores it (player-views.ts in SecretHitlerFirebase).
 * The database doesn't store empty values, so everything that can be empty can be absent.
 */
export interface StoredView {
  /** Raised by 1 with every change the server makes to the game. */
  rev?: number
  /** Where the game is once it's archived (see archive.ts). Missing from an older server's views. */
  key?: string
  /** When the game ended. Only in the archive, and only if it was finished. */
  endedAt?: number
  ownerId: string
  visibility: GameVisibility
  status: GameStatus
  subStatus?: GameSubStatus
  gameType?: GameType
  startedAt?: number
  settings?: GameData["settings"]
  pendingTransition?: PendingTransition
  presidentialPower?: PresidentialPower
  specialElectionPlayer?: string
  players: StoredPlayer[]
  pictures?: string[]
  /** Once the game is over, and only if someone pressed "Play again". */
  nextGameCode?: string
  electionTracker?: number
  lastSuccessfulPresidentId?: string
  lastSuccessfulChancellorId?: string
  policies?: {
    board?: GameDataPolicies["board"]
    drawPileCount?: number
    discardPileCount?: number
  }
  currentSession?: {
    presidentId?: string
    chancellorId?: string
    /** Who has voted: how is in `votes`, once everyone has. */
    voted?: { [playerId: string]: true }
    votes?: { [playerId: string]: boolean }
    hasSucceeded?: boolean
    isVetoRefused?: boolean
    beingInvestigatedPlayerId?: string
    enactedPolicy?: Policy
    executedPlayerId?: string
  }
  /** Which reactions this player may send now. An older server doesn't say it: none. */
  canReact?: AllowedReactions
  /** This player's own vote, while the vote is open. */
  ownVote?: boolean
  /** The policies in front of this player, separated by commas. */
  hand?: string
}

interface StoredPlayer {
  id: string
  name: string
  isExecuted?: boolean
  isInvestigated?: boolean
  /** With the picture, only for the players whose role this player knows. */
  role?: PlayerRole
  assetReference?: string
  membership?: PlayerMembership
}

/** What the archive has for the players of a lobby that was closed by itself. */
export interface ClosedLobby {
  status: "deleted"
  reason: "inactive"
}

export function isClosedLobby(archived: StoredView | ClosedLobby): archived is ClosedLobby {
  return archived.status === "deleted"
}

/**
 * The game as the screens use it, from what the server lets the player `userId` see.
 *
 * Spectators have no `userId`: nobody at the table is them. They can't read who is connected
 * either: without `connections`, nobody is shown as offline. Nor is anybody in an archived game.
 */
export function gameDataFromView(
  view: StoredView,
  connections: Connections | undefined,
  userId: string | undefined,
  place: GameData["place"] = "live",
): GameData {
  const session: NonNullable<StoredView["currentSession"]> = view.currentSession ?? {}
  const { lastSuccessfulPresidentId, lastSuccessfulChancellorId } = view

  function voteOf(playerId: string): Vote | undefined {
    const vote: boolean | undefined =
      session.votes?.[playerId] ?? (playerId === userId ? view.ownVote : undefined)
    return vote ?? (session.voted?.[playerId] ? "secret" : undefined)
  }

  const all: Player[] = view.players.map((player) => ({
    id: player.id,
    assetReference: player.assetReference,
    name: player.name,
    role: player.role,
    membership: player.membership,
    self: player.id === userId,
    isConnected: connections === undefined || (connections[player.id] ?? false),
    isExecuted: player.isExecuted ?? false,
    isInvestigated: player.isInvestigated ?? false,
    isPresident: player.id === session.presidentId,
    isChancellor: player.id === session.chancellorId,
    isPreviousChancellor: player.id === lastSuccessfulChancellorId,
    vote: () => voteOf(player.id),
  }))
  const selfIndex: number = all.findIndex((player) => player.self)
  const self: Player | undefined = all[selfIndex]
  // In their order around the table, starting after this player. For a spectator, whose index is
  // -1, that's everyone.
  const others: Player[] = [...all.slice(selfIndex + 1), ...all.slice(0, Math.max(selfIndex, 0))]
  const alive: Player[] = all.filter((player) => !player.isExecuted)

  return {
    canReact: place === "live" ? view.canReact : undefined,
    connected: connections ?? {},
    currentSession: {
      presidentId: session.presidentId,
      president: () => all.find((player) => player.isPresident),
      chancellorId: session.chancellorId,
      chancellor: () => all.find((player) => player.isChancellor),
      hand: view.hand?.split(","),
      votes: session.votes,
      hasSucceeded: session.hasSucceeded,
      beingInvestigatedPlayerId: session.beingInvestigatedPlayerId,
      enactedPolicy: session.enactedPolicy,
      executedPlayerId: session.executedPlayerId,
      isVetoRefused: session.isVetoRefused,
    },
    electionTracker: view.electionTracker ?? 0,
    endedAt: view.endedAt,
    gameType: view.gameType,
    isOwner: view.ownerId === userId,
    key: view.key,
    nextGameCode: view.nextGameCode,
    pendingTransition: view.pendingTransition,
    pictures: view.pictures ?? [],
    place,
    players: {
      self,
      all,
      others,
      owner: all.find((player) => player.id === view.ownerId),
      fascists: all.filter((player) => player.membership === "fascist"),
      liberals: all.filter((player) => player.membership === "liberal"),
      alive: () => alive,
      // Same rules as the server (rules.ts in SecretHitlerFirebase): the last elected President
      // and Chancellor are term-limited, except that with 5 or fewer players alive only the last
      // elected Chancellor is.
      eligibleForChancellor: () =>
        alive.filter(
          (player) =>
            !player.isPresident &&
            !player.isPreviousChancellor &&
            !(alive.length > 5 && player.id === lastSuccessfulPresidentId),
        ),
      visibleRolePlayerIds: () =>
        all.filter((player) => player.role !== undefined).map((player) => player.id),
    },
    policies: {
      board: view.policies?.board,
      drawPileCount: view.policies?.drawPileCount ?? 0,
      discardPileCount: view.policies?.discardPileCount ?? 0,
    },
    presidentialPower: view.presidentialPower,
    rev: view.rev ?? 0,
    settings: view.settings,
    startedAt: view.startedAt,
    visibility: view.visibility === "public" ? "public" : "private",
    status: view.status,
    specialElectionPlayer: view.specialElectionPlayer,
    subStatus: view.subStatus,
  }
}
