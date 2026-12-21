/**
 * Auto-save and restore (Member 3).
 *
 * Importing this file (one line in main.tsx) starts it:
 *  1. asks the browser to keep our data,
 *  2. restores the most recent review,
 *  3. saves again whenever the review or the checklist ticks change.
 *
 * It only subscribes to Arun's store; it does not change the store's actions.
 */

import { create } from "zustand";
import { useBriefStore } from "@/store/useBriefStore";
import { keepDataSafe, recentProjects, saveProject, type StoredProject } from "./storage";

/* ------------------------- Checklist ticks (small store) ------------------------- */

type ChecklistState = {
  reviewId: string | null; // the review these ticks belong to
  done: string[];
  toggle: (reviewId: string, rowId: string) => void;
};

export const useChecklistTicks = create<ChecklistState>((set) => ({
  reviewId: null,
  done: [],
  toggle: (reviewId, rowId) =>
    set((state) => {
      const current = state.reviewId === reviewId ? state.done : [];
      const next = current.includes(rowId)
        ? current.filter((id) => id !== rowId)
        : [...current, rowId];
      return { reviewId, done: next };
    }),
}));

/** Ticks that belong to this review (empty when they belong to another one). */
export function ticksFor(reviewId: string | undefined): string[] {
  const { reviewId: ownerId, done } = useChecklistTicks.getState();
  return reviewId && ownerId === reviewId ? done : [];
}

/* ------------------------------ Open a saved review ------------------------------ */

let restoring = false; // true while we load from the database (no need to save again)

/** Put a saved project back on screen, as it was. */
export function openStoredProject(stored: StoredProject, goToReview = true): void {
  restoring = true;
  try {
    useChecklistTicks.setState({ reviewId: stored.id, done: stored.checklistDone });
    useBriefStore.setState({
      review: stored.review,
      draftRequest: stored.review.originalRequest,
      draftProjectType: stored.review.projectType,
      selectedRequirementId: null,
      isEditingRequest: false,
      isEditingRequirements: false,
      hasUnsavedChanges: false,
      analysisError: null,
      ...(goToReview ? { activeScreen: "review" as const } : {}),
    });
  } finally {
    restoring = false;
  }
}

/* ----------------------------------- Auto-save ----------------------------------- */

let timer: ReturnType<typeof setTimeout> | undefined;

function scheduleSave(): void {
  if (restoring) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const review = useBriefStore.getState().review;
    if (!review) return;
    saveProject(review, ticksFor(review.id)).catch((error) => {
      // Saving is a convenience: never break the app if the browser blocks storage.
      console.warn("BriefReady: could not save the project", error);
    });
  }, 300);
}

let started = false;

/** Start auto-save and restore. Safe to call more than once. */
export async function startPersistence(): Promise<void> {
  if (started) return;
  started = true;

  void keepDataSafe();

  try {
    // Restore the newest review, but only if the user has not already started one.
    const [latest] = await recentProjects(1);
    if (latest && !useBriefStore.getState().review) {
      // Stay on the input screen: "Return to last review" takes them back.
      openStoredProject(latest, false);
    }
  } catch (error) {
    console.warn("BriefReady: could not restore the last project", error);
  }

  useBriefStore.subscribe((state, previous) => {
    if (state.review !== previous.review) scheduleSave();
  });
  useChecklistTicks.subscribe((state, previous) => {
    if (state.done !== previous.done) scheduleSave();
  });
}

void startPersistence();
