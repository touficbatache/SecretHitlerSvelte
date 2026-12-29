<script context="module" lang="ts">
  /** The frame of each label. */
  export const PLATES: Record<"President" | "Chancellor" | "Last term" | "You", string> = {
    President: "gold",
    Chancellor: "silver",
    "Last term": "grey",
    You: "gold you",
  }
</script>

<script lang="ts">
  /** A player: their seal, what is on it, and their name. Choices.svelte has the players to pick. */
  import badge from "$lib/design/art/badge-reconnecting.svg"
  import laurel from "$lib/design/art/laurel.svg"
  import unknown from "$lib/design/art/portrait-neutral.svg"
  import Card from "$lib/design/Card.svelte"
  import { type Character, CHARACTERS } from "$lib/design/characters"
  import { fitName } from "$lib/design/fit_names"

  export let name: string = ""
  /** A blurred line instead of the name: in the intro, Hitler may see the fascists but not who they are. */
  export let isNameHidden: boolean = false
  /** Left out when this player may not know who it is: an unknown head. */
  export let character: Character | undefined = undefined
  export let colour: "cream" | "blue" | "red" | "grey" = "cream"
  export let plate: "President" | "Chancellor" | "Last term" | "You" | undefined = undefined
  /** Their vote: face down until everybody has voted. */
  export let ballot: "back" | "ja" | "nein" | undefined = undefined
  export let isReconnecting: boolean = false
  export let isExecuted: boolean = false
  /** This is the player who looks at the screen. */
  export let isSelf: boolean = false
  /** Nobody sits here yet. */
  export let isEmpty: boolean = false
  /** The next player to come sits here. */
  export let isNext: boolean = false
  /** Width of the seal, in pixels or as a length of the styles. */
  export let size: number | string = 54

  $: width = typeof size === "number" ? `${size}px` : size
</script>

<div class="seat" style="--s: {width}">
  {#if isEmpty}
    <span class="place" class:next={isNext} />
  {:else}
    <span class="coin {colour}" class:executed={isExecuted} style="--s: {width}">
      <img alt="" src={character === undefined ? unknown : CHARACTERS[character].portrait} />
      {#if plate === "President"}<img alt="" class="laurel" src={laurel} />{/if}
      {#if ballot !== undefined}<Card kind="ballot-{ballot}" width="calc(var(--s) * 0.6)" />{/if}
      {#if isReconnecting}
        <img alt="Reconnecting" class="lost" class:left={ballot !== undefined} src={badge} />
      {/if}
    </span>
    {#if isExecuted}
      <span class="tag dead">EXECUTED</span>
    {:else if plate !== undefined}<span class="tag {PLATES[plate]}">{plate.toUpperCase()}</span
      >{/if}
  {/if}
  {#if isNameHidden}
    <span aria-label="Hidden name" class="hidden-name" role="img" />
  {:else if name !== ""}<span
      class="name ts"
      class:gold={plate === "You"}
      class:me={isSelf && plate !== "You"}
      use:fitName={name}>{name}</span
    >{/if}
</div>
