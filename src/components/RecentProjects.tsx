import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { openStoredProject } from '@/lib/persist'
import { deleteProject, recentProjects, type StoredProject } from '@/lib/storage'
import { useBriefStore } from '@/store/useBriefStore'
import { PROJECT_TYPE_LABELS } from '@/types/brief'

function formatDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

/** Recent projects saved in this browser (Member 3). Open one, or delete it after a confirm. */
export function RecentProjects() {
  const projects = useLiveQuery(() => recentProjects(5), [])
  const [deleteTarget, setDeleteTarget] = useState<StoredProject | null>(null)

  if (!projects || projects.length === 0) return null

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteProject(deleteTarget.id)
      if (useBriefStore.getState().review?.id === deleteTarget.id) {
        useBriefStore.setState({ review: null })
      }
      toast.success('Project deleted from this browser.')
    } catch {
      toast.error('Could not delete the project.')
    }
    setDeleteTarget(null)
  }

  return (
    <>
      <Card className="border border-border bg-card shadow-none ring-0">
        <CardContent className="space-y-3 pt-1">
          <div>
            <h2 className="font-heading text-lg font-bold text-foreground">Recent projects</h2>
            <p className="text-xs text-muted-foreground">Saved only in this browser.</p>
          </div>
          <ul className="space-y-2">
            {projects.map((project) => (
              <li
                key={project.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-input px-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-foreground">{project.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {PROJECT_TYPE_LABELS[project.review.projectType]} · {formatDate(project.updatedAt)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    variant="edit"
                    size="sm"
                    onClick={() => openStoredProject(project)}
                  >
                    Open
                    <ArrowRight className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    aria-label={`Delete "${project.title}"`}
                    onClick={() => setDeleteTarget(project)}
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this project?</DialogTitle>
            <DialogDescription>
              &ldquo;{deleteTarget?.title}&rdquo; will be removed from this browser. This cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Keep project
            </Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDelete}>
              Delete project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
