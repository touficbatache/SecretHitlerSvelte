<script lang="ts">
  import { page } from "$app/stores"
  import Home from "$lib/design/screens/desktop/HomeHand.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"

  let name: string = "vivi"
  let savedName: string = "vivi"
  let isStreamer: boolean = false

  // /design/home1?error: what a nickname that can't be saved looks like
  const nameError: string = $page.url.searchParams.has("error")
    ? "Choose something other than your Google name."
    : ""
</script>

<Home
  bind:name
  isSavingName={false}
  isSavingStreamer={false}
  {isStreamer}
  {nameError}
  on:choose={({ detail }) => openPreview(detail)}
  on:create={() => openPreview("create")}
  on:join={() => openPreview("join")}
  on:save={() => (savedName = name)}
  on:toggleStreamer={() => (isStreamer = !isStreamer)}
  {savedName}
/>
