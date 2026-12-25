export interface PlayfulButtonColors {
  background?: string
  backgroundLight?: string
  backgroundRaised?: string
  reflection?: string
  text?: string
}

/** The colours of a button that isn't given any. */
export const ORANGE_BUTTON: Required<PlayfulButtonColors> = {
  background: "#ea6148",
  backgroundLight: "#ef664a",
  backgroundRaised: "#bb612b",
  reflection: "rgba(255, 255, 255, 0.75)",
  text: "#fbe1c0",
}

/** For what matters less than the orange button next to it. */
export const DARK_BUTTON: Required<PlayfulButtonColors> = {
  background: "#2c2c2c",
  backgroundLight: "#2f2f2f",
  backgroundRaised: "#222222",
  reflection: "rgba(255, 255, 255, 0.3)",
  text: "#d1d1d1",
}

/** For a setting that is off, on a button that is orange when it is on. */
export const DIMMED_BUTTON: Required<PlayfulButtonColors> = { ...DARK_BUTTON, text: "#afafaf" }
