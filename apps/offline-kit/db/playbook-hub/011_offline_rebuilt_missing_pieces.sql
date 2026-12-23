-- NOT from the repo. The live Playbook Hub database has these, but the repo's migrations never create them.
-- Columns come from src/integrations/supabase/types.ts; the access rules are a best guess from how the screens use them.
create function public.update_updated_at_column() returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end $$;
create function public.is_admin(_user_id uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from public.profiles where id = _user_id and role = 'admin') $$;
create table public.playbook_brief_schemas (id uuid primary key default gen_random_uuid(), playbook_id uuid not null references public.master_playbooks(id) on delete cascade, form_type text not null,
  schema jsonb not null default '[]', created_at timestamptz default now(), updated_at timestamptz default now(), unique (playbook_id, form_type));
alter table public.playbook_brief_schemas enable row level security;
create policy "Signed-in users can read brief schemas" on public.playbook_brief_schemas for select to authenticated using (true);
alter table public.doing_projects add column founder_id uuid;
create policy "Founders can view their own projects" on public.doing_projects for select using (founder_id = auth.uid());
alter table public.messages add column attachment_name text, add column attachment_type text, add column attachment_url text;
create policy "Founders and team can view project messages" on public.messages for select using (exists (select 1 from public.doing_projects p where p.id = project_id and p.founder_id = auth.uid()) or exists (select 1 from public.profiles where id = auth.uid() and role in ('doing_team','admin')));
create policy "Founders and team can send project messages" on public.messages for insert with check (sender_id = auth.uid() and (exists (select 1 from public.doing_projects p where p.id = project_id and p.founder_id = auth.uid()) or exists (select 1 from public.profiles where id = auth.uid() and role in ('doing_team','admin'))));
create table public.message_reads (id uuid primary key default gen_random_uuid(), message_id uuid not null references public.messages(id) on delete cascade, user_id uuid not null, read_at timestamptz not null default now());
alter table public.message_reads enable row level security;
create policy "Own reads" on public.message_reads for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create table public.project_messages (id uuid primary key default gen_random_uuid(), project_id uuid not null references public.doing_projects(id) on delete cascade, sender_id uuid not null references public.profiles(id), content text not null, read_status boolean not null default false, created_at timestamptz not null default now());
alter table public.project_messages enable row level security;
-- the live master_playbooks can be edited by admins from the Admin page; the repo has no policy for it
create policy "Admins can manage master playbooks" on public.master_playbooks for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
create policy "Admins can manage user playbooks" on public.user_playbooks for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
