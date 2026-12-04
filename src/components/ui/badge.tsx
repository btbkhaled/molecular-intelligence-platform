import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide transition-colors [&_svg]:size-3",
  {
    variants: {
      variant: {
        default: "border-primary/25 bg-primary/10 text-primary",
        secondary: "border-border bg-secondary text-secondary-foreground",
        outline: "border-border bg-transparent text-muted-foreground",
        success: "border-emerald-500/25 bg-emerald-500/10 text-emerald-500 dark:text-emerald-300",
        warning: "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-300",
        danger: "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300",
        info: "border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-300",
        violet: "border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
