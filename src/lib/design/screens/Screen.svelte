<script lang="ts">
  /** A page of the new look: the dark quilt from edge to edge, which scrolls if it has to. */
  import "$lib/design/new_look.css"

  /** Puts what it holds in the middle of the page. */
  export let isCentered: boolean = false
</script>

<div class="new-look screen">
  <div class="quilt" class:centered={isCentered}>
    <slot />
  </div>
</div>

<style>
  .screen {
    width: 100%;
    height: 100%;
    overflow: hidden auto;
    background: var(--page);
  }
  .screen > div {
    box-sizing: border-box;
    position: relative;
    min-height: 100%;
  }
  .centered {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 20px;
    padding: 24px;
    text-align: center;
  }
</style>
