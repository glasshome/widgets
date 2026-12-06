import type { EntityCommand } from "@glasshome/widget-sdk";
import { createSignal } from "solid-js";

const ignore = () => {};

/** Runs a command whose failure the host already tells the homeowner about; a timeout shows the report again. */
export function fire(run: Promise<void>): void {
  void run.catch(ignore);
}

/** A group's reading, or the value sent while the command waits for the home. */
export function shownValue<V>(
  command: EntityCommand<V>,
  reported: () => V | null | undefined,
): () => V | undefined {
  return () => (command.busy() ? command.value() : (reported() ?? undefined));
}

/** A value a finger drags: shown at once while it moves, kept until the command it runs settles. */
export function useDrag<V>(command: EntityCommand<V>, reported: () => V | null | undefined) {
  const [held, setHeld] = createSignal<{ value: V }>();
  const [dragging, setDragging] = createSignal(false);
  const sent = shownValue(command, reported);
  let drags = 0;
  return {
    value: (): V | undefined => {
      const h = held();
      return h ? h.value : sent();
    },
    /** The dragged or sent value while a finger moves or the command waits, else null. */
    moving: (): V | null => {
      const h = held();
      if (h) return h.value;
      return command.busy() ? (command.value() ?? null) : null;
    },
    dragging,
    hold: (value: V) => {
      drags++;
      setHeld({ value });
      setDragging(true);
    },
    run: (value: V): Promise<void> => {
      setDragging(false);
      const mine = drags;
      return command
        .run(value)
        .catch(ignore)
        .finally(() => {
          if (mine === drags) setHeld(undefined);
        });
    },
  };
}
