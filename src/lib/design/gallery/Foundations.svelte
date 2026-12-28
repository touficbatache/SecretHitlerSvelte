<script lang="ts">
  import { fitName } from "$lib/design/fit_names"
  import Group from "$lib/design/gallery/Group.svelte"
  import Movements from "$lib/design/gallery/Movements.svelte"
  import Swatches from "$lib/design/gallery/Swatches.svelte"
  import Tile from "$lib/design/gallery/Tile.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import Logo from "$lib/design/Logo.svelte"

  const LETTERS: string =
    "Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm Nn Oo Pp Qq Rr Ss Tt Uu Vv Ww Xx Yy Zz"
  const OTHER_NAMES: string = "Ελένη Дмитрий سيف 太郎"
</script>

<Group name="Foundations">
  <Tile id="logo" isWide on="quilt">
    <Variant name="large (home)"><Logo /></Variant>
    <Variant name="small (sign-in)"><Logo width={160} /></Variant>
    <Variant name="straight, kept for later"><Logo isStraight /></Variant>
  </Tile>

  <Tile id="app-icon">
    <Variant name="browser tab, 128 px"><img alt="" src="/favicon.png" width="32" /></Variant>
    <Variant name="phone home screen, 192 px">
      <img alt="" class="app" src="/icons/Icon-192.png" width="64" />
    </Variant>
    <Variant name="installed app, 512 px">
      <img alt="" class="app" src="/icons/Icon-512.png" width="96" />
    </Variant>
  </Tile>

  <Tile id="font-fraktur">
    <Variant isWide name="black weight, the only one">
      <p class="e large">Secret Hitler 0123456789</p>
      <p class="e letters">{LETTERS}</p>
    </Variant>
    <Variant isWide name="fallback font for nicknames in other alphabets">
      <p class="e letters">{OTHER_NAMES}</p>
    </Variant>
  </Tile>

  <Tile id="font-futura">
    <Variant isWide name="heavy weight, the only one">
      <p class="large">Secret Hitler 0123456789</p>
      <p class="letters">{LETTERS}</p>
    </Variant>
    <Variant isWide name="fallback font for nicknames in other alphabets">
      <p class="letters">{OTHER_NAMES}</p>
    </Variant>
  </Tile>

  <Tile id="text-styles" isWide>
    <Variant name="window title"
      ><span class="e ts" style="font-size: 34px">Game info</span></Variant
    >
    <Variant name="large role name"
      ><span class="e ts" style="font-size: 46px">Hitler</span></Variant
    >
    <Variant name="gold and cream heading">
      <p class="status e ts"><b>The President</b> is choosing their Chancellor</p>
    </Variant>
    <Variant name="label"><span class="ts" style="font-size: 17px">Your nickname</span></Variant>
    <Variant name="body text"><span>Choose 1 policy to discard</span></Variant>
    <Variant name="small muted note">
      <span class="muted" style="font-size: 14px">Min. required: 5/10 players</span>
    </Variant>
    <Variant name="error message">
      <span class="error">Error: Couldn't save your nickname. Try again.</span>
    </Variant>
    <Variant name="player name, shrunk to fit">
      <span class="names">
        {#each ["seif", "loyloiloy", "wwwwwwwwww"] as name}
          <span><span class="name ts" use:fitName={name}>{name}</span></span>
        {/each}
      </span>
    </Variant>
    <Variant name="link: normal, hover, keyboard focus, disabled">
      <span class="links">
        <a class="link" href="#foundations">Read the official rules</a>
        <span class="link hovered">About this game</span>
        <span class="link focused">Forgot password?</span>
        <button class="link" disabled>I'm not playing it any more</button>
      </span>
    </Variant>
    <Variant name="light text with dark shadow">
      <span class="on-blue ts">Five liberal policies were enacted</span>
    </Variant>
    <Variant name="dark text on cream"><span class="on-cream">Copy</span></Variant>
    <Variant isWide name="long reading text with section titles">
      <div class="reading">
        <h3>How to win</h3>
        <p>Liberals win when their board is filled, meaning 5 liberal policies are enacted.</p>
        <p>Fascists win when their board is filled, meaning 6 fascist policies are enacted.</p>
        <h3>Election tracker</h3>
        <p>Each time a government is voted down, the tracker moves one step.</p>
      </div>
    </Variant>
  </Tile>

  <Tile id="colour-black"><Swatches of="colour-black" /></Tile>
  <Tile id="colour-cream"><Swatches of="colour-cream" /></Tile>
  <Tile id="colour-grey"><Swatches of="colour-grey" /></Tile>
  <Tile id="colour-gold"><Swatches of="colour-gold" /></Tile>
  <Tile id="colour-liberal"><Swatches of="colour-liberal" /></Tile>
  <Tile id="colour-fascist"><Swatches of="colour-fascist" /></Tile>
  <Tile id="colour-green"><Swatches of="colour-green" /></Tile>

  <Tile id="movements" isWide><Movements /></Tile>
</Group>

<style>
  .app {
    border-radius: 22%;
  }

  .large {
    font-size: 25px;
    text-align: center;
  }

  .letters {
    font-size: 17px;
    line-height: 1.5;
    text-align: center;
  }

  .names {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .links {
    display: grid;
    justify-items: center;
    gap: 12px;
  }

  .on-blue {
    padding: 8px 12px;
    background: var(--blue2);
    font-size: 18px;
  }

  .on-cream {
    padding: 8px 12px;
    background: var(--cream);
    color: var(--black);
  }

  .reading {
    max-width: 620px;
    margin: 0 auto;
  }
</style>
