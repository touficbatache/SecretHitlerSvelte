<script lang="ts">
  import badge from "$lib/design/art/badge-reconnecting.svg"
  import laurel from "$lib/design/art/laurel.svg"
  import { type Character, CHARACTERS, teamOf } from "$lib/design/characters"
  import Choices from "$lib/design/Choices.svelte"
  import { CHARACTER_NAMES } from "$lib/design/gallery/character_names"
  import Group from "$lib/design/gallery/Group.svelte"
  import ReactionLooks from "$lib/design/gallery/ReactionLooks.svelte"
  import Tile from "$lib/design/gallery/Tile.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import type { Candidate } from "$lib/design/picking"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import Seal from "$lib/design/Seal.svelte"
  import Seat from "$lib/design/Seat.svelte"

  const characters: Character[] = Object.keys(CHARACTERS) as Character[]

  let picked: string | undefined = "seif"

  const FEW: Candidate[] = [
    { id: "phishman", name: "phishman", obstacle: "Last term" },
    { id: "sambankman", name: "sambankman" },
    { id: "seif", name: "seif" },
    { id: "loyloiloy", name: "loyloiloy", isReconnecting: true },
    { id: "olivier", name: "olivier" },
  ]
  const MANY: Candidate[] = [
    ...FEW,
    { id: "vivi", name: "vivi" },
    { id: "saba", name: "saba" },
    { id: "dali", name: "dali", obstacle: "Executed" },
    { id: "georges", name: "georges" },
  ]
  // Each reason has its own obstacles
  const TO_INVESTIGATE: Candidate[] = MANY.map(({ id, name }) => ({
    id,
    name,
    obstacle: id === "saba" ? "Investigated" : undefined,
  }))
  const LONG_NAMES: Candidate[] = [
    "wwwwwwwwww",
    "sambankman",
    "الإسكندرية",
    "александра",
    "欧阳娜娜慕容晓晓明月",
    "mmmmmmmmmm",
    "παναγιώτης",
    "wilhelmina",
    "żółćśąęńźż",
  ].map((name) => ({ id: name, name }))
</script>

<Group name="Players">
  <Tile id="player-seal" isWide on="quilt">
    <Variant name="cream"><Seat name="phishman" size={60} /></Variant>
    <Variant name="blue (liberal)">
      <Seat character="liberal_3" colour="blue" name="vivi" size={60} />
    </Variant>
    <Variant name="red (fascist)">
      <Seat character="fascist_lizard" colour="red" name="saba" size={60} />
    </Variant>
    <Variant name="grey (last term)"><Seat colour="grey" name="loyloiloy" size={60} /></Variant>
    <Variant name="this is you (end screens)">
      <Seat character="hitler" colour="red" isSelf name="olivier" size={60} />
    </Variant>
    <Variant name="name hidden (intro)">
      <Seat character="fascist_snake" isNameHidden size={60} />
    </Variant>
    <Variant name="empty seat"><Seat isEmpty size={60} /></Variant>
    <Variant name="empty seat, the next one to be taken"><Seat isEmpty isNext size={60} /></Variant>
    <Variant name="you, in the waiting room"><Seat name="phishman" plate="You" size={60} /></Variant
    >
    <Variant name="executed"><Seat isExecuted name="vivi" size={60} /></Variant>
    <Variant name="sizes from list to intro">
      <div class="line">
        {#each [35, 44, 54, 76, 110] as size}<Seat character="liberal_6" {size} />{/each}
      </div>
    </Variant>
  </Tile>

  <Tile id="reaction" isWide on="quilt"><ReactionLooks /></Tile>

  <Tile id="pick-seal" isWide on="quilt">
    <Variant name="can be picked"><Seal size={75} /></Variant>
    <Variant name="picked (golden glow)"><Seal look="picked" size={75} /></Variant>
    <Variant name="can't be picked"><Seal look="blocked" size={75} /></Variant>
    <Variant name="somebody else picks"><Seal look="flat" size={75} /></Variant>
    <Variant name="reconnecting"><Seal isReconnecting size={75} /></Variant>
    <Variant name="keyboard focus"><Seal class="focused" size={75} /></Variant>
    <Variant isWide name="teammates a fascist knows">
      <div class="line">
        <Seal character="hitler" size={75} />
        <Seal character="fascist_frog" look="picked" size={75} />
        <Seal character="fascist_lizard" look="blocked" size={75} />
        <Seal character="fascist_snake" look="flat" size={75} />
      </div>
    </Variant>
  </Tile>

  <Tile id="pick-label" isWide on="quilt">
    <Variant name={["Chancellor", "President", "Suspect", "Target"]}>
      <div class="line">
        <span class="tag silver">CHANCELLOR</span>
        <span class="tag gold">PRESIDENT</span>
        <span class="tag silver">SUSPECT</span>
        <span class="tag target">TARGET</span>
      </div>
    </Variant>
    <Variant name={["Last term", "Investigated", "Executed"]}>
      <div class="line">
        <span class="tag grey">LAST TERM</span>
        <span class="tag grey">INVESTIGATED</span>
        <span class="tag dead">EXECUTED</span>
      </div>
    </Variant>
  </Tile>

  <Tile id="pick-list" isWide on="quilt">
    <Variant name="4 or 5 players: one row">
      <div class="picking row-of-five">
        <Choices players={FEW} reason="nomination" bind:picked />
      </div>
    </Variant>
    <Variant name="6 to 9 players: two rows">
      <div class="picking row-of-five">
        <Choices picked="sambankman" players={TO_INVESTIGATE} reason="investigation" />
      </div>
    </Variant>
    <Variant name="long names, and other alphabets">
      <div class="picking row-of-five">
        <Choices players={LONG_NAMES} reason="execution" />
      </div>
    </Variant>
    <Variant name="somebody else picks">
      <div class="picking row-of-five">
        <Choices canPick={false} players={MANY} reason="nomination" />
      </div>
    </Variant>
  </Tile>

  <Tile id="portraits" isWide>
    {#each characters as character}
      <Variant name={CHARACTER_NAMES[character]}>
        <Seat {character} colour={teamOf(character) === "liberal" ? "blue" : "red"} size={84} />
      </Variant>
    {/each}
  </Tile>

  <Tile id="portrait-unknown">
    <Variant name="on the brown background"><Seat size={84} /></Variant>
  </Tile>

  <Tile id="president-laurel" on="quilt">
    <Variant name="around the seal">
      <div class="line">
        <Seat name="phishman" plate="President" size={72} />
        <img alt="" src={laurel} width="100" />
      </div>
    </Variant>
  </Tile>

  <Tile id="title-plate" isWide on="quilt">
    <Variant name="President (gold)"><span class="tag gold">PRESIDENT</span></Variant>
    <Variant name="Chancellor (silver)"><span class="tag silver">CHANCELLOR</span></Variant>
    <Variant name="Last term (grey)"><span class="tag grey">LAST TERM</span></Variant>
    <Variant name="on a seal">
      <div class="line">
        <Seat name="phishman" plate="President" />
        <Seat name="seif" plate="Chancellor" />
        <Seat colour="grey" name="loyloiloy" plate="Last term" />
      </div>
    </Variant>
    <Variant name="on your own role card">
      <RoleCard character="liberal_6"><span class="tag gold on-card">PRESIDENT</span></RoleCard>
    </Variant>
  </Tile>

  <Tile id="badge-reconnecting" on="quilt">
    <Variant name="on a seal">
      <div class="line">
        <Seat isReconnecting name="phishman" size={72} />
        <img alt="" src={badge} width="48" />
      </div>
    </Variant>
  </Tile>

  <Tile id="executed-label" on="quilt">
    <Variant name="over a seal">
      <div class="line">
        <Seat isExecuted name="vivi" size={72} />
        <Seat character="hitler" colour="red" isExecuted size={110} />
      </div>
    </Variant>
    <Variant name="over your own role card">
      <RoleCard character="liberal_3" isExecuted width="100px" />
    </Variant>
  </Tile>
</Group>

<style>
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: center;
    gap: 18px;
  }

  /* A phone screen with nothing else in it: the players only */
  .row-of-five {
    --screen-w: min(100vw - 46px, 390px);
    --screen-h: 797px;
    box-sizing: border-box;
    /* on a phone, over the edges of its tile: a real screen has no tile around it */
    margin-inline: calc((min(100vw - 66px, 390px) - var(--screen-w)) / 2);
    padding: 0 7px;
  }

  .on-card {
    position: absolute;
    z-index: 1;
    left: 50%;
    bottom: -6px;
    transform: translateX(-50%);
  }
</style>
