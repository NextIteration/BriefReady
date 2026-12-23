import { describe, expect, it } from "vitest";
import { PAGE, buildPdf, layoutPages, parseBlocks, type Measure } from "./pdf";

// Every character is half the font size wide.
const measure: Measure = (text, size) => text.length * size * 0.5;

const textOf = (pages: ReturnType<typeof layoutPages>) =>
  pages.flat().map((line) => line.words.map((word) => word.text).join(" "));

describe("PDF layout", () => {
  it("reads headings, lists, quotes and bold, without the markdown signs", () => {
    const blocks = parseBlocks("## Title\n- **a** b\n> said\n_Found._");
    expect(blocks.map((b) => b.kind)).toEqual(["h2", "li", "quote", "p"]);
    expect(blocks[1].runs).toEqual([
      { text: "a", bold: true },
      { text: " b", bold: false },
    ]);
    expect(blocks[3].runs[0].text).toBe("Found.");
  });

  it("keeps every word inside the page, including very long ones", () => {
    const pages = layoutPages(parseBlocks(`${"word ".repeat(100)}\n${"x".repeat(400)}`), measure);
    for (const line of pages.flat()) {
      for (const word of line.words) {
        expect(word.x + measure(word.text, word.size, word.bold)).toBeLessThanOrEqual(
          PAGE.width - PAGE.margin + 0.01,
        );
      }
    }
    expect(textOf(pages).join("").replace(/[^x]/g, "")).toHaveLength(400);
  });

  it("starts a new page instead of running off the bottom", () => {
    const pages = layoutPages(parseBlocks("line\n".repeat(120)), measure);
    expect(pages.length).toBeGreaterThan(1);
    for (const line of pages.flat()) {
      expect(line.y + line.height).toBeLessThanOrEqual(PAGE.height - PAGE.margin);
    }
  });
});

describe("PDF file", () => {
  it("has one page per image and correct object offsets", () => {
    const image = { jpeg: new Uint8Array([1, 2, 3]), width: 10, height: 10 };
    const text = new TextDecoder("latin1").decode(buildPdf([image, image]));
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Count 2");
    const xref = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(xref, xref + 4)).toBe("xref");
    const offsets = [...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
    offsets.forEach((offset, index) => {
      expect(text.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true);
    });
  });
});
