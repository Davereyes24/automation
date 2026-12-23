import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

type PageHeaderSearch = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
};

type PageHeaderProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  topActions?: ReactNode;
  bottomActions?: ReactNode;
  search?: PageHeaderSearch;
  className?: string;
  fullBleed?: boolean;
};

export function PageHeader({
  title,
  subtitle,
  actions,
  topActions,
  bottomActions,
  search,
  className,
  fullBleed = true,
}: PageHeaderProps) {
  const rightTop = topActions ?? null;
  const rightBottom = bottomActions ?? actions ?? null;

  return (
    <div
      className={cn(
        "bg-white border-b border-border/60 py-5",
        fullBleed
          ? "-mx-4 lg:-mx-6 -mt-4 lg:-mt-6 px-4 lg:px-6"
          : "px-4 lg:px-6",
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold text-foreground">{title}</h1>
          {subtitle ? (
            <p className="text-muted-foreground text-sm mt-1">{subtitle}</p>
          ) : null}
          {search ? (
            <div className={cn("relative mt-3 w-full max-w-md", search.className)}>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder={search.placeholder}
                value={search.value}
                onChange={(event) => search.onChange(event.target.value)}
                className={cn(
                  "pl-9 h-10 rounded-full bg-muted/50 border-transparent shadow-sm focus-visible:ring-2 focus-visible:ring-primary/20",
                  search.inputClassName
                )}
              />
            </div>
          ) : null}
        </div>

        {rightTop || rightBottom ? (
          <div className="flex flex-col items-start sm:items-end gap-3">
            {rightTop ? <div className="flex items-center gap-1.5">{rightTop}</div> : null}
            {rightBottom ? <div className="flex items-center gap-2">{rightBottom}</div> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
