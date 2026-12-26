/** Shortest pause between two batches: keeps a long run of them under the searches allowed per minute. */
export const BATCH_PAUSE_MS = 8000;

/** Waits 5 s, 10 s, 20 s... plus up to 20% so that several screens don't retry together. */
export function retryDelay(attempt: number, random: number = Math.random()): number {
  return 5000 * 2 ** (attempt - 1) * (1 + 0.2 * random);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
