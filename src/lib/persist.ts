/**
 * Auto-save, refresh restore, and browser-history sync (Member 3 & Member 4).
 *
 * Importing this file (one line in main.tsx) starts it:
 *  1. asks the browser to keep our data,
 *  2. restores the active screen and project from the URL / Dexie without calling AI,
 *  3. saves again whenever the review or the checklist ticks change (flushing on pagehide).
 */

import { toast } from "sonner";
import { create } from "zustand";
import { useBriefStore } from "@/store/useBriefStore";
import {
  currentBrowserRoute,
  INPUT_ROUTE,
  routeForScreen,
  syncBrowserRoute,
  type AppRoute,
} from "./navigation";
import {
  keepDataSafe,
  loadProject,
  recentProjects,
  saveProject,
  type StoredProject,
} from "./storage";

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

export type HistoryMode = "push" | "replace" | "none";

/** Put a saved project back on screen, as it was. */
export function openStoredProject(
  stored: StoredProject,
  goToReview = true,
  historyMode: HistoryMode = goToReview ? "push" : "none",
): void {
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
      isRestoring: false,
      ...(goToReview ? { activeScreen: "review" as const } : {}),
    });
    if (goToReview && historyMode !== "none") {
      syncBrowserRoute(routeForScreen("review", stored.id), historyMode);
    }
  } finally {
    restoring = false;
  }
}

/* ------------------------------- Route restoration ------------------------------- */

export async function restoreRoute(
  route: AppRoute,
  options: { historyMode: HistoryMode; notifyMissing?: boolean } = {
    historyMode: "none",
    notifyMissing: true,
  },
): Promise<boolean> {
  if (route.screen === "input") {
    useBriefStore.setState({
      activeScreen: "input",
      isEditingRequest: false,
      isEditingRequirements: false,
      hasUnsavedChanges: false,
      isRestoring: false,
    });
    return true;
  }

  const currentReview = useBriefStore.getState().review;

  if (route.projectId) {
    if (currentReview && currentReview.id === route.projectId) {
      useBriefStore.setState({
        activeScreen: "review",
        isRestoring: false,
      });
      return true;
    }

    try {
      const stored = await loadProject(route.projectId);
      if (stored) {
        openStoredProject(stored, true, options.historyMode);
        return true;
      }
    } catch (error) {
      console.warn("BriefReady: could not load requested project", error);
    }

    // Requested project is missing or deleted — fall back cleanly without AI calls.
    useBriefStore.setState({
      activeScreen: "input",
      isRestoring: false,
    });
    syncBrowserRoute(INPUT_ROUTE, "replace");
    if (options.notifyMissing) {
      toast.info("That saved project could not be found. It may have been deleted.");
    }
    return false;
  }

  // Review route with no explicit project id: show current or most recent saved review.
  if (currentReview) {
    useBriefStore.setState({ activeScreen: "review", isRestoring: false });
    syncBrowserRoute(routeForScreen("review", currentReview.id), "replace");
    return true;
  }

  try {
    const [latest] = await recentProjects(1);
    if (latest) {
      openStoredProject(latest, true, "replace");
      return true;
    }
  } catch (error) {
    console.warn("BriefReady: could not restore the last project", error);
  }

  useBriefStore.setState({ activeScreen: "input", isRestoring: false });
  syncBrowserRoute(INPUT_ROUTE, "replace");
  return false;
}

/* ----------------------------------- Auto-save ----------------------------------- */

let timer: ReturnType<typeof setTimeout> | undefined;

export function flushPendingSave(): Promise<void> {
  clearTimeout(timer);
  timer = undefined;
  if (restoring) return Promise.resolve();
  const review = useBriefStore.getState().review;
  if (!review) return Promise.resolve();
  return saveProject(review, ticksFor(review.id))
    .then(() => undefined)
    .catch((error) => {
      // Saving is a convenience: never break the app if the browser blocks storage.
      console.warn("BriefReady: could not save the project", error);
    });
}

function scheduleSave(immediate = false): void {
  if (restoring) return;
  if (immediate) {
    void flushPendingSave();
    return;
  }
  clearTimeout(timer);
  timer = setTimeout(() => {
    void flushPendingSave();
  }, 300);
}

let started = false;

/** Start auto-save and restore. Safe to call more than once. */
export async function startPersistence(): Promise<void> {
  if (started) return;
  started = true;

  void keepDataSafe();

  const initialRoute = currentBrowserRoute();
  if (initialRoute.screen === "review") {
    useBriefStore.setState({ isRestoring: true });
    await restoreRoute(initialRoute, { historyMode: "replace", notifyMissing: true });
  } else {
    try {
      // Restore the newest review silently so "Return to last review" works on Input.
      const [latest] = await recentProjects(1);
      if (latest && !useBriefStore.getState().review) {
        openStoredProject(latest, false, "none");
      }
    } catch (error) {
      console.warn("BriefReady: could not restore the last project", error);
    }
  }

  useBriefStore.subscribe((state, previous) => {
    if (state.review !== previous.review) {
      const idChanged = state.review?.id !== previous.review?.id;
      scheduleSave(idChanged);
    }
  });
  useChecklistTicks.subscribe((state, previous) => {
    if (state.done !== previous.done) scheduleSave(false);
  });

  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", () => {
      void flushPendingSave();
    });
  }
}

void startPersistence();
