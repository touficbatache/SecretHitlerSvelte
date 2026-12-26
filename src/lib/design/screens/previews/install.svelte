<script lang="ts">
  /** /design/install: what "Install app" opens on an iPhone. */
  import InstallSteps from "$lib/design/screens/InstallSteps.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
  import Screen from "$lib/design/screens/Screen.svelte"
</script>

<Screen />
<InstallSteps on:close={() => openPreview("home")} />
