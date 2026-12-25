<script lang="ts">
  /** An icon in each colour it has, large, then at its usual size. Its piece is "icon-" and its name. */
  import { type PieceId, PIECES } from "$lib/design/catalogue"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import Icon, { type IconName } from "$lib/design/Icon.svelte"

  export let of: Extract<PieceId, `icon-${IconName}`>

  const CLASSES: Record<string, string> = {
    cream: "cream",
    gold: "gold",
    "light blue": "blue",
    "light red": "red",
    "light green": "green",
    sand: "sand",
    "dark on cream": "ink",
  }

  $: icon = of.slice("icon-".length) as IconName
  $: colours = PIECES.find((piece) => piece.id === of)?.variants ?? []
</script>

{#each colours as colour}
  <Variant name={colour}>
    <span class={CLASSES[colour]}><Icon name={icon} size={46} /><Icon name={icon} /></span>
  </Variant>
{/each}

<style>
  span {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 4px;
  }

  .cream {
    color: var(--cream);
  }

  .gold {
    color: var(--amber);
  }

  .blue {
    background: var(--blue-in);
    color: var(--blue-ink);
  }

  .red {
    background: var(--red-in);
    color: var(--red-ink);
  }

  .green {
    background: var(--green-in);
    color: var(--green-face);
  }

  .sand {
    color: var(--sand);
  }

  .ink {
    background: var(--cream);
    color: var(--black);
  }
</style>
