import { useId, useState } from "react";
import { AnalysisProgress } from "@/components/AnalysisProgress";

import type { Item, Question } from "@/lib/types";

import {
  getPendingQuestions,
  buildClientMessage,
  type RankedQuestion,
} from "@/lib/questions";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";

import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";

import { Textarea } from "@/components/ui/textarea";
import { CopyIcon } from "lucide-react";

export type TypedAnswer = { question: string; answer: string };

type Props = {
  items: readonly Item[];
  questions: readonly Question[];
  /**
   * Integration (optional): when given, the panel shows a "Save & Review" button.
   * Answers go to this function; it returns a message to show.
   * Questions that are follow-ups (new gaps after earlier answers) get a badge.
   */
  onSaveAnswers?: (
    answers: TypedAnswer[],
  ) => Promise<{ ok: boolean; message: string }>;
  followUpIds?: readonly string[];
};

function QuestionCard({
  entry,
  isFollowUp,
  canSave,
  onAnswer,
}: {
  entry: RankedQuestion;
  isFollowUp: boolean;
  canSave: boolean;
  onAnswer: (answer: string | null) => void;
}) {
  const { question, item, options } = entry;

  const [choice, setChoice] = useState("");
  const [otherText, setOtherText] = useState("");
  const groupId = useId();

  const choices = [...options, "Other"];
  const otherIndex = String(choices.length - 1);

  function report(nextChoice: string, nextOther: string) {
    if (nextChoice === "") return onAnswer(null);
    if (nextChoice === otherIndex) return onAnswer(nextOther.trim());
    return onAnswer(choices[Number(nextChoice)]);
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">

          <Badge
            variant={
              item.importance === "critical"
                ? "destructive"
                : "secondary"
            }
            className="capitalize"
          >
            {item.importance}
          </Badge>

          <Badge
            variant="outline"
            className="capitalize"
          >
            {item.category}
          </Badge>

          {isFollowUp && (
            <Badge variant="secondary">
              Follow-up
            </Badge>
          )}

        </div>

        <CardTitle>
          {question.text}
        </CardTitle>

        <p className="text-sm text-muted-foreground">
          <strong>Why it matters:</strong>
          {" "}{question.why}
        </p>
      </CardHeader>

      <CardContent className="space-y-3">

        <p className="text-xs font-medium
                      text-muted-foreground">
          Possible meanings, not facts
        </p>

        <RadioGroup
          value={choice}
          onValueChange={(value) => {
            setChoice(value);
            report(value, otherText);
          }}
          aria-label={question.text}
          className="flex flex-wrap gap-2"
        >
          {choices.map((option, index) => {
            const id = `${groupId}-${index}`;

            return (
              <div
                key={id}
                className="flex min-h-11 items-center gap-2.5 rounded-lg border border-input bg-card px-3 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/10"
              >
                <RadioGroupItem
                  id={id}
                  value={String(index)}
                />

                <label
                  htmlFor={id}
                  className="flex-1 cursor-pointer py-2.5 text-sm"
                >
                  {option}
                </label>
              </div>
            );
          })}
        </RadioGroup>

        {choice === otherIndex && (
          <Textarea
            value={otherText}
            onChange={(event) => {
              setOtherText(event.target.value);
              report(choice, event.target.value);
            }}
            placeholder="Type the client's own answer"
            aria-label={`Other answer for: ${question.text}`}
          />
        )}

        {choice !== "" && (
          <p className="text-xs text-muted-foreground">
            {canSave
              ? "Press Save & Review to add this answer. Nothing is confirmed until the review is updated."
              : "Draft selection only — this does not confirm the requirement."}
          </p>
        )}

      </CardContent>
    </Card>
  );
}

export function QuestionsPanel({
  items,
  questions,
  onSaveAnswers,
  followUpIds = [],
}: Props) {
  const pending = getPendingQuestions(items, questions);

  // What the user has picked or typed so far, by question id.
  const [typed, setTyped] = useState<Record<string, TypedAnswer>>({});
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const touched = Object.values(typed);

  function setAnswer(
    entry: RankedQuestion,
    answer: string | null,
  ) {
    setTyped((previous) => {
      const next = { ...previous };
      if (answer === null) delete next[entry.question.id];
      else
        next[entry.question.id] = {
          question: entry.question.text,
          answer,
        };
      return next;
    });
    setSaveResult(null);
  }

  async function save() {
    if (!onSaveAnswers) return;
    setSaving(true);
    const result = await onSaveAnswers(touched);
    setSaving(false);
    setSaveResult(result);
    if (result.ok) setTyped({});
  }

  const message = buildClientMessage(pending);

  const [feedback, setFeedback] = useState<{
    message: string;
    status: "copied" | "error";
  } | null>(null);

  const status =
    feedback?.message === message
      ? feedback.status
      : null;

  async function copyMessage() {
    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard unavailable");
      }

      await navigator.clipboard.writeText(message);

      setFeedback({
        message,
        status: "copied",
      });
    } catch {
      setFeedback({
        message,
        status: "error",
      });
    }
  }

  const hasBlockers = items.some(
    (item) =>
      item.importance === "critical" &&
      item.status !== "confirmed"
  );

  return (
    <section className="space-y-6">

      <div className="flex flex-wrap items-center
                      justify-between gap-3">

        <div>
          <p className="text-sm text-muted-foreground">
            {pending.length} pending questions
            · Critical first
          </p>
        </div>

        <Button
          type="button"
          variant="copy"
          onClick={() => void copyMessage()}
          disabled={pending.length === 0}
        >
          <CopyIcon className="size-4" />
          Copy client message
        </Button>

      </div>

      {pending.length === 0 ? (
        <Card>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {hasBlockers
                ? "Critical blockers remain, but no questions are available. Review the blockers before proceeding."
                : "No pending client questions."}
            </p>
          </CardContent>
        </Card>
      ) : (
        pending.map((entry) => (
          <QuestionCard
            key={JSON.stringify([
              entry.question.id,
              entry.question.text,
              entry.options,
            ])}
            entry={entry}
            isFollowUp={followUpIds.includes(entry.question.id)}
            canSave={Boolean(onSaveAnswers)}
            onAnswer={(answer) => setAnswer(entry, answer)}
          />
        ))
      )}

      {onSaveAnswers && pending.length > 0 && (
        <div className="space-y-2">
          <Button
            type="button"
            onClick={() => void save()}
            disabled={saving || touched.length === 0}
          >
            {saving
              ? "Updating review…"
              : `Save & Review (${touched.length} answer${touched.length === 1 ? "" : "s"})`}
          </Button>

          <AnalysisProgress active={saving} />

          {saveResult && (
            <p
              role={saveResult.ok ? "status" : "alert"}
              className={
                saveResult.ok
                  ? "text-sm text-green-700 dark:text-green-400"
                  : "text-sm text-destructive"
              }
            >
              {saveResult.message}
            </p>
          )}
        </div>
      )}

      {status === "copied" && (
        <p
          role="status"
          className="text-sm text-green-700 dark:text-green-400"
        >
          Client message copied successfully.
        </p>
      )}

      {status === "error" && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            Clipboard access failed.
            Select and copy the message below manually.
          </p>

          <Textarea
            value={message}
            readOnly
            aria-label="Client message"
            onFocus={(event) =>
              event.currentTarget.select()
            }
            className="min-h-48"
          />
        </div>
      )}

    </section>
  );
}

export default QuestionsPanel;