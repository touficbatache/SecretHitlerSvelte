<script lang="ts">
  /** Your secret role, at the top of the intro, with your two cards. */
  import Card from "$lib/design/Card.svelte"
  import { type Character, roleName, teamOf } from "$lib/design/characters"
  import RoleCard from "$lib/design/RoleCard.svelte"

  export let character: Character

  $: team = teamOf(character)
</script>

<div class="banner role" class:blue={team === "liberal"} class:red={team === "fascist"}>
  <span class="own-cards">
    <RoleCard {character} width="32px" />
    <Card kind="member-{team}" width="32px" />
  </span>
  {roleName(character)}
</div>
