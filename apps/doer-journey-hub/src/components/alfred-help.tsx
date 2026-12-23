import { useEffect, useId, useRef, useState } from "react";
import { CircleHelp } from "lucide-react";
import { AlfredGuide } from "@/components/alfred-guide";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** Contextual guidance opens on hover or focus; clicking keeps it open. */
export function AlfredHelp({ title, children, inverse = false }: {
  title: string;
  children: React.ReactNode;
  inverse?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const pinnedRef = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();
  function cancelClose() {
    if (timer.current) clearTimeout(timer.current);
  }
  function show() {
    cancelClose();
    setOpen(true);
  }
  function leave() {
    cancelClose();
    if (!pinnedRef.current) timer.current = setTimeout(() => setOpen(false), 200);
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <Popover open={open} onOpenChange={(value) => {
      cancelClose();
      setOpen(value);
      if (!value) { setPinned(false); pinnedRef.current = false; }
    }}>
      <PopoverAnchor asChild>
        <Button
          ref={buttonRef}
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Ask Alfred about ${title}`}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-haspopup="dialog"
          className={cn("ml-2 inline-flex size-8 shrink-0 rounded-full align-middle text-primary", inverse && "text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground")}
          onPointerEnter={(event) => { if (event.pointerType === "mouse") show(); }}
          onPointerLeave={leave}
          onFocus={show}
          onBlur={leave}
          onClick={() => {
            cancelClose();
            setOpen(!pinned);
            setPinned(!pinned);
            pinnedRef.current = !pinned;
          }}
        >
          <CircleHelp aria-hidden="true" />
        </Button>
      </PopoverAnchor>
      <PopoverContent
        id={id}
        aria-label={`${title} guidance from Alfred`}
        align="start"
        sideOffset={8}
        collisionPadding={12}
        className="w-80 max-w-[calc(100vw-24px)] p-3 text-left font-normal"
        onPointerEnter={cancelClose}
        onPointerLeave={leave}
        onInteractOutside={(event) => {
          if (event.target instanceof Node && buttonRef.current?.contains(event.target)) event.preventDefault();
        }}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <p className="mb-2 text-sm font-semibold text-foreground">{title}</p>
        <AlfredGuide compact className="items-start border-0 bg-transparent p-0">
          {children}
        </AlfredGuide>
      </PopoverContent>
    </Popover>
  );
}