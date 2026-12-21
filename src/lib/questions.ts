import type { Item, Question } from "./types";

const topicOrder: Record<Item["category"], number> = {
  deliverable: 0,
  feature: 0,
  budget: 0,
  deadline: 1,
  content: 2,
  design: 3,
  other: 4,
};

const priority: Record<Item["importance"], number> = {
  critical: 0,
  important: 1,
  optional: 2,
};

export type RankedQuestion = {
  question: Question;
  item: Item;
  options: string[];
};

function cleanOptions(options: readonly string[]) {
  const seen = new Set<string>();

  return options
    .map((option) => option.trim())
    .filter((option) => {
      const key = option.toLowerCase();

      if (!key || key === "other" || seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    })
    .slice(0, 3);
}

export function getPendingQuestions(
  items: readonly Item[],
  questions: readonly Question[]
): RankedQuestion[] {
  const itemById = new Map(
    items.map((item) => [item.id, item])
  );

  const pending: RankedQuestion[] = [];

  for (const question of questions) {
    const item = itemById.get(question.itemId);

    if (!item || item.status === "confirmed") {
      continue;
    }

    pending.push({
      question,
      item,
      options: cleanOptions(question.options),
    });
  }

  return pending.sort((a, b) => {
    const aCritical =
      a.item.importance === "critical" ? 0 : 1;

    const bCritical =
      b.item.importance === "critical" ? 0 : 1;

    return (
      aCritical - bCritical ||

      topicOrder[a.item.category] -
      topicOrder[b.item.category] ||

      priority[a.item.importance] -
      priority[b.item.importance]
    );
  });
}

export function buildClientMessage(
  pending: readonly RankedQuestion[]
): string {
  if (pending.length === 0) {
    return "";
  }

  const numbered = pending.map(
    ({ question, options }, index) => {
      const choices = [
        ...options,
        "Other (please specify)",
      ];

      return [
        `${index + 1}. ${question.text}`,
        `   Possible options: ${choices.join(" / ")}`,
      ].join("\n");
    }
  );

  return [
    "Hi! Thank you for sharing your project requirements.",

    "Before I finalise the project scope, could you please clarify the following?",

    ...numbered,

    "Please reply with your preferred options or your own answers. Thank you!",
  ].join("\n\n");
}