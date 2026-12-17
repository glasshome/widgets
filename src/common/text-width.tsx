import { type JSX } from "@solidjs/web";
import { createSignal, For, onSettled } from "solid-js";

export interface TextWidths {
  /** Rendered width of `text` in the probe's font; a per-character estimate until the first measurement lands. */
  widthOf: (text: string) => number;
  widest: (texts: readonly string[]) => number;
  /** Hidden copies of the texts, set in the font `class` or the element it sits in gives them. */
  Probe: (props: { texts: readonly string[]; class?: string }) => JSX.Element;
}

const ESTIMATE_EM = 0.6;
const PROBE_STYLE: JSX.CSSProperties = {
  position: "absolute",
  top: "0",
  left: "0",
  display: "flex",
  "flex-direction": "column",
  "align-items": "flex-start",
  visibility: "hidden",
  "pointer-events": "none",
  "white-space": "nowrap",
};

/** Text widths measured in the widget's own font, since a label's width follows the language. `fontPx` sizes the estimate only. */
export function createTextWidths(fontPx: () => number): TextWidths {
  const [measured, setMeasured] = createSignal<ReadonlyMap<string, number>>(new Map());
  const widthOf = (text: string) => measured().get(text) ?? text.length * ESTIMATE_EM * fontPx();
  const widest = (texts: readonly string[]) =>
    texts.reduce((max, t) => Math.max(max, widthOf(t)), 0);

  function Probe(props: { texts: readonly string[]; class?: string }) {
    const targets = new Map<Element, string>();
    const ro =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver((entries) => {
            const next = new Map(measured());
            let changed = false;
            for (const entry of entries) {
              const text = targets.get(entry.target);
              if (text === undefined) continue;
              const width = entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
              if (Math.abs((next.get(text) ?? -1) - width) < 0.1) continue;
              next.set(text, width);
              changed = true;
            }
            if (changed) setMeasured(next);
          });
    onSettled(() => () => ro?.disconnect());
    return (
      <div class={props.class} style={PROBE_STYLE} aria-hidden="true">
        <For each={[...new Set(props.texts)]}>
          {(text) => (
            <span
              ref={(el: HTMLSpanElement) => {
                targets.set(el, text);
                ro?.observe(el);
              }}
            >
              {text}
            </span>
          )}
        </For>
      </div>
    );
  }

  return { widthOf, widest, Probe };
}
