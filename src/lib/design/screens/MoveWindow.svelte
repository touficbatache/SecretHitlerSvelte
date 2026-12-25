<script lang="ts">
  /**
   * What the government is doing, over the game. On a phone it takes the whole screen, with the
   * buttons in the bar at the bottom; on a computer it is the panel on the right, next to the
   * boards.
   */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher } from "svelte"
  import { fade } from "svelte/transition"

  import type { Character } from "$lib/design/characters"
  import Icon from "$lib/design/Icon.svelte"
  import Seat from "$lib/design/Seat.svelte"
  import type { Player, PlayerMembership } from "$lib/player"

  /** The team of the player who looks, for the colour of the bar. Left out for a spectator. */
  export let team: PlayerMembership | undefined = undefined
  /** Over the two players: "Your Government". */
  export let heading: string | undefined = undefined
  export let president: Player | undefined = undefined
  export let chancellor: Player | undefined = undefined
  /** The ids of the players whose role this player may know. */
  export let visibleRolePlayerIds: readonly string[] = []

  const dispatch: EventDispatcher<{ minimize: null }> = createEventDispatcher<{ minimize: null }>()

  interface Governing {
    player: Player
    plate: "President" | "Chancellor"
  }

  let government: Governing[]
  $: government = [
    ...(president === undefined ? [] : [{ player: president, plate: "President" as const }]),
    ...(chancellor === undefined ? [] : [{ player: chancellor, plate: "Chancellor" as const }]),
  ]

  function characterOf(player: Player, visibleIds: readonly string[]): Character | undefined {
    return visibleIds.includes(player.id) ? (player.assetReference as Character) : undefined
  }
</script>

<div class="new-look over absolute inset-0 z-max" transition:fade={{ duration: 200 }}>
  <!-- The panel, on a computer. Apart from what it holds, so that its edge doesn't scroll away -->
  <div class="panel frame" class:blue={team === "liberal"} class:red={team === "fascist"} />
  <div class="move quilt">
    <button
      aria-label="Minimize"
      class="stamp minimize"
      class:blue={team === "liberal"}
      class:red={team === "fascist"}
      on:click={() => dispatch("minimize")}
      type="button"
    >
      <Icon name="reopen" size={22} />
    </button>
    <header class:bare={heading === undefined}>
      {#if heading !== undefined}<p class="ts heading">{heading}</p>{/if}
      <div class="government">
        {#each government as { player, plate } (plate)}
          <Seat
            character={characterOf(player, visibleRolePlayerIds)}
            isExecuted={player.isExecuted}
            isReconnecting={!player.isConnected}
            isSelf={player.self}
            name={player.name}
            {plate}
            size={60}
          />
        {/each}
      </div>
    </header>
    <div class="body"><slot /></div>
    {#if $$slots.actions}
      <div
        class="strip foot"
        class:blue={team === "liberal"}
        class:dotted={team === undefined}
        class:red={team === "fascist"}
      >
        <slot name="actions" />
      </div>
    {/if}
  </div>
</div>

<style>
  .move {
    --side: max(20px, env(safe-area-inset-left), env(safe-area-inset-right));
    box-sizing: border-box;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden auto;
  }
  .frame {
    display: none;
  }
  .minimize {
    position: absolute;
    z-index: 1;
    left: 16px;
    top: calc(14px + env(safe-area-inset-top));
  }
  header {
    flex: none;
    padding: calc(clamp(10px, 2.4dvh, 20px) + env(safe-area-inset-top)) 72px 0;
    text-align: center;
  }
  .bare > .government {
    margin-top: 12px;
  }
  .heading {
    margin: 0 0 clamp(8px, 1.6dvh, 14px);
    font-size: 17px;
    line-height: 22px;
  }
  .government {
    display: flex;
    justify-content: center;
    gap: 34px;
  }
  .body {
    flex: 1 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    gap: 10px;
    padding: 10px var(--side) 14px;
    text-align: center;
  }
  .foot {
    position: sticky;
    z-index: 2;
    bottom: 0;
    flex: none;
    display: flex;
    justify-content: center;
    gap: 12px;
    padding: 24px var(--side) calc(22px + env(safe-area-inset-bottom));
  }
  .foot :global(.btn) {
    flex: 0 1 300px;
    width: auto;
    min-width: 0;
    min-height: 56px;
    padding-inline: 8px;
    font-size: min(26px, 6.6vw);
    white-space: nowrap;
  }

  /* A computer: the boards stay in sight on the left */
  @media (min-width: 900px) and (orientation: landscape) {
    .over {
      /* the panel of Table.svelte */
      --gap: max(16px, 2.6dvh);
      pointer-events: none;
    }
    .move,
    .frame.frame {
      position: absolute;
      inset: var(--gap) var(--gap) var(--gap) auto;
      display: flex;
      width: clamp(358px, 30vw, 100dvh * 0.56);
      height: auto;
      pointer-events: auto;
    }
    .move.move {
      background: none;
    }
    header {
      padding-top: 34px;
    }
    .foot.foot.foot {
      background: none;
      padding-bottom: 36px;
    }
    .foot.foot::after {
      display: none;
    }
  }
</style>
