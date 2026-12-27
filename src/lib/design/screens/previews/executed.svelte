<script lang="ts">
  import Executed from "$lib/design/screens/Executed.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
</script>

<Executed name="rim" on:close={() => openPreview("all")} on:leave={() => openPreview("home")} />
