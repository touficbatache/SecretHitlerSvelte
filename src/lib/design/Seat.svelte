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
  import { type Character, CHARACTERS } from "$lib/design/characters"
  import { fitName } from "$lib/design/fit_names"
  import Reaction from "$lib/design/Reaction.svelte"
  import TurningCard from "$lib/design/TurningCard.svelte"
  import type { ShownReaction } from "$lib/reactions"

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

  /** What they say, in the place of their coin for as long as it shows. */
  export let reaction: ShownReaction | undefined = undefined
  /** Whether their name comes first, for the players at the top of a phone. */
  export let isNameFirst: boolean = false

  // Worked out once for each reaction: changed later, it would make the movement jump
  let reactionId: number | undefined
  let delay: number = 0
  $: if (reaction?.id !== reactionId) {
    reactionId = reaction?.id
    delay = reaction === undefined ? 0 : Math.min(0, reaction.since - performance.now())
  }

  $: width = typeof size === "number" ? `${size}px` : size
</script>

<div class="seat" class:speaks={reaction !== undefined} style="--s: {width}; --since: {delay}ms">
  {#if isEmpty}
    <span class="place" class:next={isNext} />
  {:else}
    <span
      class="coin {colour}"
      class:away={reaction !== undefined}
      class:executed={isExecuted}
      style="--s: {width}"
    >
      <img alt="" src={character === undefined ? unknown : CHARACTERS[character].portrait} />
      {#if plate === "President"}<img alt="" class="laurel" src={laurel} />{/if}
      {#if ballot !== undefined}<span class="vote"
          ><TurningCard
            isOpen={ballot !== "back"}
            kind="ballot-{ballot}"
            width="calc(var(--s) * 0.6)"
          /></span
        >{/if}
      {#if isReconnecting}
        <img alt="Reconnecting" class="lost" class:left={ballot !== undefined} src={badge} />
      {/if}
    </span>
    {#if isExecuted}
      <span class="tag dead" class:away={reaction !== undefined}>EXECUTED</span>
    {:else if plate !== undefined}<span
        class="tag {PLATES[plate]}"
        class:away={reaction !== undefined}>{plate.toUpperCase()}</span
      >{/if}
  {/if}
  {#if isNameHidden}
    <span aria-label="Hidden name" class="hidden-name" role="img" />
  {:else if name !== ""}<span
      class="name ts"
      class:away={reaction !== undefined && isNameFirst}
      class:gold={plate === "You"}
      class:me={isSelf && plate !== "You"}
      use:fitName={name}>{name}</span
    >{/if}
  {#if reaction !== undefined}
    {#key reaction.id}
      <span class="says" class:first={isNameFirst}>
        <Reaction
          place={isNameFirst ? "row" : "seat"}
          {reaction}
          who={isNameFirst ? name : undefined}
        />
      </span>
    {/key}
  {/if}
</div>

<style>
  /* Over its neighbours: the words can be wider than a seat */
  .speaks {
    z-index: 2;
  }
  /* What the reaction takes the place of */
  .away {
    animation: away 2.3s var(--since) linear both;
  }
  @keyframes away {
    0%,
    100% {
      opacity: 1;
    }
    9%,
    91% {
      opacity: 0;
    }
  }
  /* The drawing and its words go from the name up to what is above the coin (--above), over which they
     may go a little. 1.0185: the drawings are a little higher than wide */
  .says:not(.first) {
    --drawing: min(var(--largest, 70px), (var(--s) + var(--above, 14px) - 4px) / 1.0185);
  }
  .says {
    position: absolute;
    top: calc(var(--s) + var(--under-coin, 3px));
    left: 50%;
    width: 0;
  }
  .says > :global(.reaction) {
    bottom: 0;
  }
  .says.first {
    top: -8px;
  }
  .says.first > :global(.reaction) {
    top: 0;
    bottom: auto;
  }
</style>
