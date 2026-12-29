<script lang="ts">
  /** On a phone, what a window is on a computer: a page over the home page. */
  import "$lib/design/new_look.css"
</script>

<div class="new-look page"><slot /></div>

<style>
  .page {
    position: fixed;
    inset: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
    background: var(--page);
  }
</style>
