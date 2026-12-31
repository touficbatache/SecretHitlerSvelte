import { onDestroy } from "svelte"
import { readable } from "svelte/store"

import type { GameData } from "$lib/game_data"
import type { Player } from "$lib/player"
import {
  REACTION_MS,
  type Reactions,
  REACTIONS,
  type ReactionStage,
  reactionStage,
} from "$lib/reactions"

const ROUND_MS: number = 5000

/**
 * Made-up reactions for the previews: with ?react, two players react, then everybody at once, again and
 * again. ?react=all: only everybody at once. ?react=ann:liar: only ann, always the same one. This player's own work everywhere, without a server.
 */
export function previewReactions(game: GameData, query: URLSearchParams): Reactions {
  const ownId: string = game.players.self?.id ?? ""
  const stage: ReactionStage = reactionStage(() => ownId)
  const timers: ReturnType<typeof setTimeout>[] = []
  const others: Player[] = game.players.others.filter((player) => !player.isExecuted)

  function say(index: number, reaction: number) {
    const player: Player | undefined = others[index]
    if (player !== undefined) stage.show(player.id, REACTIONS[reaction % REACTIONS.length].name)
  }

  const [onlyPlayer, onlyReaction]: string[] = (query.get("react") ?? "").split(":")

  function playOnlyOne() {
    const index: number = others.findIndex(({ name }) => name === onlyPlayer)
    say(
      index,
      REACTIONS.findIndex(({ name }) => name === onlyReaction),
    )
    timers.push(setTimeout(playOnlyOne, REACTION_MS + 700))
  }

  function play() {
    const isAll: boolean = query.get("react") === "all"
    if (!isAll) {
      say(2, 1)
      timers.push(setTimeout(() => say(0, 3), 800))
    }
    const everybody: () => void = () => others.forEach((_, index) => say(index, index + 2))
    timers.push(setTimeout(everybody, isAll ? 0 : ROUND_MS))
    timers.push(setTimeout(play, isAll ? ROUND_MS : 2 * ROUND_MS))
  }
  if (onlyReaction !== undefined) playOnlyOne()
  else if (query.has("react")) play()

  onDestroy(() => {
    timers.forEach(clearTimeout)
    stage.remove()
  })

  return {
    shown: stage.shown,
    isOnline: readable(!query.has("noConnection")),
    send: (name) => stage.show(ownId, name),
  }
}
