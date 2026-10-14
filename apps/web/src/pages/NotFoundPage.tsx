import { Link } from 'react-router'
import { ArrowLeft, Compass } from 'lucide-react'

import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="relative">
        <p className="font-numeric text-[5.5rem] leading-none font-semibold tracking-tighter text-primary-ink/15 sm:text-[7rem]">404</p>
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-14 items-center justify-center rounded-2xl border bg-card text-primary-ink shadow-md">
            <Compass className="size-7" aria-hidden />
          </span>
        </span>
      </div>
      <h1 className="mt-6 text-xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
        The page you’re looking for doesn’t exist or was moved. Check the URL or head back to your dashboard.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">
          <ArrowLeft /> Back to dashboard
        </Link>
      </Button>
    </div>
  )
}
