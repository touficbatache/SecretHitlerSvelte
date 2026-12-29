<script lang="ts">
  /** On a phone, what a window is on a computer: a page over the home page. The quilt doesn't scroll. */
  import "$lib/design/new_look.css"
</script>

<div class="new-look">
  <div class="quilt page"><slot /></div>
</div>

<style>
  .page {
    position: fixed;
    inset: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
</style>
