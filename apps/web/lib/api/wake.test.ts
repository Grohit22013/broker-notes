import { describe, expect, it, vi } from "vitest";

import type { ApiResult } from "./client";
import { WAKE_ERROR, withWakeRetry } from "./wake";

const fail = (status: number, error = "Something went wrong."): ApiResult<string> => ({
  ok: false,
  status,
  error,
});
const opts = { attempts: 4, delayMs: 1 };

describe("withWakeRetry", () => {
  it("retries while the API is waking, then returns the success", async () => {
    const call = vi
      .fn<() => Promise<ApiResult<string>>>()
      .mockResolvedValueOnce(fail(504))
      .mockResolvedValueOnce(fail(0))
      .mockResolvedValueOnce({ ok: true, data: "signed in" });
    await expect(withWakeRetry(call, opts)).resolves.toEqual({ ok: true, data: "signed in" });
    expect(call).toHaveBeenCalledTimes(3);
  });

  it("does not retry real answers such as wrong credentials", async () => {
    const call = vi.fn(async () => fail(401, "Incorrect email or password."));
    await expect(withWakeRetry(call, opts)).resolves.toMatchObject({
      error: "Incorrect email or password.",
    });
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("explains the cold start when the API never wakes", async () => {
    const call = vi.fn(async () => fail(502));
    await expect(withWakeRetry(call, opts)).resolves.toMatchObject({
      ok: false,
      error: WAKE_ERROR,
    });
    expect(call).toHaveBeenCalledTimes(4);
  });
});
