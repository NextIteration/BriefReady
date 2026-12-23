import { expect, it } from "vitest";
import { EXAMPLES } from "@/data/examples";
import { analysisToReview, syncDeliverables } from "./adapters";

it("keeps the checklist in step with edited requirements", () => {
  const ex = EXAMPLES[0];
  const { requirements, deliverables } = analysisToReview(ex.request, ex.projectType, ex.result, "r");
  const [first, second] = deliverables;
  const extra = { id: "hand-made", title: "Extra", status: "confirmed" as const };
  const after = requirements
    .filter((r) => `del-${r.id}` !== first.id)
    .map((r) => (`del-${r.id}` === second.id ? { ...r, title: "Renamed", status: "missing" as const } : r));

  const rows = syncDeliverables([...deliverables, extra], requirements, after);
  expect(rows.some((d) => d.id === first.id)).toBe(false);
  expect(rows.find((d) => d.id === second.id)).toMatchObject({ title: "Renamed", status: "unresolved" });
  expect(rows).toContainEqual(extra);
  expect(rows).toHaveLength(deliverables.length);
});
