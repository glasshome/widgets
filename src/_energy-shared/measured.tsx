import { useWidget } from "@glasshome/widget-sdk";
import type { JSX } from "@solidjs/web";
import { type Accessor, createMemo, createSignal, For, onSettled, Show } from "solid-js";

interface Box {
  w: number;
  h: number;
}

const REPORT_BY_MS = 400;
const GUESSES = [
  { at: "small", box: { w: 200, h: 160 } },
  { at: "large", box: { w: 400, h: 320 } },
];

/** The widget's box. Dash 1.6.0 reports none past its 128 observers; then look.css fits a guess to the widget. */
export function Measured(props: { children: (box: Accessor<Box>) => JSX.Element }): JSX.Element {
  const widget = useWidget();
  const [late, setLate] = createSignal(false);
  onSettled(() => {
    const timer = setTimeout(() => setLate(true), REPORT_BY_MS);
    return () => clearTimeout(timer);
  });
  const box = createMemo(() => ({ w: widget.size().width, h: widget.size().height }));
  return (
    <Show
      when={box().w > 0}
      fallback={
        <Show when={late()}>
          <For each={GUESSES}>
            {(guess) => (
              <div class="en-guess" data-at={guess.at}>
                {props.children(() => guess.box)}
              </div>
            )}
          </For>
        </Show>
      }
    >
      {props.children(box)}
    </Show>
  );
}
