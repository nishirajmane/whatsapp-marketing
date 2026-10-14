-- Nudge — media library (images now; video/document ready).
-- Files live in a public Supabase Storage bucket so WhatsApp can fetch them by URL when sending.
-- Object path = {workspace_id}/{uuid}.{ext}

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 16777216,
        array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Workspace members may list, upload and delete files in their own workspace folder only.
create policy media_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_workspace_member(((storage.foldername(name))[1])::uuid));
create policy media_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_workspace_member(((storage.foldername(name))[1])::uuid));
create policy media_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_workspace_member(((storage.foldername(name))[1])::uuid));

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  kind text not null check (kind in ('image', 'video', 'document')),
  name text not null,
  mime_type text not null,
  size_bytes int not null check (size_bytes > 0),
  storage_path text not null unique,
  public_url text not null,
  -- Meta resumable-upload handle, filled in by the API the first time the asset is used in a template sample
  meta_handle text,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists media_assets_ws_idx on public.media_assets (workspace_id, created_at desc);

alter table public.media_assets enable row level security;
create policy media_assets_select on public.media_assets for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy media_assets_insert on public.media_assets for insert to authenticated
  with check (public.is_workspace_member(workspace_id) and created_by = auth.uid());
create policy media_assets_delete on public.media_assets for delete to authenticated
  using (public.is_workspace_member(workspace_id));
-- meta_handle is written only by the API (service role); clients cannot change it.
revoke update on public.media_assets from authenticated;
