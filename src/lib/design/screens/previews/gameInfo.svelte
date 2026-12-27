<script lang="ts">
  import { page } from "$app/stores"
  import GameInfo from "$lib/design/screens/GameInfo.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"

  const asksToLeave: boolean = $page.url.searchParams.has("leave")
</script>

<Screen />
<GameInfo
  code="443135"
  fascistPictures={["fascist_frog", "hitler"]}
  fascists={2}
  isInfoOpen={!asksToLeave}
  isLeaveAsked={asksToLeave}
  isOwner={!$page.url.searchParams.has("guest")}
  isPublic={$page.url.searchParams.has("public")}
  isStreaming={$page.url.searchParams.has("streamer")}
  liberalPictures={["liberal_1", "liberal_2", "liberal_3", "liberal_6"]}
  liberals={4}
  press={() => undefined}
/>
