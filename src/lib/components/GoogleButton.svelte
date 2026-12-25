<script lang="ts">
  import type { PlayfulButtonColors } from "$lib/buttons"
  import PlayfulButton from "$lib/components/PlayfulButton.svelte"

  // Opens a Google window: its click has to do so at once, or the browser blocks the window. It
  // stays usable meanwhile, because the browser may never say that the window was closed.

  export let colors: PlayfulButtonColors | undefined = undefined
  export let enabled: boolean = true
</script>

<!-- The longest label, with its icon, needs most of the width of a small phone -->
<PlayfulButton
  {colors}
  {enabled}
  extraClasses="w-full !px-2 max-[359px]:!text-base"
  icon="fa:google"
  on:click
  size="small"
  type="button"
>
  <slot />
</PlayfulButton>
