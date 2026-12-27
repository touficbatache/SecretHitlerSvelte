<script lang="ts">
  /** The President peeks at the next three policies. ?team=fascist, or ?wait for the others. */
  import { page } from "$app/stores"
  import PolicyMove from "$lib/design/screens/PolicyMove.svelte"
  import { somebody } from "$lib/design/screens/previews/players"
  import type { Player } from "$lib/player"

  $: query = $page.url.searchParams
  $: isPresident = !query.has("wait")

  const rim: Player = somebody("rim", "liberal_6", { self: true })
</script>

<PolicyMove
  cards={isPresident ? ["fascist", "liberal", "fascist"] : ["", "", ""]}
  hasCaptions={isPresident}
  heading={isPresident ? "You are the President" : undefined}
  isSwiped={isPresident}
  president={rim}
  team={query.get("team") === "fascist" ? "fascist" : "liberal"}
  title={isPresident
    ? "Swipe and peek at the next 3 policies"
    : "The President is peeking at the next 3 policies"}
  visibleRolePlayerIds={["rim"]}
>
  <svelte:fragment slot="note">
    {#if isPresident}Remember the policies' order!{/if}
  </svelte:fragment>
  <svelte:fragment slot="actions">
    {#if isPresident}
      <button class="btn green" type="button"><span class="e">Done</span></button>
    {/if}
  </svelte:fragment>
</PolicyMove>
