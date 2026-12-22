import { useRef } from 'react'
import { DatabaseBackup, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { exportAllProjects, restoreFromText } from '@/lib/backup'
import { downloadFile } from '@/lib/share'

/** Back up all saved projects to one file, or restore them from a backup file. */
export function BackupControls() {
  const fileRef = useRef<HTMLInputElement>(null)

  const handleBackup = async () => {
    try {
      const { text, count } = await exportAllProjects()
      if (count === 0) {
        toast.info('There are no saved projects to back up yet.')
        return
      }
      downloadFile('briefready-backup.json', text, 'application/json;charset=utf-8')
      toast.success(`Backed up ${count} project${count === 1 ? '' : 's'}.`)
    } catch {
      toast.error('Could not read the saved projects.')
    }
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const result = await restoreFromText(await file.text())
      if (result.ok) {
        toast.success(
          `Restored ${result.restored} project${result.restored === 1 ? '' : 's'}${
            result.skipped ? ` (${result.skipped} already up to date)` : ''
          }.`
        )
      } else {
        toast.error(result.message)
      }
    } catch {
      toast.error('Could not read that file.')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span>Your projects live only in this browser.</span>
      <Button type="button" variant="outline" size="sm" onClick={handleBackup} className="border-border bg-surface-input">
        <DatabaseBackup className="size-3.5" />
        Back up
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => fileRef.current?.click()}
        className="border-border bg-surface-input"
      >
        <Upload className="size-3.5" />
        Restore from file
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="Choose a BriefReady backup file"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />
    </div>
  )
}
