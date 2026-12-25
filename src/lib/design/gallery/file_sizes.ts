const ART: Record<string, string> = import.meta.glob<string>("../art/**/*.*", {
  eager: true,
  query: "?url",
  import: "default",
})

/** Where the browser finds a file of the catalogue: in this folder, or in static/ after a "/". */
export function addressOf(file: string): string {
  return file.startsWith("/") ? file : ART[`../${file}`]
}

interface FileSizes {
  /** On the disk, in bytes. */
  onDisk: number
  /** Once compressed, which servers do for drawings (SVG). The other formats already are. */
  sent: number
}

/** The real sizes: reads the files, which the browser already has, rather than a list to keep. */
export async function sizeOf(files: readonly string[]): Promise<FileSizes> {
  const sizes: FileSizes[] = await Promise.all(files.map(sizeOfOne))
  return {
    onDisk: sizes.reduce((sum, size) => sum + size.onDisk, 0),
    sent: sizes.reduce((sum, size) => sum + size.sent, 0),
  }
}

async function sizeOfOne(file: string): Promise<FileSizes> {
  const response: Response = await fetch(addressOf(file))
  if (!response.ok) throw new Error(`${file}: ${response.status}`)
  const content: Blob = await response.blob()
  if (!file.endsWith(".svg") || !("CompressionStream" in window)) {
    return { onDisk: content.size, sent: content.size }
  }
  const compressed: ReadableStream = content.stream().pipeThrough(new CompressionStream("gzip"))
  return { onDisk: content.size, sent: (await new Response(compressed).blob()).size }
}

/** "0.7 KB", "14 KB" */
export function inKilobytes(bytes: number): string {
  const kilobytes: number = bytes / 1000
  return `${kilobytes < 10 ? kilobytes.toFixed(1) : Math.round(kilobytes)} KB`
}
