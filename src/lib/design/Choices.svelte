<script lang="ts">
  /**
   * The players the President picks from, in rows of five. Those who can't be picked stay there, and
   * say why. For the other players, the same list with nothing to press.
   */
  import { fitNames } from "$lib/design/fit_names"
  import { type Candidate, OBSTACLE_LOOKS, type PickReason, PICKS } from "$lib/design/picking"
  import Seal from "$lib/design/Seal.svelte"

  export let reason: PickReason
  export let players: readonly Candidate[]
  /** The id of the picked player. */
  export let picked: string | undefined = undefined
  /** This is the President's screen. */
  export let canPick: boolean = true
  /** The move is on its way: the pick can't change. */
  export let disabled: boolean = false
  /** The id of the text that says what to pick. */
  export let labelledBy: string | undefined = undefined

  let group: HTMLElement
  let visited: string | undefined

  // One stop for the Tab key: the player last visited, then the picked one, or the first possible
  $: tabStop =
    visited ?? picked ?? (players.find((player) => player.obstacle === undefined) ?? players[0])?.id

  function pick(player: Candidate) {
    if (!disabled && player.obstacle === undefined) picked = player.id
  }

  /** The arrows visit everyone, so that a screen reader says why a player can't be picked. */
  function onKeydown(event: KeyboardEvent, index: number) {
    const step: number | undefined = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    }[event.key]
    if (step === undefined || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    const next: number = (index + step + players.length) % players.length
    group.querySelectorAll<HTMLElement>(".choice")[next].focus()
    visited = players[next].id
    pick(players[next])
  }

  function onFocusOut(event: FocusEvent) {
    if (!group.contains(event.relatedTarget as Node | null)) visited = undefined
  }

  /** What the picture and the label show, in words. */
  function details(player: Candidate): string {
    const obstacle: string =
      player.obstacle === undefined ? "" : `, ${player.obstacle.toLowerCase()}`
    return obstacle + (player.isReconnecting ? ", reconnecting" : "")
  }
</script>

{#if canPick}
  <div
    aria-disabled={disabled}
    aria-labelledby={labelledBy}
    bind:this={group}
    class="choices"
    on:focusout={onFocusOut}
    role="radiogroup"
    use:fitNames={players}
  >
    {#each players as player, index (player.id)}
      <button
        aria-checked={player.id === picked}
        aria-disabled={player.obstacle !== undefined}
        aria-label={player.name + details(player)}
        class="choice"
        class:no={player.obstacle !== undefined}
        on:click={() => pick(player)}
        on:keydown={(event) => onKeydown(event, index)}
        role="radio"
        tabindex={player.id === tabStop ? 0 : -1}
        type="button"
      >
        <Seal
          character={player.character}
          isReconnecting={player.isReconnecting}
          look={player.obstacle !== undefined
            ? "blocked"
            : player.id === picked
            ? "picked"
            : "raised"}
        />
        {#if player.obstacle !== undefined}
          <span class="tag {OBSTACLE_LOOKS[player.obstacle]}">{player.obstacle.toUpperCase()}</span>
        {:else if player.id === picked}
          <span class="tag {PICKS[reason].tagLook}">{PICKS[reason].tag}</span>
        {/if}
        <span class="name ts" dir="auto">{player.name}</span>
      </button>
    {/each}
  </div>
{:else}
  <!-- Safari doesn't call a list without bullets a list -->
  <ul class="choices" role="list" use:fitNames={players}>
    {#each players as player (player.id)}
      <li class="choice" class:no={player.obstacle !== undefined}>
        <Seal
          character={player.character}
          isReconnecting={player.isReconnecting}
          isSelf={player.isSelf}
          look={player.obstacle === undefined ? "flat" : "blocked"}
        />
        {#if player.obstacle !== undefined}
          <span aria-hidden="true" class="tag {OBSTACLE_LOOKS[player.obstacle]}"
            >{player.obstacle.toUpperCase()}</span
          >
        {/if}
        <span class="name ts" class:me={player.isSelf} dir="auto">{player.name}</span>
        <span class="said">{details(player)}</span>
      </li>
    {/each}
  </ul>
{/if}
