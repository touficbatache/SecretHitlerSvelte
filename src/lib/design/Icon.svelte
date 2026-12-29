<script context="module" lang="ts">
  export type IconName =
    | "account"
    | "back"
    | "check"
    | "close"
    | "copy"
    | "design"
    | "edit"
    | "help"
    | "hidden"
    | "hide-avatars"
    | "hourglass"
    | "info"
    | "install"
    | "leave"
    | "link"
    | "list"
    | "menu"
    | "open"
    | "players"
    | "public"
    | "react"
    | "refresh"
    | "reopen"
    | "settings"
    | "skip-intro"
    | "spinner"
    | "streamer"
    | "undo"
    | "warning"
    | "watch"
</script>

<script lang="ts">
  /** A line icon in the colour of the text around it. Decorative: what it means is said next to it. */
  export let name: IconName
  /** Width and height, in pixels. */
  export let size: number = 25
</script>

<i aria-hidden="true" class="i i-{name}" style="--is: {size}px" />
