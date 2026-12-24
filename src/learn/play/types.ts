export interface GameResult { won: boolean; score: number; goal: number; mistakes: number }
export type Done = (r: GameResult) => void;
/** A mini-game draws into `host`, calls `done` once, and returns a function that stops it. */
export type MiniGame = (level: number, host: HTMLElement, done: Done) => () => void;
