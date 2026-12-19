import * as React from 'react'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-blue-500/30 bg-blue-500/15 text-blue-300',
        critical: 'border-red-500/40 bg-red-500/15 text-red-300',
        warning: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
        success: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
        neutral: 'border-slate-700 bg-slate-800/80 text-slate-300',
        outline: 'border-[#1E2D4A] bg-transparent text-slate-300',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
