import { type EntityView, useEntityCommand } from "@glasshome/widget-sdk";
import { createMemo, createSignal } from "solid-js";
import { fire } from "../common/command";

/** How many speakers show before the rest fold away. */
const FEW = 5;
const NOBODY: readonly string[] = [];

/** Everyone the player can play on: itself, then the rest in one order, so a row keeps its place as speakers come and go. */
export const playersAround = (e: EntityView): readonly string[] => [
  ...new Set([e.id, ...(e.options.members ?? []), ...(e.members ?? [])]),
];

/** Who plays together with the player, and the way in and out. */
export function useLink(entity: () => EntityView | undefined) {
  const link = useEntityCommand(entity, "members");
  const [all, setAll] = createSignal(false);
  const own = () => entity()?.id ?? "";
  const along = () => link.value() ?? [own()];
  const plays = (id: string) => along().includes(id);
  const everyone = createMemo(() => {
    const e = entity();
    return e ? playersAround(e) : NOBODY;
  });
  /** The player itself, who plays along and a few more; one that has shown stays. */
  const shown = createMemo<readonly string[]>((last = NOBODY) => {
    const ids = everyone();
    if (all() || ids.length <= FEW + 1) return ids;
    const stays = (id: string) => plays(id) || last.includes(id);
    let room = FEW - ids.filter(stays).length;
    return ids.filter((id) => stays(id) || room-- > 0);
  });
  const follows = () => {
    const leader = entity()?.members?.[0];
    return leader !== undefined && leader !== own();
  };
  const wanted = (id: string) => {
    if (id === own()) return NOBODY;
    return plays(id) ? along().filter((other) => other !== id) : [...along(), id];
  };
  return {
    own,
    plays,
    shown,
    count: () => everyone().length,
    folds: () => shown().length < everyone().length,
    unfold: () => setAll(true),
    /** Whether a press on its key would change anything: the player itself can only leave a group it follows. */
    switches: (id: string) => entity()?.can.members === true && (id !== own() || follows()),
    toggle: (id: string) => fire(link.run(wanted(id))),
  };
}

export type Link = ReturnType<typeof useLink>;
