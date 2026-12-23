import { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAnnouncements, type Announcement } from "@/lib/community";
import { SectionTitle } from "@/components/learner-ui";

const SEEN_KEY = "doergo-announcement-seen";

/** Pops the newest pinned announcement once, then keeps a board on the page. */
export function AnnouncementBoard() {
  const { data: announcements = [] } = useAnnouncements();
  const [popup, setPopup] = useState<Announcement | null>(null);

  useEffect(() => {
    const top = announcements.find((a) => a.pinned) ?? announcements[0];
    if (!top) return;
    const seen = localStorage.getItem(SEEN_KEY);
    if (seen === top.id) return;
    setPopup(top);
    localStorage.setItem(SEEN_KEY, top.id);
  }, [announcements]);

  if (announcements.length === 0) return null;

  return (
    <>
      <section className="card-soft p-5">
        <SectionTitle action={<Megaphone className="size-4 text-primary" />}>
          Announcements
        </SectionTitle>
        <ul className="space-y-3">
          {announcements.slice(0, 4).map((a) => (
            <li key={a.id} className="rounded-2xl border border-border p-3">
              <div className="flex items-center gap-2">
                <span className="stat-label">{a.kind}</span>
                {a.pinned && <span className="xp-pill">Pinned</span>}
              </div>
              <p className="mt-1 font-display text-sm font-bold">{a.title}</p>
              <p className="text-xs text-muted-foreground">{a.body}</p>
              {a.link_url && (
                <a
                  href={a.link_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block text-xs font-semibold text-primary"
                >
                  Open
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <Dialog open={!!popup} onOpenChange={(v) => !v && setPopup(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">{popup?.title}</DialogTitle>
            <DialogDescription>{popup?.body}</DialogDescription>
          </DialogHeader>
          <button className="btn-primary w-full" onClick={() => setPopup(null)}>
            Got it
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
