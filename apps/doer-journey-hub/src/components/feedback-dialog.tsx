import { useState } from "react";
import { MessageSquareHeart } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useSendAppFeedback } from "@/lib/community";
import { cn } from "@/lib/utils";

const CATEGORIES = ["general", "bug", "idea", "content"] as const;

export function FeedbackDialog({
  traineeId,
  className,
  label = "Share feedback",
}: {
  traineeId?: string | undefined;
  className?: string | undefined;
  label?: string;
}) {
  const send = useSendAppFeedback(traineeId);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(4);
  const [category, setCategory] = useState<string>("general");
  const [message, setMessage] = useState("");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={cn("btn-ghost", className)}>
        <MessageSquareHeart className="size-4" /> {label}
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">How is the app working for you?</DialogTitle>
          <DialogDescription>
            Tell us what helps and what gets in the way. We read every note.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => setRating(n)}
              className={cn("text-2xl transition-transform", n <= rating ? "" : "opacity-30")}
              aria-label={`${n} star${n === 1 ? "" : "s"}`}
            >
              ⭐
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold capitalize",
                category === c ? "border-primary bg-primary-soft text-primary" : "border-border",
              )}
            >
              {c}
            </button>
          ))}
        </div>

        <textarea
          className="input-base min-h-24"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="What would make this better for you?"
        />

        <button
          className="btn-primary w-full"
          disabled={!message.trim() || send.isPending}
          onClick={() =>
            send.mutate(
              { rating, category, message },
              {
                onSuccess: () => {
                  toast.success("Thank you — your feedback is with the team.");
                  setMessage("");
                  setOpen(false);
                },
                onError: (e) => toast.error(e.message),
              },
            )
          }
        >
          Send feedback
        </button>
      </DialogContent>
    </Dialog>
  );
}
