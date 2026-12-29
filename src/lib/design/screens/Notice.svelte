<script context="module" lang="ts">
  import couldntJoin from "$lib/design/art/notices/couldnt-join.svg"
  import nothingHere from "$lib/design/art/notices/nothing-here.svg"
  import question from "$lib/design/art/notices/question.svg"

  type Drawing = "question" | "couldnt-join" | "nothing-here"

  const DRAWINGS: Record<Drawing, string> = {
    /** Two tickets, the player's own and a green one. */
    question,
    /** A ticket that comes back out of its slot. */
    "couldnt-join": couldntJoin,
    /** A dove that carries a ticket away. */
    "nothing-here": nothingHere,
  }
</script>

<script lang="ts">
  /** A page with one thing to tell the player: a drawing, a few words, and one or two buttons. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Screen from "$lib/design/screens/Screen.svelte"

  export let drawing: Drawing
  export let title: string
  export let text: string = ""
  /** The bright button. */
  export let main: string
  /** The dark one before it, if there are two. */
  export let other: string | undefined = undefined

  const dispatch: EventDispatcher<{ main: null; other: null }> = createEventDispatcher<{
    main: null
    other: null
  }>()
</script>

<Screen isCentered>
  <div class="notice">
    <img alt="" src={DRAWINGS[drawing]} />
    <!-- A question isn't something that went wrong -->
    <div class="message ts" role={drawing === "question" ? undefined : "alert"}>
      <b>{title}</b>
      {#if text !== ""}<span>{text}</span>{/if}
    </div>
    <div class="answers">
      {#if other !== undefined}
        <button class="btn dark" on:click={() => dispatch("other")} type="button">
          <span class="e">{other}</span>
        </button>
      {/if}
      <button class="btn" on:click={() => dispatch("main")} type="button">
        <span class="e">{main}</span>
      </button>
    </div>
  </div>
</Screen>

<style>
  /* --g goes from 0 on the smallest phone to 1px on one of 390 px */
  .notice {
    --g: clamp(0px, min((100vw - 320px) / 70, (100dvh - 520px) / 100), 1px);
    --drawing: calc(196px + 40 * var(--g));
    --title: calc(26px + 4 * var(--g));
    --words: calc(16.5px + 1.5 * var(--g));
    --high: calc(58px + 4 * var(--g));
    display: flex;
    flex-direction: column;
    align-items: center;
    /* the page keeps 24px on each side, 20px on the smallest phone */
    width: calc(100% + 8px - 8 * var(--g));
    max-width: 342px;
    /* a little above the middle */
    padding-bottom: calc(8px + 8 * var(--g));
  }
  img {
    display: block;
    width: var(--drawing);
    height: auto;
  }
  .message {
    width: 100%;
    margin-top: calc(18px + 6 * var(--g));
    font-size: var(--words);
    line-height: 1.4;
    overflow-wrap: break-word;
  }
  b,
  span {
    display: block;
    text-wrap: balance;
  }
  b {
    color: var(--amber);
    font: var(--weight) var(--title) / 1.12 var(--title-font);
  }
  .message > span {
    margin-top: calc(6px + 2 * var(--g));
  }
  .answers {
    display: flex;
    gap: 12px;
    width: 100%;
    margin-top: calc(24px + 8 * var(--g));
  }
  .answers > .btn {
    flex: 1 1 0;
    min-width: 0;
    min-height: var(--high);
    font-size: calc(24px + 3 * var(--g));
  }
  @media (min-width: 900px) and (orientation: landscape) {
    .notice {
      --drawing: 300px;
      --title: 38px;
      --words: 20px;
      --high: 66px;
      width: 100%;
      max-width: 520px;
      padding-bottom: 24px;
    }
    .message {
      margin-top: 30px;
    }
    .message > span {
      margin-top: 10px;
    }
    .answers {
      max-width: 400px;
      margin-top: 38px;
    }
    .answers > .btn {
      font-size: 29px;
    }
  }
</style>
