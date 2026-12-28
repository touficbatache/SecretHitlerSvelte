<script lang="ts">
  /** Join game: /design/join, with ?streamer for a code that isn't shown. */
  import Join from "$lib/design/screens/Join.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"
</script>

<Join
  isCodeHidden={new URLSearchParams(window.location.search).has("streamer")}
  joinable={[
    { code: "443135", facts: ["5 players", "3m ago"] },
    { code: "281906", facts: ["1 player", "12m ago"] },
    { code: "530017", facts: ["7 players", "20m ago"] },
  ]}
  on:back={() => openPreview("home")}
  on:create={() => openPreview("create")}
  watchable={[{ code: "751062", facts: ["8 players", "26m ago"] }]}
/>
