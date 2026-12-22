import { describe, expect, it } from "vitest";
import { EXAMPLES } from "@/data/examples";
import { analysisToReview } from "./adapters";
import { makeBackup, parseBackup } from "./backup";
import { markdownToHtml, printableHtml, proofPackToMarkdown, proofRows } from "./exportDocs";
import type { StoredProject } from "./storage";

const ex = EXAMPLES[0];
const review = () => analysisToReview(ex.request, ex.projectType, ex.result, "r1");

describe("Proof Pack", () => {
  it("quotes are found word-for-word for every non-missing item", () => {
    const rows = proofRows(review());
    for (const row of rows.filter((r) => r.status !== "missing")) {
      expect(row.quoteFound).toBe(true);
    }
    expect(rows.filter((r) => r.status === "missing").every((r) => r.quote === null)).toBe(true);
  });

  it("never shows a value for items that are not confirmed", () => {
    const rows = proofRows(review());
    expect(rows.filter((r) => r.status !== "confirmed").every((r) => r.value === null)).toBe(true);
    expect(proofPackToMarkdown(review())).toContain("Quote check:");
  });

  it("flags a quote that is no longer in the request", () => {
    const r = review();
    r.originalRequest = "something completely different";
    expect(proofRows(r).some((row) => row.quote && !row.quoteFound)).toBe(true);
  });

  it("says plainly when the source is a saved example", () => {
    const r = { ...review(), isSimulated: true };
    expect(proofPackToMarkdown(r)).toContain("saved example");
  });
});

describe("print HTML", () => {
  it("escapes HTML so client text cannot inject markup", () => {
    const html = markdownToHtml("> <script>alert(1)</script>");
    expect(html).not.toContain("<script>");
    expect(printableHtml("t", "# <b>x</b>")).not.toContain("<b>x</b>");
  });
  it("turns headings, lists and bold into HTML", () => {
    const html = markdownToHtml("## Title\n\n- **a** b\n1. one");
    expect(html).toContain("<h2>Title</h2>");
    expect(html).toContain("<li><strong>a</strong> b</li>");
    expect(html).toContain("<ol>");
  });
});

describe("backup file", () => {
  const stored = (): StoredProject => ({
    id: "r1",
    title: "t",
    createdAt: "2026-12-22T00:00:00Z",
    updatedAt: "2026-12-22T00:00:00Z",
    checklistDone: [],
    review: review(),
  });

  it("round-trips", () => {
    const parsed = parseBackup(makeBackup([stored()]));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.projects[0].id).toBe("r1");
  });

  it("rejects text that is not a backup, and damaged backups", () => {
    expect(parseBackup("not json").ok).toBe(false);
    expect(parseBackup(JSON.stringify({ hello: "world" })).ok).toBe(false);
    const damaged = JSON.parse(makeBackup([stored()]));
    delete damaged.projects[0].review.requirements;
    expect(parseBackup(JSON.stringify(damaged)).ok).toBe(false);
  });

  it("rejects a backup from a newer version", () => {
    const newer = JSON.parse(makeBackup([stored()]));
    newer.version = 99;
    expect(parseBackup(JSON.stringify(newer)).ok).toBe(false);
  });
});
