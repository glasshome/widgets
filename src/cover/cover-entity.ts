import type { EntityView } from "@glasshome/widget-sdk";

export type CoverCapabilities = {
  canOpen: boolean;
  canClose: boolean;
  canStop: boolean;
  canSetPosition: boolean;
  canOpenTilt: boolean;
  canCloseTilt: boolean;
  canSetTiltPosition: boolean;
};

export function getCoverCapabilities(entity: EntityView | undefined): CoverCapabilities {
  const can = entity?.can ?? {};
  // Covers that report no features can at least open and close.
  const opens = can.open === true || !Object.values(can).some(Boolean);
  const tilts = can.tilt === true;
  // A step of 100 is slats that only open and close.
  const stepped = entity?.range.tilt?.step === 100;
  return {
    canOpen: opens,
    canClose: opens,
    canStop: can.stop === true,
    canSetPosition: can.position === true,
    canOpenTilt: tilts,
    canCloseTilt: tilts,
    canSetTiltPosition: tilts && !stepped,
  };
}

export function getCoverPosition(entity: EntityView | undefined): number | null {
  return entity?.position ?? null;
}

export function getCoverTiltPosition(entity: EntityView | undefined): number | null {
  return entity?.tilt ?? null;
}

// State-based, not position-based: position-less covers (garage doors,
// gates) only report open/closed.
export function isCoverOpen(entity: EntityView): boolean {
  return entity.state !== null && entity.state !== "closed";
}

export function isCoverFullyOpen(entity: EntityView): boolean {
  const position = getCoverPosition(entity);
  return position === null ? entity.state === "open" : position === 100;
}

export function isCoverFullyClosed(entity: EntityView): boolean {
  const position = getCoverPosition(entity);
  return position === null ? entity.state === "closed" : position === 0;
}

export type CoverMovement = "opening" | "closing";

export function getCoverMovement(entities: readonly EntityView[]): CoverMovement | null {
  if (entities.some((e) => e.state === "opening")) return "opening";
  if (entities.some((e) => e.state === "closing")) return "closing";
  return null;
}

export type CoverTap = "open" | "close" | "stop";

// A moving cover stops; a group moves together, towards closed while any is open.
export function coverTap(entities: readonly EntityView[]): CoverTap {
  const movement = getCoverMovement(entities);
  const canStop = entities.some((e) => getCoverCapabilities(e).canStop);
  if (entities.length === 1 && movement !== null && canStop) return "stop";
  return entities.some(isCoverOpen) ? "close" : "open";
}
