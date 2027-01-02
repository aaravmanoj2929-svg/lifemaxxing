import { describe, expect, test } from "bun:test";

import { createSerialQueue } from "./serial-queue";

describe("storage queue", () => {
  test("orders writes and continues after a failure", async () => {
    const enqueue = createSerialQueue();
    const order: string[] = [];
    let release: () => void = () => {};
    const wait = new Promise<void>((resolve) => { release = resolve; });
    const first = enqueue(async () => {
      order.push("first start");
      await wait;
      order.push("first end");
      throw new Error("storage failed");
    });
    const second = enqueue(async () => { order.push("second"); });
    release();
    await expect(first).rejects.toThrow("storage failed");
    await second;
    expect(order).toEqual(["first start", "first end", "second"]);
  });
});
