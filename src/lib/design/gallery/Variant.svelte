<script lang="ts">
  /** One look of a piece, or several at once, with their names underneath as in the catalogue. */
  import { getContext } from "svelte"

  import { SHOW_VARIANTS, type ShowVariants } from "$lib/design/gallery/context"

  export let name: string | readonly string[]
  /** Takes the whole width of its tile. */
  export let isWide: boolean = false

  const names: readonly string[] = typeof name === "string" ? [name] : name
  getContext<ShowVariants>(SHOW_VARIANTS)(names)
</script>

<figure class:wide={isWide}>
  <slot />
  <figcaption>{names.join(", ")}</figcaption>
</figure>

<style>
  figure {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    min-width: 0;
    max-width: 100%;
    margin: 0;
  }

  .wide {
    align-items: stretch;
    width: 100%;
  }

  figcaption {
    max-width: 100%;
    color: var(--sand);
    font-size: 12.5px;
    line-height: 1.3;
    text-align: center;
  }

  figure:not(.wide) > figcaption {
    max-width: 210px;
  }
</style>
