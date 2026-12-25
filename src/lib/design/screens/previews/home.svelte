<script lang="ts">
  import Home from "$lib/design/screens/Home.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"

  let name: string = "vivi"
  let savedName: string = "vivi"
  let isStreamer: boolean = false
</script>

<Home
  bind:name
  isSavingName={false}
  isSavingStreamer={false}
  {isStreamer}
  nameError=""
  on:choose={({ detail }) => openPreview(detail)}
  on:create={() => openPreview("create")}
  on:join={() => openPreview("join")}
  on:save={() => (savedName = name)}
  on:toggleStreamer={() => (isStreamer = !isStreamer)}
  {savedName}
/>
