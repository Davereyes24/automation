-- Create table to store playbook order per founder category
CREATE TABLE public.playbook_category_orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category_code TEXT NOT NULL,
  playbook_id UUID NOT NULL REFERENCES public.master_playbooks(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL,
  is_optional BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(category_code, playbook_id)
);

-- Enable RLS
ALTER TABLE public.playbook_category_orders ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read (public data for ordering)
CREATE POLICY "Anyone can read playbook orders"
ON public.playbook_category_orders
FOR SELECT
USING (true);

-- Only admins can manage playbook orders
CREATE POLICY "Admins can manage playbook orders"
ON public.playbook_category_orders
FOR ALL
USING (public.is_admin(auth.uid()));

-- Create index for faster lookups
CREATE INDEX idx_playbook_category_orders_category ON public.playbook_category_orders(category_code);
CREATE INDEX idx_playbook_category_orders_playbook ON public.playbook_category_orders(playbook_id);