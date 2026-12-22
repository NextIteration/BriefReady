/**
 * Proof Pack, print-to-PDF and backup (integration).
 *
 * PDF uses the browser's own "Save as PDF" in the print dialog, so no new
 * library is needed. Backup is a plain JSON file of the saved projects.
 */

import type { ProjectReview } from "@/types/brief";
import { PROJECT_TYPE_LABELS } from "@/types/brief";
import { makeTitle } from "./adapters";

/* ------------------------------ Proof Pack ------------------------------ */

export type ProofRow = {
  id: string;
  title: string;
  status: string;
  value: string | null; // only for confirmed items
  quote: string | null;
  quoteFound: boolean; // quote appears word-for-word in the request text
};

export function proofRows(review: ProjectReview): ProofRow[] {
  return review.requirements.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    value: r.status === "confirmed" && r.value.trim() ? r.value : null,
    quote: r.status === "missing" ? null : r.supportingQuote,
    quoteFound:
      r.status !== "missing" &&
      Boolean(r.supportingQuote) &&
      review.originalRequest.includes(r.supportingQuote as string),
  }));
}

/** Evidence for every line of the brief, so a freelancer can show the client where it came from. */
export function proofPackToMarkdown(review: ProjectReview): string {
  const rows = proofRows(review);
  const withQuote = rows.filter((r) => r.quote);
  const found = withQuote.filter((r) => r.quoteFound).length;
  const request = review.originalRequest
    .split(/\r?\n/)
    .map((l) => `> ${l}`)
    .join("\n");

  const out: string[] = [
    `# Proof Pack: ${makeTitle(review.originalRequest)}`,
    "",
    `**Project type:** ${PROJECT_TYPE_LABELS[review.projectType]}`,
    "",
    review.isSimulated
      ? "**Source:** a saved example result, not a live AI analysis."
      : "**Source:** live AI analysis. Phone numbers and emails were masked before the request was sent.",
    "",
    `**Quote check:** ${found} of ${withQuote.length} quotes were found word-for-word in the client's request (checked in this browser).`,
    "",
    "## Client's original request",
    "",
    request,
    "",
    "## Evidence for each requirement",
    "",
  ];

  for (const row of rows) {
    out.push(`### ${row.id}: ${row.title}`, "", `**Status:** ${row.status}`, "");
    out.push(`**Agreed value:** ${row.value ?? "To be confirmed"}`, "");
    if (row.quote) {
      out.push(
        `**Client's exact words:**`,
        "",
        `> ${row.quote}`,
        "",
        row.quoteFound
          ? "_Found word-for-word in the request._"
          : "_Not found word-for-word. Check this line._",
        "",
      );
    } else {
      out.push("_The client did not mention this._", "");
    }
  }

  const answers = review.clientAnswers ?? [];
  if (answers.length > 0) {
    out.push("## Client answers added later", "");
    answers.forEach((a, i) => out.push(`${i + 1}. ${a.question}  \n   **${a.answer}**`));
    out.push("");
  }

  const vague = review.vagueTerms ?? [];
  if (vague.length > 0) {
    out.push("## Vague words the client used", "");
    vague.forEach((v) => out.push(`- **${v.term}**, in: "${v.quote}"`));
    out.push("");
  }

  out.push("---", '_Made with BriefReady. Items marked "To be confirmed" are not agreed yet._');
  return out.join("\n");
}

/* ------------------------------ Print / PDF ------------------------------ */

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|\s)_(.+?)_(?=\s|$|[.,;:])/g, "$1<em>$2</em>");
}

/** Tiny converter for the Markdown BriefReady itself produces (headings, quotes, lists, bold). */
export function markdownToHtml(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const html: string[] = [];
  let list: "ul" | "ol" | null = null;
  const close = () => {
    if (list) html.push(`</${list}>`);
    list = null;
  };

  for (const line of lines) {
    const heading = /^(#{1,3}) (.*)$/.exec(line);
    const bullet = /^- (.*)$/.exec(line);
    const numbered = /^\d+\. (.*)$/.exec(line);
    const quote = /^> ?(.*)$/.exec(line);

    if (heading) {
      close();
      html.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
    } else if (bullet || numbered) {
      const kind = bullet ? "ul" : "ol";
      if (list !== kind) {
        close();
        html.push(`<${kind}>`);
        list = kind;
      }
      html.push(`<li>${inline((bullet ?? numbered)![1])}</li>`);
    } else if (quote) {
      close();
      html.push(`<blockquote>${inline(quote[1])}</blockquote>`);
    } else if (line.trim() === "---") {
      close();
      html.push("<hr>");
    } else if (line.trim() === "") {
      close();
    } else {
      close();
      html.push(`<p>${inline(line.trim())}</p>`);
    }
  }
  close();
  return html.join("\n");
}

export function printableHtml(title: string, markdown: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:720px;margin:24px auto;padding:0 16px;color:#1c1c1c;line-height:1.5;font-size:14px}
h1{font-size:22px}h2{font-size:17px;margin-top:22px;border-bottom:1px solid #ddd;padding-bottom:4px}h3{font-size:14px;margin-bottom:2px}
blockquote{margin:4px 0;padding:4px 12px;border-left:3px solid #bbb;color:#444;background:#f6f6f6}
hr{border:0;border-top:1px solid #ddd;margin:20px 0}p{margin:4px 0}
@media print{body{margin:0}h2,h3{break-after:avoid}blockquote,li{break-inside:avoid}}
</style></head><body>${markdownToHtml(markdown)}</body></html>`;
}

/** Opens the browser's print dialog for this document. Choose "Save as PDF" there. */
export function printAsPdf(title: string, markdown: string): boolean {
  try {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(frame);
    const doc = frame.contentWindow?.document;
    if (!doc || !frame.contentWindow) return false;
    doc.open();
    doc.write(printableHtml(title, markdown));
    doc.close();
    const win = frame.contentWindow;
    setTimeout(() => {
      win.focus();
      win.print();
      setTimeout(() => frame.remove(), 1500);
    }, 150);
    return true;
  } catch {
    return false;
  }
}
