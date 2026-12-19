import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/80 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-blue-600 text-white hover:bg-blue-500 shadow-sm',
        destructive: 'bg-red-600 text-white hover:bg-red-500 shadow-sm',
        success: 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-sm',
        warning: 'bg-amber-600 text-white hover:bg-amber-500 shadow-sm',
        outline: 'border border-[#1E2D4A] bg-[#111B2E] text-slate-200 hover:bg-[#16223A] hover:text-white',
        secondary: 'bg-[#16223A] text-slate-200 hover:bg-[#1E2D4A]',
        ghost: 'text-slate-300 hover:bg-[#16223A] hover:text-white',
        link: 'text-blue-400 underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-10 rounded-lg px-6 text-sm',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

const Button = React.forwardRef(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
})
Button.displayName = 'Button'

export { Button, buttonVariants }
