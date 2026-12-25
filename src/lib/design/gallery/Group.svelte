<script lang="ts">
  /** One of the groups of the page: its title and its tiles. */
  import type { Group } from "$lib/design/catalogue"
  import { anchor } from "$lib/design/gallery/context"

  export let name: Group
  /** Narrower tiles, for the icons. */
  export let isDense: boolean = false
</script>

<section id={anchor(name)}>
  <h2 class="e ts">{name}</h2>
  <div class="tiles" class:dense={isDense}>
    <slot />
  </div>
</section>

<style>
  section {
    scroll-margin-top: 76px;
  }

  h2 {
    margin: 0 0 18px;
    color: var(--amber);
    font-size: 34px;
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 440px), 1fr));
    grid-auto-flow: dense;
    gap: 16px;
  }

  .dense {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
  }

  @media (max-width: 480px) {
    .dense {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
  }
</style>
