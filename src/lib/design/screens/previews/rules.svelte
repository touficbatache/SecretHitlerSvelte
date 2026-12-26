<script lang="ts">
  /** /design/rules, and ?about for what its last line opens. */
  import { page } from "$app/stores"
  import Rules from "$lib/components/Rules.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"
</script>

<Screen />
<Rules isAbout={$page.url.searchParams.has("about")} open />
