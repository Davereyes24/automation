import exampleLogo from "@/assets/brand/example-blue-green.svg";
import { CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";

type BrandMarkProps = {
  className?: string;
  product?: string;
  inverse?: boolean;
  compact?: boolean;
};

export function BrandMark({
  className,
  product = "Doer GO",
  inverse = false,
  compact = false,
}: BrandMarkProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center", compact ? "gap-2" : "gap-3", className)}>
      {compact ? (
        <CircleCheck className="size-3 shrink-0 text-primary" aria-hidden />
      ) : <span
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden rounded-md",
          inverse ? "bg-card px-2 py-1" : "",
        )}
      >
        <img
          src={exampleLogo}
          alt="Example Co"
          className={cn("block h-auto", compact ? "w-20" : "w-36")}
        />
      </span>}
      <span
        className={cn(
          "shrink-0 font-display font-bold",
          !compact && "border-l pl-3",
          compact ? "text-sm" : "text-lg",
          inverse ? "border-sidebar-border text-sidebar-foreground" : "border-border text-foreground",
        )}
      >
        {product}
      </span>
    </span>
  );
}
