// OLD LOOK: only the old look uses this file (see docs/old-look.md)
import { type AsyncWritable, useLoader } from "@threlte/core"
import { useTexture } from "@threlte/extras"
import { type Texture, TextureLoader } from "three"

export function attachMaterial(parent: any, self: any, faceIndex: number) {
  if (!Array.isArray(parent.material)) {
    parent.material = []
  }
  parent.material.splice(faceIndex, 0, self)
}

/**
 * Loads a picture for the board, once for everything that shows it.
 *
 * Use it instead of useTexture, which remembers a failed load and throws it at whatever asks for
 * the picture next. That happens while the page is updating, and the page stops following the
 * game. Here a failed load is forgotten, so the picture is asked for again.
 */
export function usePicture(url: string): AsyncWritable<Texture> {
  const { clear } = useLoader(TextureLoader)
  const picture: AsyncWritable<Texture> = useTexture(url)
  picture.catch(() => clear(url))
  return picture
}
