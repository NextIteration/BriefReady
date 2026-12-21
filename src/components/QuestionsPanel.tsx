import { useId, useState } from "react";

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

type Props = {
  items: readonly Item[];
  questions: readonly Question[];
};

function QuestionCard({
  entry,
}: {
  entry: RankedQuestion;
}) {
  const { question, item, options } = entry;

  const [choice, setChoice] = useState("");
  const groupId = useId();

  const choices = [...options, "Other"];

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
          onValueChange={setChoice}
          aria-label={question.text}
        >
          {choices.map((option, index) => {
            const id = `${groupId}-${index}`;

            return (
              <div
                key={id}
                className="flex items-center gap-3
                           rounded-lg border p-3"
              >
                <RadioGroupItem
                  id={id}
                  value={String(index)}
                />

                <label
                  htmlFor={id}
                  className="flex-1 cursor-pointer text-sm"
                >
                  {option}
                </label>
              </div>
            );
          })}
        </RadioGroup>

        {choice !== "" && (
          <p className="text-xs text-muted-foreground">
            Draft selection only — this does not
            confirm the requirement.
          </p>
        )}

      </CardContent>
    </Card>
  );
}

export function QuestionsPanel({
  items,
  questions,
}: Props) {
  const pending = getPendingQuestions(items, questions);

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
    <section className="space-y-4">

      <div className="flex flex-wrap items-center
                      justify-between gap-3">

        <div>
          <h2 className="text-xl font-semibold">
            Ask the client
          </h2>

          <p className="text-sm text-muted-foreground">
            {pending.length} pending questions
            · Critical first
          </p>
        </div>

        <Button
          type="button"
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
          />
        ))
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