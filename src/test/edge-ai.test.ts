import { describe, expect, it, vi } from "vitest";

import { consumeSharedQuota, refundSharedQuota } from "../../supabase/functions/ai/quota";
import {
  MAX_BODY_BYTES,
  payloadSafetyText,
  readBoundedJson,
  validatePayload,
} from "../../supabase/functions/ai/request";

describe("AI request validation", () => {
  it("accepts supported shapes and rejects extra or oversized fields", () => {
    expect(validatePayload({ feature: "brain-dump", text: "Plan my week" })).not.toBeNull();
    expect(validatePayload({ feature: "brain-dump", text: "x", extra: "x" })).toBeNull();
    expect(validatePayload({ feature: "brain-dump", text: "x".repeat(2001) })).toBeNull();
    expect(
      validatePayload({
        feature: "practice-room",
        scenario: "speech",
        prompt: "Hello",
        turn: 6,
        history: [],
      }),
    ).toBeNull();
    expect(
      validatePayload({ feature: "photo-to-plan", imageBase64: "!!!!", mimeType: "image/png" }),
    ).toBeNull();
    expect(
      validatePayload({
        feature: "snap-to-tasks",
        imageBase64: "YWJjZA==",
        mimeType: "image/jpeg",
        note: "Blue circles only",
      }),
    ).not.toBeNull();
    expect(
      validatePayload({
        feature: "room-reset",
        imageBase64: "YWJjZA==",
        mimeType: "image/jpeg",
      }),
    ).not.toBeNull();
    expect(
      validatePayload({
        feature: "room-reset",
        imageBase64: "YWJjZA==",
        mimeType: "image/webp",
      }),
    ).toBeNull();
    expect(
      validatePayload({
        feature: "unstick",
        blocker: "Time",
        minutesAvailable: 15,
        currentTasks: ["Read"],
        startedTasks: [],
      }),
    ).not.toBeNull();
  });

  it("checks nested text without including image data", () => {
    const text = payloadSafetyText({
      feature: "practice-room",
      history: [{ role: "user", text: "hurt\nmyself" }],
      imageBase64: "secret-image",
    });
    expect(text).toContain("hurt\nmyself");
    expect(text).not.toContain("secret-image");
  });

  it("bounds request bodies before parsing", async () => {
    const request = new Request("https://example.test", {
      method: "POST",
      body: "x".repeat(MAX_BODY_BYTES + 1),
    });
    await expect(readBoundedJson(request)).rejects.toThrow("body_too_large");
    const valid = new Request("https://example.test", {
      method: "POST",
      body: '{"feature":"brain-dump","text":"ok"}',
    });
    await expect(readBoundedJson(valid)).resolves.toEqual({ feature: "brain-dump", text: "ok" });
  });
});

describe("shared AI quota", () => {
  it("reserves and releases the same counter and reservation keys", async () => {
    const commands: string[][] = [];
    const fetcher = (async (_url: unknown, options?: RequestInit) => {
      commands.push(JSON.parse(String(options?.body)) as string[]);
      return Response.json({ result: 1 });
    }) as typeof fetch;
    expect(
      await consumeSharedQuota(
        "user",
        "2027-01-01",
        10,
        "https://redis.test",
        "token",
        fetcher,
        "request",
      ),
    ).toEqual({ allowed: true, remaining: 9 });
    expect(
      await refundSharedQuota(
        "user",
        "2027-01-01",
        "request",
        "https://redis.test",
        "token",
        fetcher,
      ),
    ).toBe(true);
    expect(commands[0]!.slice(2, 5)).toEqual(commands[1]!.slice(2, 5));
  });
  it("handles allowed, exhausted and unavailable counters", async () => {
    const mock = (result: unknown) => vi.fn(async () => Response.json({ result })) as typeof fetch;
    expect(
      await consumeSharedQuota("user", "2027-01-01", 10, "https://redis.test", "token", mock(10)),
    ).toEqual({ allowed: true, remaining: 0 });
    expect(
      await consumeSharedQuota("user", "2027-01-01", 10, "https://redis.test", "token", mock(-1)),
    ).toEqual({ allowed: false, remaining: 0 });
    expect(
      await consumeSharedQuota("user", "2027-01-01", 10, undefined, undefined, mock(1)),
    ).toBeNull();
    expect(
      await consumeSharedQuota(
        "user",
        "2027-01-01",
        10,
        "https://redis.test",
        "token",
        mock("bad"),
      ),
    ).toBeNull();
  });
});
