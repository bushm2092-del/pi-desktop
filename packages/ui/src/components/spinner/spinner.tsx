import { LoaderCircle } from "lucide-react";
import { cn } from "../../lib/utils";

export function Spinner({ size = "md", label }: { size?: "sm" | "md"; label?: string }) {
  return (
    <LoaderCircle
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "shrink-0 animate-spin text-tertiary motion-reduce:animate-none",
        size === "sm" ? "size-3" : "size-4",
      )}
    />
  );
}
