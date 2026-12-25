<script lang="ts">
  import logo from "$lib/design/art/logo.svg"

  /** In pixels. Never wider than its parent. */
  export let width: number = 284
</script>

<img alt="Secret Hitler" height="308" src={logo} style="width: {width}px" width="438" />

<style>
  img {
    height: auto;
    max-width: 100%;
  }
</style>
