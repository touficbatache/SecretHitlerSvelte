<script lang="ts">
  /** A page that waits: /design/waiting, with ?text=next, reconnect or none. */
  import Waiting from "$lib/design/screens/Waiting.svelte"

  const TEXTS: Record<string, string | undefined> = {
    next: "Joining the next game...",
    reconnect: "You're already in a game\nReconnecting...",
    none: undefined,
  }
  const asked: string | null = new URLSearchParams(window.location.search).get("text")
</script>

<Waiting text={asked === null ? "Joining game..." : TEXTS[asked]} />
