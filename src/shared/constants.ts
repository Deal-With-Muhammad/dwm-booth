/** Names and addresses used across the site. */
export const APP_NAME = "Booth";
export const SITE_URL = "https://booth.dealwithmuhammad.com";
export const DWM_ORIGIN = "https://dealwithmuhammad.com";

/** The one-line pitch. */
export const TAGLINE = "Take your photos inside a washing machine.";

/** Room codes are four letters, with no I or O so they can be read aloud. */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CODE_LENGTH = 4;

export const TIMING = {
  /** A room with nobody in it is forgotten after this long. */
  roomIdleMs: 30 * 60 * 1000,
} as const;
