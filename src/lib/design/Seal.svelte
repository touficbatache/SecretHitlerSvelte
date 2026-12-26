<script lang="ts">
  /** The thick seal of a player to pick. The other seals are in Seat.svelte. */
  import badge from "$lib/design/art/badge-reconnecting.svg"
  import unknown from "$lib/design/art/portrait-neutral.svg"
  import { type Character, CHARACTERS, teamOf } from "$lib/design/characters"

  /** Left out when the player who looks may not know who it is: an unknown head. */
  export let character: Character | undefined = undefined
  /** "flat" when somebody else picks. */
  export let look: "raised" | "picked" | "flat" | "blocked" = "raised"
  export let isReconnecting: boolean = false
  /** The player who looks: the whole frame takes the colour of their team. */
  export let isSelf: boolean = false
  /** Its width, in pixels. In the bar, the screen gives it. */
  export let size: number | undefined = undefined
  let classes: string = ""
  export { classes as class }

  $: known =
    character === undefined ? "" : teamOf(character) === "liberal" ? "known-blue" : "known-red"
</script>

<span
  class="seal {look} {known} {classes}"
  class:own={isSelf}
  style={size === undefined ? undefined : `--s: ${size}px`}
>
  <img alt="" src={character === undefined ? unknown : CHARACTERS[character].portrait} />
  {#if isReconnecting}<img alt="" class="lost" src={badge} />{/if}
</span>
