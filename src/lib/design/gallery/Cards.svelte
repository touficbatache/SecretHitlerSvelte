<script lang="ts">
  import Card from "$lib/design/Card.svelte"
  import { type Character, CHARACTERS } from "$lib/design/characters"
  import { CHARACTER_NAMES } from "$lib/design/gallery/character_names"
  import Group from "$lib/design/gallery/Group.svelte"
  import Tile from "$lib/design/gallery/Tile.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import Pile from "$lib/design/Pile.svelte"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import Seat from "$lib/design/Seat.svelte"

  const characters: Character[] = Object.keys(CHARACTERS) as Character[]

  let vote: "ja" | "nein" | undefined
  let drawCount: number = 8

  function castVote(ballot: "ja" | "nein") {
    vote = vote === ballot ? undefined : ballot
  }
</script>

<Group name="Cards">
  <Tile id="card-body" isWide>
    <Variant name="upright"><Card kind="policy-liberal" /></Variant>
    <Variant name="lying (ballots)"><Card kind="ballot-ja" width="93px" /></Variant>
    <Variant name="small (on a player, on a board, in a message)">
      <div class="line">
        <Card kind="policy-fascist" width="34px" /><Card kind="ballot-nein" width="40px" />
      </div>
    </Variant>
    <Variant name="fanned">
      <div class="fan">
        <Card kind="policy-fascist" /><Card kind="policy-liberal" /><Card kind="policy-fascist" />
      </div>
    </Variant>
    <Variant name="can be tapped">
      <div class="asks line">
        <Card button kind="ballot-ja" width="93px" /><Card button kind="ballot-nein" width="93px" />
      </div>
    </Variant>
    <Variant name="hover"><Card class="hovered" kind="policy-liberal" /></Variant>
    <Variant name="keyboard focus"><Card class="focused" kind="policy-liberal" /></Variant>
    <Variant name="chosen (raised, glowing)"><Card chosen kind="policy-liberal" /></Variant>
    <Variant name="not chosen or to be discarded (dimmed)">
      <Card chosen={false} kind="policy-liberal" />
    </Variant>
    <Variant name="disabled"><Card button disabled kind="policy-liberal" /></Variant>
  </Tile>

  <Tile id="policy-cards">
    <Variant name="liberal"><Card kind="policy-liberal" width="84px" /></Variant>
    <Variant name="fascist"><Card kind="policy-fascist" width="84px" /></Variant>
    <Variant name="face down"><Card kind="policy-back" width="84px" /></Variant>
  </Tile>

  <Tile id="policy-piles" on="quilt">
    <Variant
      isWide
      name={[
        "draw pile with number, thinner as it empties",
        "dotted gold arrow from one to the other",
        "discard pile with number",
      ]}
    >
      <div class="piles">
        <Pile count={drawCount} name="Draw" />
        <span class="pile-arrow" />
        <Pile count={11 - drawCount} name="Discard" />
      </div>
      <label>
        Cards left to draw
        <input bind:value={drawCount} max="11" min="0" type="range" />
      </label>
    </Variant>
    <Variant name="empty"><Pile count={0} name="Discard" /></Variant>
  </Tile>

  <Tile id="ballots" isWide on="blue">
    <Variant name="Ja"><Card kind="ballot-ja" width="132px" /></Variant>
    <Variant name="Nein"><Card kind="ballot-nein" width="132px" /></Variant>
    <Variant name="face down"><Card kind="ballot-back" width="132px" /></Variant>
    <Variant name="large, in the bottom bar">
      <div class="ballots" class:asks={vote === undefined}>
        <Card
          button
          chosen={vote && vote === "ja"}
          kind="ballot-ja"
          on:click={() => castVote("ja")}
          width="93px"
        />
        <Card
          button
          chosen={vote && vote === "nein"}
          kind="ballot-nein"
          on:click={() => castVote("nein")}
          width="93px"
        />
      </div>
    </Variant>
    <Variant name="small, on a player">
      <div class="line">
        <Seat ballot="back" name="phishman" plate="President" size={60} />
        <Seat ballot="ja" name="samba" size={60} />
        <Seat ballot="nein" isReconnecting name="olivier" size={60} />
      </div>
    </Variant>
  </Tile>

  <Tile id="role-cards" isWide>
    {#each characters as character}
      <Variant name={CHARACTER_NAMES[character]}>
        <RoleCard {character} width="min(132px, 33vw)" />
      </Variant>
    {/each}
  </Tile>

  <Tile id="membership-cards" isWide>
    <Variant name="liberal"><Card kind="member-liberal" width="min(132px, 33vw)" /></Variant>
    <Variant name="fascist"><Card kind="member-fascist" width="min(132px, 33vw)" /></Variant>
    <Variant name="face down"><Card kind="member-back" width="min(132px, 33vw)" /></Variant>
  </Tile>
</Group>

<style>
  .line,
  .ballots {
    display: flex;
    align-items: flex-end;
    gap: 18px;
  }

  .fan {
    display: flex;
    padding: 6px 12px 10px;
  }

  .fan > :global(:nth-child(1)) {
    transform: rotate(-12deg);
  }

  .fan > :global(:nth-child(2)) {
    margin: -6px -26px 0;
  }

  .fan > :global(:nth-child(3)) {
    transform: rotate(12deg);
  }

  .piles {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    max-width: 330px;
    width: 100%;
    margin: 0 auto;
  }

  .pile-arrow {
    flex: 0 1 126px;
    min-width: 0;
    margin-bottom: 40px;
  }

  label {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    font-size: 13px;
  }

  input {
    width: 200px;
    max-width: 100%;
    accent-color: var(--amber);
  }
</style>
