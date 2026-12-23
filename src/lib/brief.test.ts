import { describe, expect, it } from "vitest";
import bakery from "@/data/examples/bakery.json";
import { EXAMPLE_PRESETS, runSimulatedAnalysis } from "@/data/mockSamples";
import type { ProjectReview } from "@/types/brief";
import { analysisToReview, mapCategory, reviewToProject } from "./adapters";
import {
  briefToMarkdown,
  briefToText,
  buildBrief,
  buildChecklist,
  checklistToText,
  TBC,
} from "./brief";
import type { Item, Project } from "./types";

function projectFrom(items: Item[], checklistDone: string[] = []): Project {
  return {
    id: "test",
    title: "Test project",
    createdAt: "2026-12-21T00:00:00.000Z",
    updatedAt: "2026-12-21T00:00:00.000Z",
    projectType: "website",
    request: "Test request",
    checklistDone,
    items,
    questions: [],
    vagueTerms: [],
    blockedGuesses: 0,
  };
}

function item(overrides: Partial<Item> & Pick<Item, "id" | "title">): Item {
  return {
    category: "feature",
    status: "confirmed",
    importance: "important",
    value: "A value",
    quote: "a quote",
    scope: "in_scope",
    ...overrides,
  };
}

const bakeryProject = (): Project =>
  ({
    ...bakery.result,
    id: "bakery",
    title: "Bakery",
    createdAt: "2026-12-21T00:00:00.000Z",
    updatedAt: "2026-12-21T00:00:00.000Z",
    projectType: bakery.projectType,
    request: bakery.request,
    checklistDone: [],
  }) as Project;

describe("brief (bakery example)", () => {
  it("shows To be confirmed for Deadline and Budget", () => {
    const text = briefToText(buildBrief(bakeryProject()));
    expect(text).toContain(`Deadline: ${TBC}`);
    expect(text).toContain(`Budget: ${TBC}`);
  });

  it("shows a value only for confirmed items", () => {
    const text = briefToText(buildBrief(bakeryProject()));
    expect(text).toContain("Show the menu: Menu displayed on the website");
    expect(text).toContain(`Simple design: ${TBC}`);
  });

  it("puts the client's exact words and the open questions in the Markdown", () => {
    const markdown = briefToMarkdown(buildBrief(bakeryProject()));
    expect(markdown).toContain('client said: "menu kanikkanam"');
    expect(markdown).toContain("## Open questions for the client");
    expect(markdown).toContain("Is there a date you need the website by?");
  });
});

describe("brief rules", () => {
  it("never shows the value of an unclear or missing item", () => {
    const project = projectFrom([
      item({ id: "REQ-1", title: "Unclear thing", status: "unclear", value: "SECRET GUESS" }),
      item({ id: "REQ-2", title: "Missing thing", status: "missing", value: "SECRET GUESS", quote: null }),
    ]);
    const text = briefToText(buildBrief(project));
    expect(text).not.toContain("SECRET GUESS");
    expect(text).toContain(`Unclear thing: ${TBC}`);
    expect(text).toContain(`Missing thing: ${TBC}`);
  });

  it("lists out-of-scope items only when the client said so", () => {
    const project = projectFrom([
      item({ id: "REQ-1", title: "Blog", scope: "out_of_scope", quote: "no blog please" }),
      item({ id: "REQ-2", title: "Shop", scope: "out_of_scope", quote: null, status: "missing", value: null }),
    ]);
    const text = briefToText(buildBrief(project));
    expect(text).toContain("OUT OF SCOPE");
    expect(text).toContain("Blog");
    expect(text).not.toContain("Shop");
  });

  it("does not let an unconfirmed checklist row be ticked", () => {
    const project = projectFrom(
      [
        item({ id: "REQ-1", title: "Menu page", status: "confirmed" }),
        item({ id: "REQ-2", title: "Blog", status: "unclear", value: null }),
      ],
      ["REQ-1", "REQ-2"],
    );
    const rows = buildChecklist(project);
    expect(rows.find((r) => r.id === "REQ-1")?.done).toBe(true);
    expect(rows.find((r) => r.id === "REQ-2")?.done).toBe(false);
    expect(checklistToText(rows)).toContain(`[ ] Blog: ${TBC}`);
  });
});

describe("mapCategory", () => {
  it("maps Arun's free-text categories by keyword", () => {
    expect(mapCategory("Timeline & Budget")).toBe("deadline");
    expect(mapCategory("Design")).toBe("design");
    expect(mapCategory("Scope")).toBe("deliverable");
    expect(mapCategory("Technical")).toBe("feature");
    expect(mapCategory("Something else entirely")).toBe("other");
  });

  it("does not hide payment items inside the Budget key fact", () => {
    expect(mapCategory("Payments")).not.toBe("budget");
  });
});

describe("reviewToProject", () => {
  it("never turns a missing item into a confirmed one", async () => {
    for (const preset of EXAMPLE_PRESETS) {
      const review = await runSimulatedAnalysis(preset.requestText, preset.projectType);
      const project = reviewToProject(review);
      const byId = new Map(project.items.map((i) => [i.id, i]));
      for (const requirement of review.requirements) {
        const converted = byId.get(requirement.id);
        expect(converted?.status).toBe(requirement.status);
        if (requirement.status === "missing") {
          expect(converted?.status).not.toBe("confirmed");
          expect(converted?.quote).toBeNull();
          expect(converted?.value).toBeNull();
        }
        if (requirement.status !== "confirmed") expect(converted?.value).toBeNull();
      }
    }
  });

  it("drops a quote and a value that were wrongly attached to a missing item", () => {
    const review: ProjectReview = {
      id: "r1",
      projectType: "website",
      originalRequest: "We want a site",
      analyzedAt: "2026-12-21T00:00:00.000Z",
      isSimulated: false,
      simulationNotice: "",
      requirements: [
        {
          id: "REQ-1",
          title: "Hosting",
          category: "Technical",
          status: "missing",
          importance: "high",
          value: "AWS",
          supportingQuote: "We want a site",
        },
      ],
      questions: [],
      deliverables: [],
    };
    const [converted] = reviewToProject(review).items;
    expect(converted.status).toBe("missing");
    expect(converted.quote).toBeNull();
    expect(converted.value).toBeNull();
    expect(converted.importance).toBe("critical");
  });

  it("round-trips through analysisToReview without changing any status", () => {
    const review = analysisToReview(bakery.request, "website", bakery.result as never);
    const project = reviewToProject(review);
    expect(project.items.map((i) => i.status)).toEqual(bakery.result.items.map((i) => i.status));
    for (const requirement of review.requirements) {
      if (requirement.supportingQuote && requirement.quoteOffset) {
        const { start, end } = requirement.quoteOffset;
        expect(bakery.request.slice(start, end)).toBe(requirement.supportingQuote);
      }
    }
  });
});
