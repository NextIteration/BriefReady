/**
 * Saving projects in the browser with Dexie / IndexedDB (Member 3).
 * Client messages stay on the user's device: nothing is saved on a server.
 *
 * This file only talks to the database. persist.ts connects it to the store.
 */

import Dexie, { type Table } from "dexie";
import type { ProjectReview } from "@/types/brief";
import { makeTitle } from "./adapters";

/** What we keep for each saved review. */
export type StoredProject = {
  id: string;
  title: string;
  createdAt: string; // ISO date
  updatedAt: string; // ISO date
  checklistDone: string[]; // ids of ticked checklist rows
  review: ProjectReview; // the full review, so it can be reopened as it was
};

class BriefReadyDB extends Dexie {
  projects!: Table<StoredProject, string>;

  constructor() {
    super("briefready");
    // "id" is the key; "updatedAt" lets us list the newest first.
    this.version(1).stores({ projects: "id, updatedAt" });
  }
}

export const db = new BriefReadyDB();

/** Ask the browser not to clear our data on its own. Call once at app start. */
export async function keepDataSafe(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // not supported: nothing to do
  }
  return false;
}

/** Save (or update) a review. Keeps the original createdAt. */
export async function saveProject(
  review: ProjectReview,
  checklistDone: string[] = [],
): Promise<StoredProject> {
  const existing = await db.projects.get(review.id);
  const stored: StoredProject = {
    id: review.id,
    title: makeTitle(review.originalRequest),
    createdAt: existing?.createdAt ?? review.analyzedAt,
    updatedAt: new Date().toISOString(),
    checklistDone,
    review,
  };
  await db.projects.put(stored);
  return stored;
}

export function loadProject(id: string): Promise<StoredProject | undefined> {
  return db.projects.get(id);
}

/** Newest first. */
export function recentProjects(limit = 10): Promise<StoredProject[]> {
  return db.projects.orderBy("updatedAt").reverse().limit(limit).toArray();
}

export function deleteProject(id: string): Promise<void> {
  return db.projects.delete(id);
}
