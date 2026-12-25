<script lang="ts">
  import type { Character } from "$lib/design/characters"
  import DefeatedPanel from "$lib/design/DefeatedPanel.svelte"
  import Group from "$lib/design/gallery/Group.svelte"
  import Tile from "$lib/design/gallery/Tile.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import RoleBanner from "$lib/design/RoleBanner.svelte"

  const ROLES: Character[] = ["liberal_6", "fascist_lizard", "hitler"]

  interface Loser {
    character: Character
    name: string
    isSelf?: boolean
  }

  const FASCISTS: Loser[] = [
    { character: "fascist_lizard", name: "saba" },
    { character: "hitler", name: "rim", isSelf: true },
    { character: "fascist_frog", name: "phishman" },
    { character: "fascist_snake", name: "samba" },
  ]
  const LIBERALS: Loser[] = [
    { character: "liberal_1", name: "dali" },
    { character: "liberal_2", name: "saracroche" },
    { character: "liberal_5", name: "georges" },
    { character: "liberal_3", name: "vivi" },
    { character: "liberal_6", name: "seif" },
    { character: "liberal_4", name: "olivier" },
  ]
  // The widest letters, and other alphabets
  const LONG_NAMES: Loser[] = [
    { character: "liberal_1", name: "wwwwwwwwww" },
    { character: "liberal_2", name: "ggggjjjjyy", isSelf: true },
    { character: "liberal_5", name: "константин" },
    { character: "liberal_3", name: "太郎太郎太郎太郎太郎" },
  ]
</script>

<Group name="Endings">
  <Tile id="win-art" isWide>
    <Variant name="golden dove in its medal (liberals)">
      <div class="rays blue poster">
        <div aria-label="Golden dove" class="win-dove" role="img" />
      </div>
    </Variant>
    <Variant name="frog with the ring in its gold frame (fascists)">
      <div class="rays red poster">
        <div aria-label="Frog in uniform" class="win-reptile" role="img" />
      </div>
    </Variant>
  </Tile>

  <Tile id="team-banner" isWide>
    <Variant name={["Liberals win (blue)", "the reason, underneath"]}>
      <div class="banner blue win w346">Liberals<small>won the game</small></div>
      <p class="ts why">Hitler was executed</p>
    </Variant>
    <Variant name="Fascists win (red)">
      <div class="banner red win w346">Fascists<small>won the game</small></div>
      <p class="ts why">Six fascist policies were enacted</p>
    </Variant>
    <Variant
      isWide
      name="your role at the top of the intro: Liberal, Fascist or Hitler, with your two small cards"
    >
      <div class="roles">
        {#each ROLES as character}<RoleBanner {character} />{/each}
      </div>
    </Variant>
  </Tile>

  <Tile id="defeated-panel" isWide>
    <Variant isWide name="red, 2 to 4 fascists">
      <div class="panels">
        {#each [2, 3, 4] as count}
          <DefeatedPanel players={FASCISTS.slice(0, count)} team="fascist" />
        {/each}
      </div>
    </Variant>
    <Variant isWide name="blue, 3 to 6 liberals on one or two rows">
      <div class="panels pairs">
        {#each [3, 4, 5, 6] as count}
          <DefeatedPanel players={LIBERALS.slice(0, count)} team="liberal" />
        {/each}
      </div>
    </Variant>
    <Variant isWide name="very long names, and other alphabets">
      <div class="panels"><DefeatedPanel players={LONG_NAMES} team="liberal" /></div>
    </Variant>
  </Tile>
</Group>

<style>
  .poster {
    --y: 0.5;
    display: grid;
    place-items: center;
    width: 330px;
    max-width: 100%;
    height: 330px;
  }

  .w346 {
    width: 346px;
    max-width: 100%;
  }

  .roles,
  .panels {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 334px));
    align-items: start;
    justify-content: center;
    gap: 28px 24px;
  }

  .pairs {
    max-width: 700px;
    margin: 0 auto;
    width: 100%;
  }
</style>
