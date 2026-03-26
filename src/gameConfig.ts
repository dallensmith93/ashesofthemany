/** Internal game resolution (full HD). Canvas scales with Phaser Scale.FIT. */
export const GAME_WIDTH = 1920;
export const GAME_HEIGHT = 1080;

/**
 * Original tuning used 360px-tall frame. Multiply positions, speeds, and
 * physics sizes by this when using 1080p internal resolution.
 */
export const DESIGN_SCALE = GAME_HEIGHT / 360;
