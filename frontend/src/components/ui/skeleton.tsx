import * as React from "react"
import { cn } from "@/lib/utils"

export const skeletonFill = "animate-pulse bg-zinc-900/10 text-transparent select-none dark:bg-zinc-50/10"

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-zinc-900/10 dark:bg-zinc-50/10", className)}
      {...props}
    />
  )
}

function SkeletonText({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(skeletonFill, "rounded-[0.3em] box-decoration-clone", className)}
      {...props}
    />
  )
}

export { Skeleton, SkeletonText }
