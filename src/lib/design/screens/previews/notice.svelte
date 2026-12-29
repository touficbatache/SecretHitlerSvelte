<script lang="ts">
  /**
   * What takes the place of a game: /design/notice asks whether to leave the current game,
   * ?failed (or ?failed=next, ?failed=long) couldn't join one, and ?nothing (or ?nothing=game, ?nothing=watch) has none to show.
   */
  import type { ComponentProps } from "svelte"

  import Notice from "$lib/design/screens/Notice.svelte"
  import { openPreview } from "$lib/design/screens/previews/open"

  const asked: URLSearchParams = new URLSearchParams(window.location.search)

  const NOTHING: Record<string, [string, string?]> = {
    game: ["This game can't be opened"],
    watch: ["This game isn't open to spectators"],
  }

  function noticeAsked(): ComponentProps<Notice> {
    if (asked.has("failed")) {
      const isNext: boolean = asked.get("failed") === "next"
      return {
        drawing: "couldnt-join",
        title: isNext ? "Couldn't join the next game:" : "Couldn't join the game:",
        text:
          asked.get("failed") === "long"
            ? "A longer reason from the server, which takes two lines"
            : "The game is full",
        main: "Try again",
        other: "Home",
      }
    }
    if (asked.has("nothing")) {
      const [title, text]: [string, string?] = NOTHING[asked.get("nothing") ?? ""] ?? [
        "This link doesn't lead to a game.",
        "Ask for it again, or for the code.",
      ]
      return { drawing: "nothing-here", title, text, main: "Home" }
    }
    return {
      drawing: "question",
      title: "You're already in a game.",
      text: "Leave your current game for now and join this one?",
      main: "Join",
      other: "Stay",
    }
  }
</script>

<Notice
  {...noticeAsked()}
  on:main={() => openPreview("home")}
  on:other={() => openPreview("home")}
/>
