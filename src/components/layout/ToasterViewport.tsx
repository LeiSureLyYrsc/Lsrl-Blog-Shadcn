import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { TaskProgressProvider } from '@/context/task-progress'
import { APP_CONFIG as site } from '@/config'

export function ToasterViewport() {
  return (
    <TooltipProvider>
      <TaskProgressProvider>
        <div className="pointer-events-none fixed inset-x-0 top-14 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-60 p-4 md:bottom-0">
          <div data-page-toaster="" className="relative size-full">
            <Toaster
              position={site.toastPosition}
              closeButton
              richColors
              offset={0}
              mobileOffset={0}
            />
          </div>
        </div>
      </TaskProgressProvider>
    </TooltipProvider>
  )
}
