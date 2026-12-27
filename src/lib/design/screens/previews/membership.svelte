<script lang="ts">
  /** The President sees the card of the player they investigated. ?team=liberal */
  import { page } from "$app/stores"
  import Membership from "$lib/design/screens/Membership.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import { somebody } from "$lib/design/screens/previews/players"
</script>

<Membership
  membership={$page.url.searchParams.get("team") === "liberal" ? "liberal" : "fascist"}
  name="vivi"
  on:done={() => openPreview("all")}
  president={somebody("rim", "liberal_6", { isPresident: true, self: true })}
/>
