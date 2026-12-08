import type { EntityCommand } from "@glasshome/widget-sdk";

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
  return () => (command.dragging() || command.busy() ? command.value() : (reported() ?? undefined));
}
