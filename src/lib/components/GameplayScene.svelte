<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import { T } from "@threlte/core"
  import { Align, interactivity, OrbitControls } from "@threlte/extras"
  import { cubicInOut } from "svelte/easing"
  import { type Tweened, tweened } from "svelte/motion"
  import { MathUtils } from "three"

  import BoardPolicyCard from "$lib/components/three/BoardPolicyCard.svelte"
  import Deck from "$lib/components/three/Deck.svelte"
  import type { GameDataPolicies } from "$lib/game_data"
  import { attachMaterial, usePicture } from "$lib/three_helper"

  export let disablePan: boolean = false
  export let disableRotation: boolean = false
  export let electionTracker: number = 0
  export let playerCount: number = 5
  export let policies: GameDataPolicies | undefined = undefined

  const baseZoom: number = 16
  const minZoom: number = baseZoom / 2
  const maxZoom: number = baseZoom * 3

  const electionTrackerX: number[] = [-4.09, -1.475, 1.14, 3.755] //x diff = 2.615

  const reducedMotion: boolean = matchMedia("(prefers-reduced-motion: reduce)").matches

  // Starts where it is in the game, so opening or reloading a game doesn't move it
  const trackerX: Tweened<number> = tweened(electionTrackerX[electionTracker], {
    duration: reducedMotion ? 0 : 700,
    easing: cubicInOut,
  })
  $: trackerX.set(electionTrackerX[electionTracker])

  // Only a card enacted while the board is on screen drops onto it. The cards of a game that just
  // opened, or several at once for a player back after missing some moves, are simply there.
  let cardCount: number | undefined
  let dropsNewCard: boolean = false
  $: {
    const count: number = (policies?.board?.liberal ?? 0) + (policies?.board?.fascist ?? 0)
    dropsNewCard = !reducedMotion && cardCount !== undefined && count === cardCount + 1
    cardCount = count
  }

  // Loaded before any card needs them, so that a new card doesn't show up without its picture
  for (const picture of [
    "/policy_liberal.png",
    "/policy_fascist.png",
    "/policy_backcover.png",
    "/policy_side.png",
  ]) {
    usePicture(picture)
  }

  interactivity()
</script>

<!-- Threlte sets the camera's bounds from the size of the canvas, and again on every resize -->
<T.OrthographicCamera
  makeDefault
  near={-10}
  far={100}
  position={[-5, 10, 5]}
  on:create={({ ref }) => {
    ref.lookAt(0, 0, 0)
  }}
  zoom={baseZoom}
>
  <OrbitControls enableRotate={!disableRotation} enablePan={!disablePan} {minZoom} {maxZoom} />
</T.OrthographicCamera>

<T.AmbientLight color="white" intensity={1} />

<T.DirectionalLight color="white" intensity={2} position={[3, 5, 3.5]} castShadow />

<Align rotation.x={MathUtils.DEG2RAD * -90}>
  <T.Group position.z={0.15}>
    <T.Mesh castShadow receiveShadow>
      <T.BoxGeometry args={[28, 10, 0.3]} />
      {#each ["#363835", "#363835", "#363835", "#363835", "/board_liberal.png", "/board_liberal_back.png"] as material, i}
        {#if material.startsWith("/")}
          {#await usePicture(material) then texture}
            <T.MeshStandardMaterial
              map={texture}
              attach={(parent, self) => attachMaterial(parent, self, i)}
            />
          {/await}
        {:else}
          <T.MeshStandardMaterial
            color={material}
            attach={(parent, self) => attachMaterial(parent, self, i)}
          />
        {/if}
      {/each}
    </T.Mesh>

    <T.Mesh
      position.x={$trackerX}
      position.y={-3.4}
      position.z={0.25}
      rotation.x={MathUtils.DEG2RAD * 90}
      castShadow
    >
      <T.CylinderGeometry args={[0.5, 0.5, 0.2, 50]} />
      <T.MeshStandardMaterial color="#223a7d" />
    </T.Mesh>

    {#each [-7.7, -3.85, 0, 3.85, 7.7] as positionX, policyIndex}
      {#if policyIndex < (policies?.board?.liberal ?? 0)}
        <BoardPolicyCard policy="liberal" x={positionX} drops={dropsNewCard} />
      {/if}
    {/each}
  </T.Group>

  <T.Group position.y={-12} position.z={0.15}>
    <T.Mesh castShadow receiveShadow>
      <T.BoxGeometry args={[28, 10, 0.3]} />
      {#each ["#363835", "#363835", "#363835", "#363835", playerCount < 7 ? "/highcontrast_board_fascist_5_6.png" : playerCount < 9 ? "/highcontrast_board_fascist_7_8.png" : "/highcontrast_board_fascist_9_10.png", "/board_fascist_back.png"] as material, i}
        {#if material.startsWith("/")}
          {#await usePicture(material) then texture}
            <T.MeshStandardMaterial
              map={texture}
              attach={(parent, self) => attachMaterial(parent, self, i)}
            />
          {/await}
        {:else}
          <T.MeshStandardMaterial
            color={material}
            attach={(parent, self) => attachMaterial(parent, self, i)}
          />
        {/if}
      {/each}
    </T.Mesh>

    {#each [-9.63, -5.78, -1.93, 1.98, 5.86, 9.7] as positionX, policyIndex}
      {#if policyIndex < (policies?.board?.fascist ?? 0)}
        <BoardPolicyCard policy="fascist" x={positionX} drops={dropsNewCard} />
      {/if}
    {/each}
  </T.Group>

  <T.Group position.x={-17} position.z={0.1}>
    <Deck policies={Array(policies?.drawPileCount ?? 0).fill("")} type="draw" />
  </T.Group>

  <T.Group position.x={17} position.z={0.1}>
    <Deck policies={Array(policies?.discardPileCount ?? 0).fill("")} type="discard" />
  </T.Group>
</Align>
