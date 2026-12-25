<script lang="ts">
  /** A team in Game info: its name, how many they are, and their heads as far as you may know them. */
  import unknown from "$lib/design/art/portrait-neutral.svg"
  import { type Character, CHARACTERS } from "$lib/design/characters"

  export let team: "liberal" | "fascist"
  export let count: number
  /** Those you may know. The others are unknown heads. */
  export let characters: Character[] = []

  $: heads = Array.from({ length: count }, (_: unknown, index: number) => characters[index])
</script>

<div
  aria-label="{count} {team}s"
  class="panel team"
  class:blue={team === "liberal"}
  class:red={team === "fascist"}
  role="img"
>
  <b class="word">{team}</b>
  {count}
  <span class="heads">
    {#each heads as character}
      <span>
        <span class="coin">
          <img alt="" src={character === undefined ? unknown : CHARACTERS[character].portrait} />
        </span>
      </span>
    {/each}
  </span>
</div>
