/**
 * Backup and restore of saved projects (integration).
 * A backup is one JSON file. Restoring checks the file first and never
 * overwrites a newer copy of the same project.
 */

import { z } from "zod";
import { db, type StoredProject } from "./storage";

const BACKUP_APP = "briefready";
const BACKUP_VERSION = 1;

const StoredProjectSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  checklistDone: z.array(z.string()),
  review: z
    .object({
      id: z.string(),
      projectType: z.string(),
      originalRequest: z.string(),
      analyzedAt: z.string(),
      requirements: z.array(z.object({ id: z.string(), title: z.string(), status: z.string() }).passthrough()),
      questions: z.array(z.object({ id: z.string() }).passthrough()),
      deliverables: z.array(z.object({ id: z.string() }).passthrough()),
    })
    .passthrough(),
});

const BackupSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.number(),
  exportedAt: z.string(),
  projects: z.array(StoredProjectSchema),
});

export type ParsedBackup = { ok: true; projects: StoredProject[] } | { ok: false; message: string };

export function makeBackup(projects: StoredProject[]): string {
  return JSON.stringify(
    { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), projects },
    null,
    2,
  );
}

export function parseBackup(text: string): ParsedBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, message: "This file is not a BriefReady backup (it is not valid JSON)." };
  }
  const parsed = BackupSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, message: "This file is not a BriefReady backup, or it is damaged. Nothing was restored." };
  }
  if (parsed.data.version > BACKUP_VERSION) {
    return { ok: false, message: "This backup was made by a newer version of BriefReady. Nothing was restored." };
  }
  return { ok: true, projects: parsed.data.projects as unknown as StoredProject[] };
}

export async function exportAllProjects(): Promise<{ text: string; count: number }> {
  const projects = await db.projects.orderBy("updatedAt").reverse().toArray();
  return { text: makeBackup(projects), count: projects.length };
}

/** Restore all-or-nothing. Existing newer copies are kept. Returns how many were restored/skipped. */
export async function restoreFromText(
  text: string,
): Promise<{ ok: true; restored: number; skipped: number } | { ok: false; message: string }> {
  const parsed = parseBackup(text);
  if (!parsed.ok) return parsed;

  let restored = 0;
  let skipped = 0;
  await db.transaction("rw", db.projects, async () => {
    for (const project of parsed.projects) {
      const existing = await db.projects.get(project.id);
      if (existing && existing.updatedAt >= project.updatedAt) {
        skipped += 1;
        continue;
      }
      await db.projects.put(project);
      restored += 1;
    }
  });
  return { ok: true, restored, skipped };
}
