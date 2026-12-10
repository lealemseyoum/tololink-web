import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAutosave } from "../src/autosave";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("autosave", () => {
  it("saves once after the last change", async () => {
    const save = vi.fn(async (_v: number) => {});
    const auto = createAutosave(save, { delay: 1000 });
    auto.schedule(1);
    auto.schedule(2);
    expect(auto.state.value).toBe("pending");
    await vi.advanceTimersByTimeAsync(1000);
    expect(save.mock.calls).toEqual([[2]]);
    expect(auto.state.value).toBe("saved");
  });

  it("saves a change made during a save right after it", async () => {
    let finish!: () => void;
    const save = vi.fn((_v: number) => new Promise<void>((r) => (finish = r)));
    const auto = createAutosave(save, { delay: 10 });
    auto.schedule(1);
    await vi.advanceTimersByTimeAsync(10);
    expect(auto.state.value).toBe("saving");
    auto.schedule(2);
    const flushed = auto.flush();
    finish();
    await vi.advanceTimersByTimeAsync(0);
    finish();
    await flushed;
    expect(save.mock.calls).toEqual([[1], [2]]);
    expect(auto.state.value).toBe("saved");
  });

  it("keeps the change after a failure and saves it on retry", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    const onSaved = vi.fn();
    const auto = createAutosave(save, { delay: 10, onSaved });
    auto.schedule(7);
    await vi.advanceTimersByTimeAsync(10);
    expect(auto.state.value).toBe("error");
    expect(auto.error.value).toBe("offline");
    await auto.retry();
    expect(save.mock.calls).toEqual([[7], [7]]);
    expect(onSaved).toHaveBeenCalledWith(7);
    expect(auto.state.value).toBe("saved");
  });
});
