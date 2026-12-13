import type { TranslationTools } from "@glasshome/widget-sdk";

/** Home Assistant keeps a scene's last run as its state, so this holds on every screen. */
function lastRan(tools: TranslationTools, states: (string | null)[]): string | undefined {
  const stamps = states
    .flatMap((s) => (s === null ? [] : [new Date(s).getTime()]))
    .filter((t) => !Number.isNaN(t));
  if (stamps.length === 0) return undefined;
  const at = new Date(Math.max(...stamps));
  const time = tools.formatDate(at, { hour: "numeric", minute: "2-digit" });
  if (at.toDateString() === new Date().toDateString()) return tools.t("eyebrow.ran-at", { time });
  const day = tools.formatDate(at, { weekday: "short" });
  return tools.t("eyebrow.ran-on", { day, time });
}

export function sceneEyebrow(
  tools: TranslationTools,
  input: { states: (string | null)[] },
): string | undefined {
  const ran = lastRan(tools, input.states);
  if (ran) return ran;
  const count = input.states.length;
  if (count === 1) return tools.t("name.one");
  return tools.t("eyebrow.count", { count });
}
