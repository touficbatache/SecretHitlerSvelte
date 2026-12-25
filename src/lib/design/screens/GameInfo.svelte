<script lang="ts">
  /** The windows of the game's two small buttons, "Game info" and leaving. Decor.svelte acts. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import type { Character } from "$lib/design/characters"
  import GameCode from "$lib/design/GameCode.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import MenuRow from "$lib/design/MenuRow.svelte"
  import Over from "$lib/design/screens/Over.svelte"
  import TeamRow from "$lib/design/TeamRow.svelte"
  import Window from "$lib/design/Window.svelte"

  export let code: string
  /** In streamer mode, the digits only show while "Reveal" is held down. */
  export let isStreaming: boolean = false
  export let isCodeShown: boolean = false
  export let isCodeCopied: boolean = false
  export let liberals: number
  export let fascists: number
  /** The pictures dealt in the game, unless the owner hides them. */
  export let liberalPictures: Character[] = []
  export let fascistPictures: Character[] = []
  export let isOwner: boolean = false
  export let isPublic: boolean = false
  export let isSavingVisibility: boolean = false

  export let isInfoOpen: boolean = false
  /** The question before a streamer makes the game public is open. */
  export let isPublicAsked: boolean = false
  export let isLeaveAsked: boolean = false
  export let isLeaving: boolean = false

  const dispatch: EventDispatcher<{
    copy: null
    leave: null
    makePublic: null
    reveal: null
    rules: null
    toggleVisibility: null
  }> = createEventDispatcher<{
    copy: null
    leave: null
    makePublic: null
    reveal: null
    rules: null
    toggleVisibility: null
  }>()

  // The switch moves once the server knows, or not at all if a streamer changes their mind
  let isPublicShown: boolean
  $: isPublicShown = isPublic

  function toggleVisibility() {
    isPublicShown = isPublic
    dispatch("toggleVisibility")
  }
</script>

{#if isInfoOpen}
  <Over label="Game info" on:close={() => (isInfoOpen = false)}>
    <Window on:close={() => (isInfoOpen = false)} title="Game info">
      <div class="info">
        <GameCode {code} isHidden={isStreaming && !isCodeShown} isLarge />
        <div class="answers">
          <button class="btn small" on:click={() => dispatch("copy")} type="button">
            <Icon name={isCodeCopied ? "check" : "copy"} size={20} />
            <span class="e">{isCodeCopied ? "Copied" : "Copy"}</span>
          </button>
          {#if isStreaming}
            <button
              class="btn small"
              on:mousedown={() => dispatch("reveal")}
              on:touchstart={() => dispatch("reveal")}
              type="button"
            >
              <Icon name="hidden" size={20} /><span class="e">Reveal</span>
            </button>
          {/if}
        </div>
        <TeamRow characters={liberalPictures} count={liberals} team="liberal" />
        <TeamRow characters={fascistPictures} count={fascists} team="fascist" />
        {#if isOwner}
          <MenuRow
            disabled={isSavingVisibility}
            icon="public"
            on:click={toggleVisibility}
            bind:on={isPublicShown}
          >
            Visibility: {isPublic ? "public" : "private"}
          </MenuRow>
        {:else}
          <MenuRow icon="public" isReadOnly on={isPublic}>
            Game is {isPublic ? "public" : "private"}
          </MenuRow>
        {/if}
        <MenuRow icon="help" on:click={() => dispatch("rules")}>How to play</MenuRow>
      </div>
    </Window>
  </Over>
{/if}

{#if isPublicAsked}
  <Over label="Streamer mode is on" on:close={() => (isPublicAsked = false)}>
    <Window canClose={false} icon="warning" title="Streamer mode is on">
      <div class="question">
        <p>No worries, you're currently mid-game, so no one will be able to join.</p>
        <p>Making your game public will allow others to watch it.</p>
        <div class="answers">
          <button class="btn small dark" on:click={() => (isPublicAsked = false)} type="button">
            <span class="e">Cancel</span>
          </button>
          <button class="btn small" on:click={() => dispatch("makePublic")} type="button">
            <span class="e">Make public</span>
          </button>
        </div>
      </div>
    </Window>
  </Over>
{/if}

{#if isLeaveAsked}
  <Over label="Leave for now?" on:close={() => (isLeaveAsked = false)}>
    <Window canClose={false} icon="warning" title="Leave for now?">
      <div class="question">
        <p>The game will wait for you. Rejoin from Game history.</p>
        <div class="answers">
          <button class="btn small dark" on:click={() => (isLeaveAsked = false)} type="button">
            <span class="e">Cancel</span>
          </button>
          <button class="btn small" on:click={() => dispatch("leave")} type="button">
            <span class="e">Leave for now</span>
          </button>
        </div>
      </div>
    </Window>
  </Over>
{/if}

{#if isLeaving}
  <Over canDismiss={false} label="Leaving game...">
    <div class="panel leaving">
      <span class="waiting large" role="status">
        <Icon name="spinner" size={44} />Leaving game...
      </span>
    </div>
  </Over>
{/if}

<style>
  .info,
  .question {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    margin-top: 18px;
  }
  .question {
    text-align: center;
  }
  .question p {
    margin: 0;
    text-wrap: balance;
  }
  .answers {
    display: flex;
    justify-content: center;
    gap: 12px;
    margin-top: 6px;
  }
  .info > .answers {
    margin: 0 0 6px;
  }
  .info > .answers > .btn {
    flex: 1;
  }
  .leaving {
    display: grid;
    justify-items: center;
    padding: 28px;
  }
</style>
