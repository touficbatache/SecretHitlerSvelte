<script lang="ts">
  import Creating from "$lib/design/screens/Creating.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
</script>

<Creating
  failure="this is only a preview"
  on:back={() => openPreview("home")}
  on:retry={() => openPreview("home")}
/>
