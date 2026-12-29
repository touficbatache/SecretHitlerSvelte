<script lang="ts">
  import Group from "$lib/design/gallery/Group.svelte"
  import IconLooks from "$lib/design/gallery/IconLooks.svelte"
  import Tile from "$lib/design/gallery/Tile.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import Icon from "$lib/design/Icon.svelte"
</script>

<Group isDense name="Icons">
  <Tile id="icon-menu"><IconLooks of="icon-menu" /></Tile>
  <Tile id="icon-close"><IconLooks of="icon-close" /></Tile>
  <Tile id="icon-check"><IconLooks of="icon-check" /></Tile>
  <Tile id="icon-list"><IconLooks of="icon-list" /></Tile>
  <Tile id="icon-streamer"><IconLooks of="icon-streamer" /></Tile>
  <Tile id="icon-design"><IconLooks of="icon-design" /></Tile>
  <Tile id="icon-edit"><IconLooks of="icon-edit" /></Tile>
  <Tile id="icon-leave"><IconLooks of="icon-leave" /></Tile>
  <Tile id="icon-info"><IconLooks of="icon-info" /></Tile>
  <Tile id="icon-copy"><IconLooks of="icon-copy" /></Tile>
  <Tile id="icon-link"><IconLooks of="icon-link" /></Tile>
  <Tile id="icon-hourglass"><IconLooks of="icon-hourglass" /></Tile>
  <Tile id="icon-help"><IconLooks of="icon-help" /></Tile>
  <Tile id="icon-install"><IconLooks of="icon-install" /></Tile>
  <Tile id="icon-undo"><IconLooks of="icon-undo" /></Tile>
  <Tile id="icon-back"><IconLooks of="icon-back" /></Tile>
  <Tile id="icon-open"><IconLooks of="icon-open" /></Tile>
  <Tile id="icon-refresh"><IconLooks of="icon-refresh" /></Tile>
  <Tile id="icon-players"><IconLooks of="icon-players" /></Tile>
  <Tile id="icon-watch"><IconLooks of="icon-watch" /></Tile>
  <Tile id="icon-react"><IconLooks of="icon-react" /></Tile>
  <Tile id="icon-hidden"><IconLooks of="icon-hidden" /></Tile>
  <Tile id="icon-public"><IconLooks of="icon-public" /></Tile>
  <Tile id="icon-hide-avatars"><IconLooks of="icon-hide-avatars" /></Tile>
  <Tile id="icon-skip-intro"><IconLooks of="icon-skip-intro" /></Tile>
  <Tile id="icon-warning"><IconLooks of="icon-warning" /></Tile>
  <Tile id="icon-reopen"><IconLooks of="icon-reopen" /></Tile>
  <Tile id="icon-spinner">
    <Variant name="small, in a message">
      <span class="waiting"><Icon name="spinner" size={22} />Reconnecting...</span>
    </Variant>
    <Variant name="large, with a line of text">
      <span class="waiting large ts"><Icon name="spinner" size={52} />Creating game...</span>
    </Variant>
  </Tile>
  <Tile id="icon-account"><IconLooks of="icon-account" /></Tile>
  <Tile id="icon-settings"><IconLooks of="icon-settings" /></Tile>
  <Tile id="google-logo">
    <Variant name="its four colours">
      <span class="logos">
        <i aria-hidden="true" class="google-logo" style="--is: 46px" />
        <i aria-hidden="true" class="google-logo" />
      </span>
    </Variant>
  </Tile>
</Group>

<style>
  .logos {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
  }
</style>
