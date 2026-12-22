import { describe, expect, it } from "vitest";
import { EXAMPLES } from "./examples";

describe("example data", () => {
  it("has the three examples", () => {
    expect(EXAMPLES).toHaveLength(3);
  });

  for (const example of EXAMPLES) {
    describe(example.label, () => {
      it("uses every quote word for word from the request", () => {
        for (const item of example.result.items) {
          if (item.quote !== null) {
            expect(example.request, `${item.id} quote`).toContain(item.quote);
          }
        }
        for (const term of example.result.vagueTerms) {
          expect(example.request, `vague term "${term.term}"`).toContain(term.quote);
        }
      });

      it("gives missing items a null quote and a null value", () => {
        const missing = example.result.items.filter((i) => i.status === "missing");
        expect(missing.length).toBeGreaterThan(0);
        for (const item of missing) {
          expect(item.quote, item.id).toBeNull();
          expect(item.value, item.id).toBeNull();
        }
      });

      it("only gives a value to confirmed items", () => {
        for (const item of example.result.items) {
          if (item.status !== "confirmed") expect(item.value, item.id).toBeNull();
        }
      });

      it("points every question at a real item", () => {
        const ids = new Set(example.result.items.map((i) => i.id));
        for (const question of example.result.questions) {
          expect(ids.has(question.itemId), question.id).toBe(true);
        }
      });
    });
  }
});
