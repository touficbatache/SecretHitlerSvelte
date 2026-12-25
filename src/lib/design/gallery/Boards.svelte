<script lang="ts">
  import Board from "$lib/design/Board.svelte"
  import Group from "$lib/design/gallery/Group.svelte"
  import Tile from "$lib/design/gallery/Tile.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import Tracker from "$lib/design/Tracker.svelte"

  let liberal: number = 1
  let fascist: number = 2
  let players: number = 7
  let fails: 0 | 1 | 2 | 3 = 1

  const FAILS: (0 | 1 | 2 | 3)[] = [0, 1, 2, 3]

  // Only a card that was just added drops onto the board
  let isLiberalNew: boolean = false
  let isFascistNew: boolean = false

  function setLiberal(count: number) {
    isLiberalNew = count > liberal
    liberal = count
  }

  function setFascist(count: number) {
    isFascistNew = count > fascist
    fascist = count
  }
</script>

<Group name="Boards">
  <Tile id="board-liberal" isWide on="quilt">
    <Variant isWide name={["0 to 5 policies", "large (desktop, or tapped to enlarge)"]}>
      <div class="board-box"><Board isNew={isLiberalNew} policies={liberal} team="liberal" /></div>
      <div class="controls">
        <span>Policies</span>
        {#each [0, 1, 2, 3, 4, 5] as count}
          <button aria-pressed={liberal === count} on:click={() => setLiberal(count)}
            >{count}</button
          >
        {/each}
      </div>
    </Variant>
    <Variant name="phone size">
      <div class="phone"><Board policies={liberal} team="liberal" /></div>
    </Variant>
  </Tile>

  <Tile id="board-fascist" isWide on="quilt">
    <Variant isWide name={["0 to 6 policies", "large (desktop, or tapped to enlarge)"]}>
      <div class="board-box">
        <Board isNew={isFascistNew} {players} policies={fascist} team="fascist" />
      </div>
      <div class="controls">
        <span>Policies</span>
        {#each [0, 1, 2, 3, 4, 5, 6] as count}
          <button aria-pressed={fascist === count} on:click={() => setFascist(count)}
            >{count}</button
          >
        {/each}
      </div>
      <div class="controls">
        <span>Players</span>
        {#each [5, 6, 7, 8, 9, 10] as count}
          <button aria-pressed={players === count} on:click={() => (players = count)}
            >{count}</button
          >
        {/each}
      </div>
    </Variant>
    <Variant name={["5 or 6 players", "phone size"]}>
      <div class="phone"><Board players={5} team="fascist" /></div>
    </Variant>
    <Variant name="7 or 8 players">
      <div class="phone"><Board players={7} team="fascist" /></div>
    </Variant>
    <Variant name="9 or 10 players">
      <div class="phone"><Board players={9} team="fascist" /></div>
    </Variant>
  </Tile>

  <Tile id="election-tracker" isWide on="quilt">
    <Variant isWide name={["0, 1, 2 or 3 failed governments", "large (desktop)"]}>
      <div class="board-box"><Tracker {fails} /></div>
      <div class="controls">
        <span>Failed governments</span>
        {#each FAILS as count}
          <button aria-pressed={fails === count} on:click={() => (fails = count)}>{count}</button>
        {/each}
      </div>
    </Variant>
    <Variant name="phone size"><div class="phone"><Tracker {fails} /></div></Variant>
  </Tile>
</Group>

<style>
  .board-box {
    width: 100%;
    max-width: 860px;
    margin: 0 auto;
  }

  .phone {
    width: 374px;
    max-width: 100%;
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-size: 14px;
  }

  .controls span {
    width: 100%;
    color: var(--sand);
    text-align: center;
  }

  .controls button {
    min-width: 40px;
    height: 40px;
    border: 1px solid rgba(205, 191, 152, 0.4);
    border-radius: 4px;
    background: var(--field);
    font-size: 15px;
  }

  .controls button[aria-pressed="true"] {
    background: var(--cream);
    color: var(--black);
  }

  .controls button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
</style>
