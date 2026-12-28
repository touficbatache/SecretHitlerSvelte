<script lang="ts">
  import straightLogo from "$lib/design/art/logo-straight.svg"
  import logo from "$lib/design/art/logo.svg"

  /** In pixels. Never wider than its parent. */
  export let width: number = 284
  /** The one that isn't slanted. Ready, but no screen has it yet. */
  export let isStraight: boolean = false
</script>

<img
  alt="Secret Hitler"
  height="308"
  src={isStraight ? straightLogo : logo}
  style="width: {width}px"
  width="438"
/>

<style>
  img {
    height: auto;
    max-width: 100%;
  }
</style>
