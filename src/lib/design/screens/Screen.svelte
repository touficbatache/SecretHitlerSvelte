<script lang="ts">
  /**
   * A page of the new look: the dark quilt from edge to edge, and what it holds, which scrolls over it if it
   * has to. The quilt is on what scrolls, not on what is in it: that way, it stays where it is.
   */
  import "$lib/design/new_look.css"

  /** Puts what it holds in the middle of the page. */
  export let isCentered: boolean = false
</script>

<div class="new-look screen">
  <div class="quilt scroller">
    <div class="page" class:centered={isCentered}>
      <slot />
    </div>
  </div>
</div>

<style>
  .screen {
    width: 100%;
    height: 100%;
  }
  .scroller {
    height: 100%;
    overflow: hidden auto;
  }
  .page {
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
