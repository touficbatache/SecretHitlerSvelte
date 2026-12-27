<script lang="ts">
  /** A secret role. The picture has no words: they are real text, laid over it. */
  import { type Character, CHARACTERS, roleName, teamOf } from "$lib/design/characters"

  export let character: Character
  export let isExecuted: boolean = false
  /** Any CSS length. */
  export let width: string = "79px"
</script>

<div
  aria-label="Secret role: {roleName(character)}{isExecuted ? ', executed' : ''}"
  class="card"
  class:executed={isExecuted}
  class:fascist-role={teamOf(character) === "fascist"}
  role="img"
  style="--w: {width}"
>
  <img alt="" src={CHARACTERS[character].role} />
  <small>Your secret role</small>
  <b>{roleName(character)}</b>
  {#if isExecuted}<span class="tag dead">EXECUTED</span>{/if}
  <slot />
</div>
