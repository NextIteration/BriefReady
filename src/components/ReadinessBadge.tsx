import type { Item } from "@/lib/types";
import { getReadiness } from "@/lib/readiness";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardContent,
} from "@/components/ui/card";

import {
  CircleCheckIcon,
  TriangleAlertIcon,
} from "lucide-react";

type Props = {
  items: readonly Item[];
};

export function ReadinessBadge({ items }: Props) {
  const { ready, counts, blockers } =
    getReadiness(items);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center
                        justify-between gap-2">

          <p className="text-sm text-muted-foreground">
            {ready
              ? "You can agree the scope."
              : "Settle the critical points before you agree the scope."}
          </p>

          <Badge
            variant={ready ? "outline" : "destructive"}
            className={
              ready
                ? "bg-green-50 text-green-800 border-green-200 dark:bg-green-950 dark:text-green-300"
                : ""
            }
          >
            {ready ? (
              <CircleCheckIcon />
            ) : (
              <TriangleAlertIcon />
            )}

            {ready ? "Ready" : "Not ready"}
          </Badge>

        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">

          <div className="rounded-lg bg-status-confirmed-bg p-3">
            <p className="text-2xl font-bold
                          text-status-confirmed-fg">
              {counts.confirmed}
            </p>

            <p className="text-xs">
              Confirmed
            </p>
          </div>

          <div className="rounded-lg bg-status-unclear-bg p-3">
            <p className="text-2xl font-bold
                          text-status-unclear-fg">
              {counts.unclear}
            </p>

            <p className="text-xs">
              Unclear
            </p>
          </div>

          <div className="rounded-lg bg-status-missing-bg p-3">
            <p className="text-2xl font-bold
                          text-status-missing-fg">
              {counts.missing}
            </p>

            <p className="text-xs">
              Missing
            </p>
          </div>

        </div>

        <div aria-live="polite">
          {!ready ? (
            <div className="space-y-2">
              <p className="font-semibold text-destructive">
                Critical blockers ({blockers.length})
              </p>

              <ul className="list-disc space-y-1 pl-5">
                {blockers.map((item) => (
                  <li key={item.id}>
                    {item.title}

                    <span className="text-muted-foreground">
                      {" — "}
                      {item.status === "missing"
                        ? "Missing"
                        : "Unclear"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No unresolved critical requirements.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default ReadinessBadge;