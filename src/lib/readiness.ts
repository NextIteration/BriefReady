import type { Item, Status } from "./types";

export function getReadiness(items: readonly Item[]) {
  const counts: Record<Status, number> = {
    confirmed: 0,
    unclear: 0,
    missing: 0,
  };

  for (const item of items) {
    counts[item.status]++;
  }

  const blockers = items.filter(
    (item) =>
      item.importance === "critical" &&
      item.status !== "confirmed"
  );

  return {
    ready: blockers.length === 0,
    counts,
    blockers,
  };
}