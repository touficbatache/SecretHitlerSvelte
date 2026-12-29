/**
 * Waits for every picture inside this element, also those of its styles: a piece shown without its
 * picture is a blank one. One that can't be loaded doesn't hold the others back.
 */
export async function picturesLoaded(element: HTMLElement): Promise<void> {
  const styles: string[] = [...element.querySelectorAll("*")].flatMap((piece) =>
    [undefined, "::before", "::after"].map((part) => {
      const { backgroundImage, content, maskImage }: CSSStyleDeclaration = getComputedStyle(
        piece,
        part,
      )
      return backgroundImage + content + maskImage
    }),
  )
  const images: string[] = [...element.querySelectorAll("img")].map(({ src }) => src)
  const urls: Set<string> = new Set([
    ...images,
    ...styles.flatMap((style) => [...style.matchAll(/url\("(.+?)"\)/g)].map(([, url]) => url)),
  ])
  await Promise.allSettled(
    [...urls].map((url) => {
      const picture: HTMLImageElement = new Image()
      picture.src = url
      return picture.decode()
    }),
  )
}
