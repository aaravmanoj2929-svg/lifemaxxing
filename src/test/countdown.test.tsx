import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useCountdown } from "../hooks/use-countdown";

afterEach(() => vi.useRealTimers());

describe("countdown", () => {
  it("pauses, resumes and finishes once", () => {
    vi.useFakeTimers();
    const finish = vi.fn();
    const { result, unmount } = renderHook(() => useCountdown(3, finish));
    act(() => result.current.toggle());
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.seconds).toBe(2);
    act(() => result.current.toggle());
    act(() => vi.advanceTimersByTime(10000));
    expect(result.current.seconds).toBe(2);
    act(() => result.current.toggle());
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current.seconds).toBe(0);
    expect(result.current.running).toBe(false);
    expect(finish).toHaveBeenCalledTimes(1);
    act(() => result.current.reset());
    expect(result.current.seconds).toBe(3);
    unmount();
  });
});
