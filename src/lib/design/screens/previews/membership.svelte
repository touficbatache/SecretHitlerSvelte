<script lang="ts">
  /** ?wait: another player's screen. */
  import { page } from "$app/stores"
  import Membership from "$lib/design/screens/Membership.svelte"
  import { somebody } from "$lib/design/screens/previews/players"

  $: isPresident = !$page.url.searchParams.has("wait")
</script>

<Membership
  heading={isPresident ? "You are the President" : undefined}
  isDone={isPresident}
  membership={isPresident ? "fascist" : undefined}
  president={somebody("rim", "liberal_6", { isConnected: isPresident, isPresident: true })}
  team="liberal"
  title={isPresident
    ? "You're seeing phishman's membership card"
    : "The President is seeing phishman's membership card"}
  visibleRolePlayerIds={["rim"]}
/>
