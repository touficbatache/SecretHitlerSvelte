<script lang="ts">
  /**
   * One piece: its real look inside, then its name, its files and where players see it. A tile
   * without anything inside says that the piece is missing. One that doesn't show every variant of
   * the catalogue says which are left.
   */
  import { onMount, setContext } from "svelte"

  import { type Piece, type PieceId, PIECES } from "$lib/design/catalogue"
  import { SHOW_VARIANTS, type ShowVariants, todo } from "$lib/design/gallery/context"
  import { inKilobytes, sizeOf } from "$lib/design/gallery/file_sizes"

  export let id: PieceId
  /** Takes the whole width of the page. */
  export let isWide: boolean = false
  /** What lies behind the piece. */
  export let on: "dark" | "blue" | "red" | "quilt" = "dark"

  let weight: string = ""
  let shown: string[] = []
  const showVariants: ShowVariants = (names) => (shown = [...shown, ...names])
  setContext<ShowVariants>(SHOW_VARIANTS, showVariants)

  $: piece = PIECES.find((candidate) => candidate.id === id) as Piece
  $: left = piece.variants.filter((variant) => !shown.includes(variant))
  $: unknown = shown.filter((variant) => !piece.variants.includes(variant))
  $: todo.update((others) => ({ ...others, [id]: left }))

  onMount(async () => {
    if (piece.files.length === 0) return
    try {
      const { onDisk, sent } = await sizeOf(piece.files)
      const count: string = piece.files.length > 1 ? `${piece.files.length} files, ` : ""
      weight = `${count}${inKilobytes(onDisk)}`
      if (onDisk - sent > 1000) weight += ` (${inKilobytes(sent)} to download)`
    } catch (error) {
      console.error(`Couldn't read the size of ${id}:`, error)
    }
  })
</script>

<article class:complete={left.length === 0} class:wide={isWide} data-piece={id}>
  <h3>{piece.name}</h3>
  {#if $$slots.default}
    <div class="stage {on}"><slot /></div>
  {:else}
    <div class="stage missing">
      <strong>Missing</strong>
      <span>Not drawn yet</span>
    </div>
  {/if}
  {#if left.length > 0}
    <p class="left"><b>Still to do:</b> {left.join(", ")}</p>
  {/if}
  {#if unknown.length > 0}
    <p class="error">Not in the catalogue: {unknown.join(", ")}</p>
  {/if}
  <p>{piece.format}{weight !== "" ? `, ${weight}` : ""}</p>
  <p>Used on: {piece.screens.join(", ")}</p>
</article>

<style>
  article {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    padding: 14px;
    border: 1px solid rgba(205, 191, 152, 0.16);
    border-radius: 6px;
    background: rgba(24, 24, 22, 0.92);
  }

  .wide {
    grid-column: 1 / -1;
  }

  h3 {
    margin: 0;
    font-size: 17px;
    line-height: 1.3;
  }

  p {
    margin: 0;
    color: var(--mute);
    font-size: 13px;
    line-height: 1.4;
  }

  .left {
    color: var(--amber);
  }

  .stage {
    display: flex;
    flex-flow: row wrap;
    flex: 1;
    align-items: flex-end;
    align-content: center;
    justify-content: center;
    gap: 26px 22px;
    min-width: 0;
    margin: 4px 0 6px;
    padding: 26px 16px 22px;
    border-radius: 4px;
  }

  .dark {
    background: #1e1e1c;
  }

  .blue {
    background: var(--blue-in);
  }

  .red {
    background: var(--red-in);
  }

  .quilt {
    background-size: 100% 100%, 135px 135px;
  }

  .missing {
    flex-direction: column;
    align-items: center;
    gap: 2px;
    border: 2px dashed rgba(240, 207, 134, 0.5);
    color: var(--mute);
    font-size: 13px;
  }

  .missing strong {
    color: var(--amber);
    font-size: 16px;
  }

  @media (max-width: 480px) {
    article {
      padding: 10px;
    }

    .stage {
      padding-inline: 10px;
    }
  }
</style>
