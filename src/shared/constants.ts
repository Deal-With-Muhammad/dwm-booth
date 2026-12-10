/** Names and addresses used across the site. */
export const APP_NAME = "Booth";
export const SITE_URL = "https://booth.dealwithmuhammad.com";
export const DWM_ORIGIN = "https://dealwithmuhammad.com";

/** The one-line pitch, borrowed from how a real booth is described. */
export const TAGLINE = "Four poses. One strip. Two cities.";

/** Room codes are four letters, with no I or O so they can be read aloud. */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CODE_LENGTH = 4;

export const TIMING = {
  /** Seconds counted down before each shot. */
  countdown: 3,
  /** Milliseconds the flash stays on screen. */
  flash: 220,
  /** Milliseconds a captured shot is held up before the next countdown. */
  review: 1400,
  /** A room with nobody in it is forgotten after this long. */
  roomIdleMs: 30 * 60 * 1000,
} as const;
