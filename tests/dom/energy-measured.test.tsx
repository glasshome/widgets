import { useFakeTime } from "@glasshome/ui/testing";
import { Widget } from "@glasshome/widget-sdk";
import { render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { Measured } from "../../src/_energy-shared/measured";

// Nothing reports a size here, the way Dash 1.6.0 leaves a widget past its 128 observers.
function unreported() {
  const view = render(() => (
    <Widget>
      <Measured>{(box) => <p>{`${box().w} by ${box().h}`}</p>}</Measured>
    </Widget>
  ));
  return () => {
    flush();
    return [...view.container.querySelectorAll("p")].map((p) => p.textContent);
  };
}

describe("an energy widget whose size nobody reports", () => {
  beforeEach(() => {
    useFakeTime();
  });

  test("it leaves its size a moment to arrive", async () => {
    const drawn = unreported();
    await vi.advanceTimersByTimeAsync(200);
    expect(drawn()).toEqual([]);
  });

  test("it then draws a small and a large face for the stylesheet to choose from", async () => {
    const drawn = unreported();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(drawn()).toEqual(["200 by 160", "400 by 320"]);
  });
});
