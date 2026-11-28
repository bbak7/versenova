-- VerseNova: initial content catalogue and single-editor access model.
-- Apply only to a fresh Supabase project after reviewing the schema and policies.

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.bible_translations (
  code text primary key,
  name text not null,
  language_code text not null,
  edition text not null,
  license_name text not null,
  source_url text not null,
  attribution_text text not null,
  is_active boolean not null default false,
  license_verified_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bible_translations_code_format check (code ~ '^[a-zA-Z0-9_-]+$'),
  constraint bible_translations_source_url check (source_url ~ '^https://')
);

create table public.passages (
  id uuid primary key default gen_random_uuid(),
  translation_code text not null references public.bible_translations (code) on update cascade,
  book text not null,
  chapter integer not null check (chapter > 0),
  verse_start integer not null check (verse_start > 0),
  verse_end integer check (verse_end is null or verse_end >= verse_start),
  reference text not null,
  text text not null,
  theme text,
  context_note text,
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'archived')),
  sort_order integer not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index passages_public_feed_idx
  on public.passages (sort_order, created_at desc)
  where status = 'published';

create index passages_translation_reference_idx
  on public.passages (translation_code, book, chapter, verse_start);

alter table public.admin_users enable row level security;
alter table public.bible_translations enable row level security;
alter table public.passages enable row level security;

revoke all on table public.admin_users from anon, authenticated;
grant select on table public.admin_users to authenticated;

revoke all on table public.bible_translations from anon, authenticated;
grant select on table public.bible_translations to anon, authenticated;
grant insert, update, delete on table public.bible_translations to authenticated;

revoke all on table public.passages from anon, authenticated;
grant select on table public.passages to anon, authenticated;
grant insert, update, delete on table public.passages to authenticated;

create policy "Editors can read their own admin record"
  on public.admin_users for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Public can read active translation metadata"
  on public.bible_translations for select to anon
  using (is_active);

create policy "Signed-in users can read active translations"
  on public.bible_translations for select to authenticated
  using (
    is_active
    or exists (
      select 1 from public.admin_users
      where user_id = (select auth.uid())
    )
  );

create policy "Editors can create translation records"
  on public.bible_translations for insert to authenticated
  with check (
    exists (select 1 from public.admin_users where user_id = (select auth.uid()))
  );

create policy "Editors can update translation records"
  on public.bible_translations for update to authenticated
  using (exists (select 1 from public.admin_users where user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users where user_id = (select auth.uid())));

create policy "Editors can delete translation records"
  on public.bible_translations for delete to authenticated
  using (exists (select 1 from public.admin_users where user_id = (select auth.uid())));

create policy "Public can read published passages"
  on public.passages for select to anon
  using (status = 'published');

create policy "Signed-in users can read published passages and editors can read all"
  on public.passages for select to authenticated
  using (
    status = 'published'
    or exists (select 1 from public.admin_users where user_id = (select auth.uid()))
  );

create policy "Editors can create passages"
  on public.passages for insert to authenticated
  with check (
    exists (select 1 from public.admin_users where user_id = (select auth.uid()))
  );

create policy "Editors can update passages"
  on public.passages for update to authenticated
  using (exists (select 1 from public.admin_users where user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users where user_id = (select auth.uid())));

create policy "Editors can delete passages"
  on public.passages for delete to authenticated
  using (exists (select 1 from public.admin_users where user_id = (select auth.uid())));

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger bible_translations_set_updated_at
  before update on public.bible_translations
  for each row execute function public.set_updated_at();

create trigger passages_set_updated_at
  before update on public.passages
  for each row execute function public.set_updated_at();

insert into public.bible_translations (
  code,
  name,
  language_code,
  edition,
  license_name,
  source_url,
  attribution_text,
  is_active,
  license_verified_at
)
values (
  'fraLSG',
  'Louis Segond 1910',
  'fr',
  '1910',
  'Domaine public (source eBible.org)',
  'https://www.ebible.org/Scriptures/details.php?id=fraLSG',
  'Louis Segond 1910 — source eBible.org, domaine public',
  true,
  current_date
);
