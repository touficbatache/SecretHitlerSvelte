<script lang="ts">
  import Card from "$lib/design/Card.svelte"
  import Group from "$lib/design/gallery/Group.svelte"
  import Tile from "$lib/design/gallery/Tile.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import Logo from "$lib/design/Logo.svelte"
  import Seat from "$lib/design/Seat.svelte"
</script>

<Group name="Backgrounds">
  <Tile id="background-quilt" isWide>
    <Variant name={["phone", "warm light in CSS"]}>
      <div class="quilt screen"><Logo width={150} /></div>
    </Variant>
    <Variant name="desktop"><div class="quilt screen desktop"><Logo width={150} /></div></Variant>
  </Tile>

  <!-- It takes the whole window: each one has its own -->
  <Tile id="loading-screen" isWide>
    <Variant name="phone">
      <iframe class="screen tall" loading="lazy" src="/design/loading" title="Loading, phone" />
    </Variant>
    <Variant name="desktop">
      <iframe
        class="screen desktop"
        loading="lazy"
        src="/design/loading"
        title="Loading, desktop"
      />
    </Variant>
  </Tile>

  <Tile id="background-dimmer" isWide>
    <Variant name="behind a window">
      <div class="quilt screen low">
        <Seat name="phishman" plate="President" /><Seat name="seif" />
        <div class="veil" />
      </div>
    </Variant>
    <Variant name="behind the cards you draw">
      <div class="quilt screen low">
        <Seat name="phishman" plate="President" /><Seat name="seif" />
        <div class="veil light" />
        <span class="over"><Card kind="policy-liberal" width="60px" /></span>
      </div>
    </Variant>
  </Tile>

  <Tile id="background-rays" isWide>
    <Variant name={["blue", "phone"]}><div class="rays blue screen phone" /></Variant>
    <Variant name="red"><div class="rays red screen phone" /></Variant>
    {#each ["blue", "red"] as colour}
      <Variant name="desktop"><div class="rays wide {colour} computer" /></Variant>
    {/each}
  </Tile>
</Group>

<style>
  .screen {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 20px;
    width: 280px;
    max-width: 100%;
    height: 500px;
  }

  /* The 390 x 844 of the mockup, in 280 */
  .phone {
    --q: 0.72px;
    --z: 0.72px;
    height: 606px;
  }

  /* A computer's 1440 x 900, in 560 */
  .computer {
    --q: 0.58px;
    --z: 0.58px;
    width: 560px;
    max-width: 100%;
    aspect-ratio: 1440/900;
  }

  .desktop {
    width: 640px;
    height: 400px;
  }

  .tall {
    height: 560px;
  }

  iframe {
    border: 0;
  }

  .low {
    position: relative;
    height: 200px;
  }

  .over {
    position: absolute;
    z-index: 2;
  }
</style>
