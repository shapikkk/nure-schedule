import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",
        outline: "text-foreground",
      },
      colorOption: {
        blue: "border-transparent bg-blue-100 text-blue-800",
        green: "border-transparent bg-emerald-100 text-emerald-800",
        amber: "border-transparent bg-amber-100 text-amber-800",
        orange: "border-transparent bg-orange-100 text-orange-800",
        yellow: "border-transparent bg-yellow-100 text-yellow-800",
        cyan: "border-transparent bg-cyan-100 text-cyan-800 shadow-[0_0_10px_-3px_rgba(6,182,212,0.3)]",
        red: "border-transparent bg-red-100 text-red-800",
        purple: "border-transparent bg-purple-100 text-purple-800",
        none: ""
      }
    },
    defaultVariants: {
      variant: "default",
      colorOption: "none"
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, colorOption, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant, colorOption }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
