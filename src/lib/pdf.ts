/**
 * Direct PDF download, with no print dialog and no extra library.
 *
 * Each page is drawn on a canvas, so the browser's own fonts handle every
 * script and symbol (for example the rupee sign), then the pages are put into
 * a PDF file as images.
 */

import { downloadFile } from "./share";

/* -------------------------------- Layout -------------------------------- */

/** A4 in PDF points. */
export const PAGE = { width: 595, height: 842, margin: 48 };

type Run = { text: string; bold: boolean };
type Kind = "h1" | "h2" | "h3" | "p" | "li" | "quote" | "hr" | "gap";
export type Block = { kind: Kind; runs: Run[]; marker?: string };

export type Word = { text: string; bold: boolean; size: number; x: number };
export type Line = { y: number; words: Word[]; height: number; quote: boolean; rule: boolean };

export type Measure = (text: string, size: number, bold: boolean) => number;

const STYLE: Record<Kind, { size: number; before: number; bold: boolean }> = {
  h1: { size: 18, before: 4, bold: true },
  h2: { size: 14, before: 14, bold: true },
  h3: { size: 11.5, before: 10, bold: true },
  p: { size: 10.5, before: 3, bold: false },
  li: { size: 10.5, before: 2, bold: false },
  quote: { size: 10.5, before: 2, bold: false },
  hr: { size: 10.5, before: 8, bold: false },
  gap: { size: 4, before: 0, bold: false },
};

function runsOf(text: string): Run[] {
  const plain = text.replace(/(^|\s)_(.+?)_(?=\s|$|[.,;:])/g, "$1$2");
  return plain
    .split("**")
    .map((part, index) => ({ text: part, bold: index % 2 === 1 }))
    .filter((run) => run.text !== "");
}

/** Reads the Markdown BriefReady itself produces: headings, lists, quotes, bold. */
export function parseBlocks(markdown: string): Block[] {
  return markdown.split(/\r?\n/).map((line): Block => {
    const heading = /^(#{1,3}) (.*)$/.exec(line);
    const list = /^(-|\d+\.) (.*)$/.exec(line);
    const quote = /^> ?(.*)$/.exec(line);

    if (heading) return { kind: `h${heading[1].length}` as Kind, runs: runsOf(heading[2]) };
    if (list) return { kind: "li", runs: runsOf(list[2]), marker: list[1] === "-" ? "•" : list[1] };
    if (quote) return { kind: "quote", runs: runsOf(quote[1]) };
    if (line.trim() === "---") return { kind: "hr", runs: [] };
    if (line.trim() === "") return { kind: "gap", runs: [] };
    return { kind: "p", runs: runsOf(line.trim()) };
  });
}

/** Wraps the text to the page width and splits it into pages, never through a line. */
export function layoutPages(blocks: Block[], measure: Measure): Line[][] {
  const pages: Line[][] = [[]];
  const bottom = PAGE.height - PAGE.margin;
  let y = PAGE.margin;

  const addLine = (words: Word[], height: number, quote: boolean, rule = false) => {
    if (y + height > bottom && pages[pages.length - 1].length > 0) {
      pages.push([]);
      y = PAGE.margin;
    }
    pages[pages.length - 1].push({ y, words, height, quote, rule });
    y += height;
  };

  for (const block of blocks) {
    const style = STYLE[block.kind];
    const height = block.kind === "gap" ? style.size : style.size * 1.45;
    if (pages[pages.length - 1].length > 0) y += style.before;

    if (block.kind === "gap") {
      y += height;
      continue;
    }
    if (block.kind === "hr") {
      addLine([], 10, false, true);
      continue;
    }

    const indent = block.kind === "li" || block.kind === "quote" ? 14 : 0;
    const left = PAGE.margin + indent;
    const right = PAGE.width - PAGE.margin;
    const quote = block.kind === "quote";
    let words: Word[] = block.marker
      ? [{ text: block.marker, bold: false, size: style.size, x: PAGE.margin }]
      : [];
    let x = left;

    const newLine = () => {
      addLine(words, height, quote);
      words = [];
      x = left;
    };

    for (const run of block.runs) {
      const bold = style.bold || run.bold;
      const space = measure(" ", style.size, bold);
      for (const word of run.text.split(/\s+/).filter(Boolean)) {
        // A word longer than a whole line (a long link) is cut into pieces.
        const pieces: string[] = [];
        let piece = "";
        for (const char of word) {
          if (piece && measure(piece + char, style.size, bold) > right - left) {
            pieces.push(piece);
            piece = "";
          }
          piece += char;
        }
        pieces.push(piece);

        for (const part of pieces) {
          const width = measure(part, style.size, bold);
          if (x > left && x + width > right) newLine();
          words.push({ text: part, bold, size: style.size, x });
          x += width + space;
        }
      }
    }
    newLine();
  }

  return pages;
}

/* ------------------------------ PDF writing ------------------------------ */

export type PageImage = { jpeg: Uint8Array; width: number; height: number };

/** A minimal PDF file with one full-page JPEG per page. */
export function buildPdf(images: PageImage[]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;

  const write = (data: string | Uint8Array) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, dictionary: string, stream?: Uint8Array) => {
    offsets[id] = length;
    write(`${id} 0 obj\n${dictionary}\n`);
    if (stream) {
      write("stream\n");
      write(stream);
      write("\nendstream\n");
    }
    write("endobj\n");
  };

  write("%PDF-1.4\n");
  // Objects: 1 catalog, 2 page list, then page, content and image for each page.
  const pageIds = images.map((_, index) => 3 + index * 3);
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(
    2,
    `<< /Type /Pages /Count ${images.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`,
  );

  images.forEach((image, index) => {
    const page = pageIds[index];
    const content = encoder.encode(`q ${PAGE.width} 0 0 ${PAGE.height} 0 0 cm /Im Do Q`);
    object(
      page,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] ` +
        `/Contents ${page + 1} 0 R /Resources << /XObject << /Im ${page + 2} 0 R >> >> >>`,
    );
    object(page + 1, `<< /Length ${content.length} >>`, content);
    object(
      page + 2,
      `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.jpeg.length} >>`,
      image.jpeg,
    );
  });

  const xref = length;
  const count = 3 + images.length * 3;
  write(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) write(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  write(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const file = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    file.set(chunk, at);
    at += chunk.length;
  }
  return file;
}

/* -------------------------------- Browser -------------------------------- */

const SCALE = 2; // sharp enough to print
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function drawPage(lines: Line[]): PageImage {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE.width * SCALE;
  canvas.height = PAGE.height * SCALE;
  const context = canvas.getContext("2d")!;
  context.scale(SCALE, SCALE);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, PAGE.width, PAGE.height);
  context.textBaseline = "top";

  for (const line of lines) {
    if (line.rule) {
      context.fillStyle = "#dddddd";
      context.fillRect(PAGE.margin, line.y + line.height / 2, PAGE.width - PAGE.margin * 2, 0.75);
      continue;
    }
    if (line.quote) {
      context.fillStyle = "#bbbbbb";
      context.fillRect(PAGE.margin, line.y, 2.5, line.height);
    }
    context.fillStyle = "#1c1c1c";
    for (const word of line.words) {
      context.font = `${word.bold ? 700 : 400} ${word.size}px ${FONT}`;
      context.fillText(word.text, word.x, line.y + word.size * 0.2);
    }
  }

  const base64 = canvas.toDataURL("image/jpeg", 0.92).split(",")[1];
  const jpeg = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return { jpeg, width: canvas.width, height: canvas.height };
}

/** Build the PDF and save it straight to the device. Returns false if it could not. */
export function downloadPdf(filename: string, markdown: string): boolean {
  try {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return false;
    const measure: Measure = (text, size, bold) => {
      context.font = `${bold ? 700 : 400} ${size}px ${FONT}`;
      return context.measureText(text).width;
    };
    const pages = layoutPages(parseBlocks(markdown), measure);
    downloadFile(filename, buildPdf(pages.map(drawPage)), "application/pdf");
    return true;
  } catch {
    return false;
  }
}
