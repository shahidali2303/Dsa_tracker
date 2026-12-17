import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl border bg-card p-5 text-card-foreground shadow-[0_2px_5px_#143b2b04] sm:p-6",
        className,
      )}
      {...props}
    />
  );
}
