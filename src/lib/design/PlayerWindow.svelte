<script lang="ts">
  /** The profile of somebody the player has played with. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import "$lib/design/stats.css"
  import AccountFrame from "$lib/design/AccountFrame.svelte"
  import GamesPlayed from "$lib/design/GamesPlayed.svelte"
  import MomentsPanel from "$lib/design/MomentsPanel.svelte"
  import NicknameBox from "$lib/design/NicknameBox.svelte"
  import RecordPanel from "$lib/design/RecordPanel.svelte"
  import WinsBanners from "$lib/design/WinsBanners.svelte"
  import { nameInText } from "$lib/nickname"
  import { allGames, type Companion, gamesIn, type PlayerRecord, winRate, winsOf } from "$lib/stats"

  export let isPage: boolean = false
  export let player: Companion
  /** Undefined while it loads. */
  export let record: PlayerRecord | "failed" | undefined
  /** Whether screen readers start from its title. Not in the gallery, which has several. */
  export let takesFocus: boolean = false

  const dispatch: EventDispatcher<{ retry: null }> = createEventDispatcher<{ retry: null }>()

  $: name = nameInText(player.name)
  $: known = record === "failed" ? undefined : record
  $: ({ together, against } = player)
</script>

<AccountFrame hasBack {isPage} isWide on:back on:close {takesFocus} title="Player profile">
  <div class="stats">
    <NicknameBox canEdit={false} name={player.name} />
    <WinsBanners isLoading={record === undefined} wins={known && winsOf(known)} />
    {#if record !== "failed"}<GamesPlayed count={known && gamesIn(allGames(known))} />{/if}
    <div class="us">
      <h2 class="e ts"><span>You and {name}</span></h2>
      <div class="box panel slim">
        <div class="duel">
          <b>On the same team</b>
          <span class="ends"><span>{together.won} won</span><span>{together.lost} lost</span></span>
          <span aria-hidden="true" class="bar"><i style:width="{winRate(together) ?? 0}%" /></span>
        </div>
        <div class="duel">
          <b>Against each other</b>
          <span class="ends"
            ><span>you won {against.won}</span><span>{name} won {against.lost}</span></span
          >
          <span aria-hidden="true" class="bar"><i style:width="{winRate(against) ?? 0}%" /></span>
        </div>
      </div>
    </div>
  </div>
  <div class="stats">
    {#if record === "failed"}
      <p class="failed ts" role="alert">Couldn't load their record.</p>
      <button class="btn dark thin" on:click={() => dispatch("retry")} type="button">
        <span class="e">Try again</span>
      </button>
    {:else}
      <RecordPanel {record} title="Record" />
    {/if}
  </div>
  {#if record !== "failed"}
    <div class="stats whole-width"><MomentsPanel isSelf={false} {record} /></div>
  {/if}
</AccountFrame>

<style>
  .us > h2 > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .duel {
    display: grid;
    gap: 8px;
    padding: 13px 0 15px;
  }
  .duel + .duel {
    border-top: 2px dotted rgba(205, 191, 152, 0.28);
  }
  b {
    font-size: 19px;
    font-weight: inherit;
  }
  .ends {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    color: var(--sand);
    font-size: 16px;
  }
  .failed {
    text-align: center;
  }
</style>
