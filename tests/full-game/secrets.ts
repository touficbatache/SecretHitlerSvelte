import type { Page, Request, Response, WebSocket } from "@playwright/test"

/**
 * What a player's page received from the servers, to check that none of it is a secret of the
 * game. Hiding a secret on the screen isn't enough: anyone can read what their browser receives.
 */
export interface Traffic {
  /** The database's messages, as JSON. */
  readonly database: string[]
  readonly api: ApiAnswer[]
}

export interface ApiAnswer {
  /** The end of the address, like "action" or "advance". */
  endpoint: string
  /** The move the page asked for, if it was one. */
  move?: { type: string; targetId?: string }
  status: number
  body: string
}

export interface PlayerSecret {
  id: string
  name: string
  role: "liberal" | "fascist" | "hitler"
}

/** Records what a page receives. To call before it opens the app. */
export function recordTraffic(page: Page): Traffic {
  const traffic: Traffic = { database: [], api: [] }

  page.on("websocket", (socket: WebSocket) => {
    const read: (frame: string) => string | undefined = messageReader()
    socket.on("framereceived", ({ payload }) => {
      const message: string | undefined = read(payload.toString())
      if (message !== undefined) traffic.database.push(message)
    })
  })

  page.on("response", async (response: Response) => {
    const request: Request = response.request()
    const [, endpoint] = new URL(response.url()).pathname.split("/api/")
    if (request.method() !== "POST" || endpoint === undefined) return
    // The answer can't be read any more if the page has gone: the app didn't read it either
    const body: string | undefined = await response.text().catch(() => undefined)
    if (body === undefined) return
    const move: ApiAnswer["move"] = request.postDataJSON()?.action
    traffic.api.push({ endpoint, move, status: response.status(), body })
  })

  return traffic
}

/**
 * Puts the database's messages back together: a long one is sent as a number of parts, then the
 * parts.
 */
function messageReader(): (frame: string) => string | undefined {
  let partsLeft: number = 0
  let message: string = ""
  return (frame) => {
    if (partsLeft === 0) {
      if (!/^\d{1,6}$/.test(frame)) return frame
      partsLeft = Number(frame)
      message = ""
      return undefined
    }
    message += frame
    partsLeft--
    return partsLeft === 0 ? message : undefined
  }
}

/** Only the server's own copy of the game has these: the policies' order, and past hands. */
const SECRET_KEY: RegExp =
  /"(drawPile|discardPile|presidentPolicies|chancellorPolicies|policyPeekThreePolicies|sessions)"/

/**
 * Everything a player's view may have. A new field is reported until it's added here, once it's
 * sure that it tells no secret.
 */
const VIEW_FIELDS: Record<"view" | "currentSession" | "policies" | "player", string[]> = {
  view: [
    "schema",
    // When the game was created, and its code
    "key",
    "endedAt",
    "rev",
    "ownerId",
    "visibility",
    "status",
    "subStatus",
    "gameType",
    "startedAt",
    "settings",
    "pendingTransition",
    "nextGameCode",
    "players",
    "pictures",
    "policies",
    "executiveActions",
    "electionTracker",
    "currentSession",
    "presidentialPower",
    "lastSuccessfulPresidentId",
    "lastSuccessfulChancellorId",
    "specialElectionPlayer",
    "ownVote",
    "hand",
    "peekedPolicies",
    // Which reactions the player may send. It follows from who is executed and who is in government
    "canReact",
  ],
  currentSession: [
    "presidentId",
    "chancellorId",
    "isSpecialElection",
    "voted",
    "votes",
    "hasSucceeded",
    "isVetoRefused",
    "enactedPolicy",
    "beingInvestigatedPlayerId",
    "executedPlayerId",
  ],
  policies: ["board", "drawPileCount", "discardPileCount"],
  player: ["id", "name", "isExecuted", "isInvestigated", "role", "assetReference", "membership"],
}

/** Everything a player received that they may not know, in words. */
export function findLeaks(
  viewer: PlayerSecret,
  players: PlayerSecret[],
  traffic: Traffic,
): string[] {
  const leaks: Set<string> = new Set()

  // The database sends a view, then only what changes in it: put back together here
  let views: Record<string, any> = {}
  const investigated: Set<string> = new Set()
  for (const text of traffic.database) {
    const key: string | undefined = SECRET_KEY.exec(text)?.[1]
    if (key !== undefined) leaks.add(`the database sent ${key}`)

    for (const { path, value } of changesIn(text)) {
      const [node, code, child] = path
      if (node === "ongoingGames" && child === "connected") continue
      if (node === "users" && code === viewer.id) continue
      // Everybody at the table sees the reactions, and the database's rules check what is in them
      if (node === "reactions") continue
      // A player also reads their own view of the archived game
      if (!["playerViews", "archivedViews"].includes(node) || child !== viewer.id) {
        const owner: string | undefined = players.find((player) => player.id === child)?.name
        leaks.add(`the database sent ${node}${owner === undefined ? "" : ` of ${owner}`}`)
        continue
      }
      views = withValue(views, [code, ...path.slice(3)], value)
      for (const leak of leaksInView(viewer, players, views[code], investigated)) leaks.add(leak)
    }
  }

  for (const answer of traffic.api) {
    const key: string | undefined = SECRET_KEY.exec(answer.body)?.[1]
    if (key !== undefined) leaks.add(`the API sent ${key}`)
    for (const field of secretsInAnswer(answer, investigated)) {
      leaks.add(`${field} in the API's answer to ${answer.move?.type ?? answer.endpoint}`)
    }
  }
  return [...leaks]
}

/**
 * The fields of an answer that the player may not have. A move that worked is only answered with
 * the game's code, and with what a power shows to the President who uses it.
 */
function secretsInAnswer(
  { move, status, body }: ApiAnswer,
  investigated: ReadonlySet<string>,
): string[] {
  if (move === undefined || status >= 400) {
    const secret: RegExp = /"(policies|membership|role|assetReference|hand|votes)"/
    return secret.exec(body)?.slice(1) ?? []
  }
  const allowed: Record<string, RegExp> = { code: /^\d{6}$/ }
  if (move.type === "usePower" && move.targetId === undefined) {
    allowed.policies = /^(liberal|fascist)(,(liberal|fascist)){0,2}$/
  }
  if (move.type === "usePower" && investigated.has(move.targetId as string)) {
    allowed.membership = /^(liberal|fascist)$/
  }
  return Object.entries(JSON.parse(body))
    .filter(([field, value]) => allowed[field]?.test(String(value)) !== true)
    .map(([field]) => field)
}

interface Change {
  path: string[]
  value: any
}

/** The data in one of the database's messages: a value ("d"), or several under a path ("m"). */
function changesIn(text: string): Change[] {
  const { t: type, d: data } = JSON.parse(text)
  if (type !== "d" || (data.a !== "d" && data.a !== "m")) return []
  const path: string[] = data.b.p.split("/").filter(Boolean)
  if (data.a === "d") return [{ path, value: data.b.d }]
  return Object.entries(data.b.d).map(([child, value]) => ({
    path: [...path, ...child.split("/").filter(Boolean)],
    value,
  }))
}

function withValue(tree: any, [key, ...rest]: string[], value: any): any {
  const copy: Record<string, any> = { ...tree }
  copy[key] = rest.length === 0 ? value : withValue(copy[key], rest, value)
  if (copy[key] === null) delete copy[key]
  return copy
}

/**
 * The rules of who may know what, written again here rather than taken from the server.
 *
 * @param investigated the players this one has investigated so far, which this keeps up to date.
 */
function leaksInView(
  viewer: PlayerSecret,
  players: PlayerSecret[],
  view: any,
  investigated: Set<string>,
): string[] {
  if (view == null || view.status === "gameEnded") return []
  const leaks: string[] = []
  const session: any = view.currentSession ?? {}
  const isPresident: boolean = session.presidentId === viewer.id
  const isChancellor: boolean = session.chancellorId === viewer.id
  if (isPresident && session.beingInvestigatedPlayerId !== undefined) {
    investigated.add(session.beingInvestigatedPlayerId)
  }

  const knowsRoles: boolean =
    viewer.role === "fascist" || (viewer.role === "hitler" && players.length <= 6)
  for (const player of Object.values<any>(view.players ?? {})) {
    if (knowsRoles || player.id === viewer.id) continue
    const name: string | undefined = players.find(({ id }) => id === player.id)?.name
    if (player.role != null || player.assetReference != null) leaks.push(`the role of ${name}`)
    if (player.membership != null && !investigated.has(player.id)) leaks.push(`the team of ${name}`)
  }
  // Every game's pictures are listed, in an order that must not follow the players'
  const pictures: string[] = Object.values(view.pictures ?? {})
  if (pictures.join() !== [...pictures].sort().join()) leaks.push("the order of the pictures")

  // The Chancellor only gets 2 cards: a third one is what the President discarded
  const maxCards: number =
    {
      legislativeSession_presidentDiscardingPolicy: isPresident ? 3 : 0,
      legislativeSession_chancellorDiscardingPolicy: isChancellor ? 2 : 0,
      legislativeSession_chancellorSeekingVeto: isPresident || isChancellor ? 2 : 0,
    }[view.subStatus as string] ?? 0
  const cardCount: number = view.hand?.split(",").length ?? 0
  if (cardCount > maxCards) leaks.push(`a hand of ${cardCount} during ${view.subStatus}`)
  const mayPeek: boolean = isPresident && view.subStatus === "presidentialPower_policyPeek"
  if (view.peekedPolicies != null && !mayPeek) leaks.push("the peeked policies")
  if (session.votes != null && view.subStatus === "election_voting") {
    leaks.push("ballots before the end of the vote")
  }

  const unknown: string[] = [
    ...unknownFields("view", view),
    ...unknownFields("currentSession", view.currentSession),
    ...unknownFields("policies", view.policies),
    ...Object.values(view.players ?? {}).flatMap((player) => unknownFields("player", player)),
  ]
  leaks.push(...unknown.map((field) => `the new field ${field}, see VIEW_FIELDS`))
  return leaks
}

function unknownFields(part: keyof typeof VIEW_FIELDS, value: unknown): string[] {
  return Object.keys(value ?? {}).filter((field) => !VIEW_FIELDS[part].includes(field))
}
