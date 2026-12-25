<script lang="ts">
  import { page } from "$app/stores"
  import Home2 from "$lib/design/screens/desktop/HomePoster.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"

  // /design/home2?name=...&error=...&streamer shows the other states
  const asked: URLSearchParams = $page.url.searchParams

  let name: string = asked.get("name") ?? "vivi"
  let savedName: string = asked.get("saved") ?? name
  let isStreamer: boolean = asked.has("streamer")
</script>

<Home2
  bind:name
  isSavingName={false}
  isSavingStreamer={false}
  {isStreamer}
  nameError={asked.get("error") ?? ""}
  on:choose={({ detail }) => openPreview(detail)}
  on:create={() => openPreview("create")}
  on:join={() => openPreview("join")}
  on:save={() => (savedName = name)}
  on:toggleStreamer={() => (isStreamer = !isStreamer)}
  {savedName}
/>
