-- When a Doer is excluded from stats, their open EWS flags and action queue
-- items are closed. These columns remember what exclusion closed so
-- re-including the Doer restores exactly those rows (and their old status).

ALTER TABLE public.action_queue_items
  ADD COLUMN IF NOT EXISTS status_before_exclusion text;

COMMENT ON COLUMN public.action_queue_items.status_before_exclusion IS
  'Set when the item was closed because its Doer was excluded from stats; holds the status to restore on re-inclusion.';

ALTER TABLE public.ews_flags
  ADD COLUMN IF NOT EXISTS resolved_by_exclusion boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.ews_flags.resolved_by_exclusion IS
  'True when the flag was resolved because its Doer was excluded from stats; re-inclusion reopens it.';
