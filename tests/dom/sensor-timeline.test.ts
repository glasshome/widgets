import { createEffect, createRoot } from "solid-js";
import { createStore, produce } from "solid-js/store";
import { describe, expect, it } from "vitest";
import { plainTimeline } from "../../src/sensor/utils";

describe("plainTimeline", () => {
  it("hands out a store's own array and follows a history that grows in place", async () => {
    const points = [{ timestamp: 1, state: "1" }];
    const [store, setStore] = createStore({ timeline: points });
    const seen: [boolean, number][] = [];
    const dispose = createRoot((dispose) => {
      createEffect(() => {
        const plain = plainTimeline(store.timeline);
        seen.push([plain === points, plain.length]);
      });
      return dispose;
    });
    await null;
    setStore(produce((s) => void s.timeline.push({ timestamp: 2, state: "2" })));
    await null;
    setStore(
      produce((s) => {
        s.timeline.push({ timestamp: 3, state: "3" });
        s.timeline.splice(0, 1);
      }),
    );
    await null;
    dispose();
    expect(seen).toEqual([
      [true, 1],
      [true, 2],
      [true, 2],
    ]);
  });

  it("returns a plain array as it is", () => {
    const points = [{ timestamp: 1, state: "1" }];
    expect(plainTimeline(points)).toBe(points);
  });
});
