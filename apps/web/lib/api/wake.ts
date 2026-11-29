/**
 * The API runs on a free host that sleeps after ~15 idle minutes and takes up to a minute to wake.
 * Sign-in/sign-up are the first calls a visitor makes, so they must survive that cold start:
 * the auth pages start the wake-up as soon as they load, and auth calls retry while the
 * proxy answers "not ready" (502/503/504) or can't connect (status 0).
 */
import type { ApiResult } from "./client";

const WAKING = new Set([0, 502, 503, 504]);

export const WAKE_ERROR =
  "The server is still starting up (the free hosting sleeps when idle). Please try again in a few seconds.";

/** Fire-and-forget ping so the API is waking while the user types. */
export function wakeApi(): void {
  fetch("/api/health", { cache: "no-store" }).catch(() => undefined);
}

/** Runs `call`, retrying while the API is waking up; gives a clear message if it never answers. */
export async function withWakeRetry<T>(
  call: () => Promise<ApiResult<T>>,
  { attempts = 4, delayMs = 4000 }: { attempts?: number; delayMs?: number } = {},
): Promise<ApiResult<T>> {
  let res = await call();
  for (let i = 1; i < attempts && !res.ok && WAKING.has(res.status); i++) {
    await new Promise((r) => setTimeout(r, delayMs));
    res = await call();
  }
  return !res.ok && WAKING.has(res.status) ? { ...res, error: WAKE_ERROR } : res;
}
