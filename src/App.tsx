import { useEffect } from 'react'
import { FileText, PenLine, WifiOff } from 'lucide-react'
import { Toaster } from '@/components/ui/sonner'
import { InputScreen } from '@/components/InputScreen'
import { ReviewScreen } from '@/components/ReviewScreen'
import { parseRouteFromSearch } from '@/lib/navigation'
import { restoreRoute } from '@/lib/persist'
import { useBriefStore } from '@/store/useBriefStore'

export function App() {
  const {
    activeScreen,
    isOffline,
    isRestoring,
    review,
    setActiveScreen,
    setOfflineStatus,
  } = useBriefStore()

  useEffect(() => {
    const handleOnline = () => setOfflineStatus(false)
    const handleOffline = () => setOfflineStatus(true)
    const handlePopState = () => {
      const route = parseRouteFromSearch(window.location.search)
      void restoreRoute(route, { historyMode: 'none', notifyMissing: true })
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('popstate', handlePopState)
    }
  }, [setOfflineStatus])

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveScreen('input')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">
              BR
            </span>
            <span className="font-heading text-lg font-bold tracking-tight text-foreground">
              BriefReady
            </span>
          </button>

          <nav aria-label="Primary navigation" className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveScreen('input')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 min-h-11 text-sm font-medium transition-colors ${
                activeScreen === 'input'
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
              }`}
            >
              <PenLine className="size-3.5" />
              <span>Input</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveScreen('review')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 min-h-11 text-sm font-medium transition-colors ${
                activeScreen === 'review'
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
              }`}
            >
              <FileText className="size-3.5" />
              <span>Review</span>
              {review && (
                <span className="ml-0.5 size-1.5 rounded-full bg-primary" aria-hidden="true" />
              )}
            </button>
          </nav>
        </div>

        {isOffline && (
          <div
            role="status"
            className="border-t border-border bg-status-missing-bg px-4 py-1.5 text-center text-xs font-medium text-status-missing-fg"
          >
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="size-3.5" />
              You are offline. Unsaved drafts and your last review remain safe locally.
            </span>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        {isRestoring ? (
          <div role="status" className="py-12 text-center text-sm text-muted-foreground">
            Loading saved review...
          </div>
        ) : activeScreen === 'input' ? (
          <InputScreen />
        ) : (
          <ReviewScreen />
        )}
      </main>

      <Toaster theme="light" position="bottom-right" richColors={false} />
    </div>
  )
}

export default App
