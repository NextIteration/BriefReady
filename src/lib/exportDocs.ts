/**
 * Proof Pack (integration). PDF download is in pdf.ts.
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
