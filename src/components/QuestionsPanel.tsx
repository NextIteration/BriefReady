import { useId, useState } from "react";
import { Check, CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { AnalysisProgress } from "@/components/AnalysisProgress";
import { copyText } from "@/lib/share";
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
import { Textarea } from "@/components/ui/textarea";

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
  value,
  disabled,
  onAnswer,
}: {
  entry: RankedQuestion;
  isFollowUp: boolean;
  canSave: boolean;
  value: string;
  disabled: boolean;
  onAnswer: (answer: string | null) => void;
}) {
  const { question, item } = entry;
  const inputId = useId();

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

      <CardContent className="space-y-2">
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-muted-foreground"
        >
          Client&apos;s answer
        </label>

        <Textarea
          id={inputId}
          value={value}
          disabled={disabled}
          rows={3}
          onChange={(event) => {
            const raw = event.target.value;
            onAnswer(raw.trim() === "" ? null : raw);
          }}
          placeholder="Paste or type the client's response here..."
          aria-label={`Answer for: ${question.text}`}
          className="min-h-20 resize-y border-border bg-surface-input text-sm leading-relaxed focus-visible:border-primary focus-visible:ring-primary/20"
        />

        {value.trim() !== "" && (
          <p className="text-xs text-muted-foreground">
            {canSave
              ? "Press Save & Review to add this answer. Nothing is confirmed until the review is updated."
              : "Draft answer only — this does not confirm the requirement."}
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

  // What the user has typed so far, by question id. Blank entries are omitted.
  const [typed, setTyped] = useState<Record<string, TypedAnswer>>({});
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailedFor, setCopyFailedFor] = useState<string | null>(null);
  const [saveResult, setSaveResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const nonEmptyAnswers = Object.values(typed)
    .map((entry) => ({
      question: entry.question,
      answer: entry.answer.trim(),
    }))
    .filter((entry) => entry.answer !== "");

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
    if (!onSaveAnswers || nonEmptyAnswers.length === 0) return;
    setSaving(true);
    const result = await onSaveAnswers(nonEmptyAnswers);
    setSaving(false);
    setSaveResult(result);
    if (result.ok) setTyped({});
  }

  const message = buildClientMessage(pending);

  async function copyMessage() {
    const ok = await copyText(message);
    if (ok) {
      setCopyFailedFor(null);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } else {
      setCopyFailedFor(message);
      toast.error("Could not copy to clipboard. Please check clipboard permissions.");
    }
  }

  const hasBlockers = items.some(
    (item) =>
      item.importance === "critical" &&
      item.status !== "confirmed"
  );

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            {pending.length} pending question{pending.length === 1 ? "" : "s"}
            {" "}· Critical first
          </p>
        </div>

        <Button
          type="button"
          variant="copy"
          onClick={() => void copyMessage()}
          disabled={pending.length === 0}
        >
          {copied ? <Check className="size-4" /> : <CopyIcon className="size-4" />}
          {copied ? "Copied" : "Copy client message"}
        </Button>
      </div>

      {copyFailedFor === message && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            Clipboard access failed. Select and copy the message below manually.
          </p>

          <Textarea
            value={message}
            readOnly
            aria-label="Client message"
            onFocus={(event) => event.currentTarget.select()}
            className="min-h-48"
          />
        </div>
      )}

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
            key={entry.question.id}
            entry={entry}
            isFollowUp={followUpIds.includes(entry.question.id)}
            canSave={Boolean(onSaveAnswers)}
            value={typed[entry.question.id]?.answer ?? ""}
            disabled={saving}
            onAnswer={(answer) => setAnswer(entry, answer)}
          />
        ))
      )}

      {onSaveAnswers && pending.length > 0 && (
        <div className="space-y-2">
          <Button
            type="button"
            onClick={() => void save()}
            disabled={saving || nonEmptyAnswers.length === 0}
          >
            {saving
              ? "Updating review…"
              : `Save & Review (${nonEmptyAnswers.length} answer${nonEmptyAnswers.length === 1 ? "" : "s"})`}
          </Button>

          <AnalysisProgress active={saving} />

          {saveResult && (
            <p
              role={saveResult.ok ? "status" : "alert"}
              className={
                saveResult.ok
                  ? "text-sm text-status-confirmed-fg"
                  : "text-sm text-destructive"
              }
            >
              {saveResult.message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default QuestionsPanel;
