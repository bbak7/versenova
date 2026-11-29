-- VerseNova: corpus biblique complet (livres, versets) et import en zone de préparation.
-- Migration additive : ne modifie ni ne supprime public.passages ni les données existantes.
-- L'écriture dans le corpus se fait uniquement avec la clé service_role (script d'import local).

create table public.bible_books (
  id smallint primary key check (id between 1 and 66),
  usfm_code text not null unique check (usfm_code ~ '^[A-Z0-9]{3}$'),
  testament text not null check (testament in ('AT', 'NT'))
);

insert into public.bible_books (id, usfm_code, testament) values
  (1, 'GEN', 'AT'),
  (2, 'EXO', 'AT'),
  (3, 'LEV', 'AT'),
  (4, 'NUM', 'AT'),
  (5, 'DEU', 'AT'),
  (6, 'JOS', 'AT'),
  (7, 'JDG', 'AT'),
  (8, 'RUT', 'AT'),
  (9, '1SA', 'AT'),
  (10, '2SA', 'AT'),
  (11, '1KI', 'AT'),
  (12, '2KI', 'AT'),
  (13, '1CH', 'AT'),
  (14, '2CH', 'AT'),
  (15, 'EZR', 'AT'),
  (16, 'NEH', 'AT'),
  (17, 'EST', 'AT'),
  (18, 'JOB', 'AT'),
  (19, 'PSA', 'AT'),
  (20, 'PRO', 'AT'),
  (21, 'ECC', 'AT'),
  (22, 'SNG', 'AT'),
  (23, 'ISA', 'AT'),
  (24, 'JER', 'AT'),
  (25, 'LAM', 'AT'),
  (26, 'EZK', 'AT'),
  (27, 'DAN', 'AT'),
  (28, 'HOS', 'AT'),
  (29, 'JOL', 'AT'),
  (30, 'AMO', 'AT'),
  (31, 'OBA', 'AT'),
  (32, 'JON', 'AT'),
  (33, 'MIC', 'AT'),
  (34, 'NAM', 'AT'),
  (35, 'HAB', 'AT'),
  (36, 'ZEP', 'AT'),
  (37, 'HAG', 'AT'),
  (38, 'ZEC', 'AT'),
  (39, 'MAL', 'AT'),
  (40, 'MAT', 'NT'),
  (41, 'MRK', 'NT'),
  (42, 'LUK', 'NT'),
  (43, 'JHN', 'NT'),
  (44, 'ACT', 'NT'),
  (45, 'ROM', 'NT'),
  (46, '1CO', 'NT'),
  (47, '2CO', 'NT'),
  (48, 'GAL', 'NT'),
  (49, 'EPH', 'NT'),
  (50, 'PHP', 'NT'),
  (51, 'COL', 'NT'),
  (52, '1TH', 'NT'),
  (53, '2TH', 'NT'),
  (54, '1TI', 'NT'),
  (55, '2TI', 'NT'),
  (56, 'TIT', 'NT'),
  (57, 'PHM', 'NT'),
  (58, 'HEB', 'NT'),
  (59, 'JAS', 'NT'),
  (60, '1PE', 'NT'),
  (61, '2PE', 'NT'),
  (62, '1JN', 'NT'),
  (63, '2JN', 'NT'),
  (64, '3JN', 'NT'),
  (65, 'JUD', 'NT'),
  (66, 'REV', 'NT');

create table public.translation_books (
  translation_code text not null references public.bible_translations (code) on update cascade,
  book_id smallint not null references public.bible_books (id),
  name text not null,
  short_name text,
  sort_order smallint not null,
  chapter_count smallint not null check (chapter_count > 0),
  primary key (translation_code, book_id),
  unique (translation_code, sort_order)
);

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  translation_code text not null references public.bible_translations (code) on update cascade,
  source_name text not null,
  source_url text,
  source_sha256 text,
  parser_version text not null,
  verse_count integer not null check (verse_count >= 0),
  report jsonb not null default '{}'::jsonb,
  status text not null default 'staged' check (status in ('staged', 'validated', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create table public.bible_verses_staging (
  batch_id uuid not null references public.import_batches (id) on delete cascade,
  book_id smallint not null references public.bible_books (id),
  chapter smallint not null check (chapter > 0),
  verse smallint not null check (verse > 0),
  text text not null check (length(btrim(text)) > 0),
  primary key (batch_id, book_id, chapter, verse)
);

create table public.bible_verses (
  id bigint generated always as identity primary key,
  translation_code text not null references public.bible_translations (code) on update cascade,
  book_id smallint not null references public.bible_books (id),
  chapter smallint not null check (chapter > 0),
  verse smallint not null check (verse > 0),
  text text not null check (length(btrim(text)) > 0),
  source_batch_id uuid references public.import_batches (id),
  created_at timestamptz not null default now(),
  constraint bible_verses_unique_ref unique (translation_code, book_id, chapter, verse)
);

create view public.bible_chapters with (security_invoker = true) as
  select translation_code, book_id, chapter, max(verse)::smallint as verse_count
  from public.bible_verses
  group by translation_code, book_id, chapter;

alter table public.bible_books enable row level security;
alter table public.translation_books enable row level security;
alter table public.import_batches enable row level security;
alter table public.bible_verses_staging enable row level security;
alter table public.bible_verses enable row level security;

revoke all on table public.bible_books, public.translation_books, public.import_batches,
  public.bible_verses_staging, public.bible_verses from anon, authenticated;
revoke all on table public.bible_chapters from anon, authenticated;

grant select on table public.bible_books, public.translation_books, public.bible_verses,
  public.bible_chapters to anon, authenticated;
grant select on table public.import_batches to authenticated;

create policy "Everyone can read book identifiers"
  on public.bible_books for select to anon, authenticated using (true);

create policy "Public can read books of active translations"
  on public.translation_books for select to anon, authenticated
  using (translation_code in (select code from public.bible_translations where is_active));

create policy "Public can read verses of active translations"
  on public.bible_verses for select to anon, authenticated
  using (translation_code in (select code from public.bible_translations where is_active));

create policy "Editors can read import batches"
  on public.import_batches for select to authenticated
  using (exists (select 1 from public.admin_users where user_id = (select auth.uid())));

-- Publication d'un lot validé : atomique, réservée à service_role.
-- Sans p_replace, refuse de publier si la traduction contient déjà des versets.
-- Avec p_replace, met à jour le texte en conservant les identifiants de versets (références éditoriales intactes).
create function public.publish_import_batch(p_batch uuid, p_replace boolean default false)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  b public.import_batches;
  n integer;
begin
  select * into b from public.import_batches where id = p_batch for update;
  if not found then
    raise exception 'Lot % introuvable', p_batch;
  end if;
  if b.status <> 'validated' then
    raise exception 'Le lot doit être au statut validated (statut actuel : %)', b.status;
  end if;
  if not p_replace and exists (select 1 from public.bible_verses where translation_code = b.translation_code) then
    raise exception 'La traduction % contient déjà des versets; relire le rapport puis relancer avec p_replace => true', b.translation_code;
  end if;

  insert into public.bible_verses (translation_code, book_id, chapter, verse, text, source_batch_id)
  select b.translation_code, s.book_id, s.chapter, s.verse, s.text, b.id
  from public.bible_verses_staging s
  where s.batch_id = b.id
  on conflict (translation_code, book_id, chapter, verse)
  do update set text = excluded.text, source_batch_id = excluded.source_batch_id;
  get diagnostics n = row_count;

  if n <> b.verse_count then
    raise exception 'Nombre de versets incohérent : % publiés pour % attendus', n, b.verse_count;
  end if;

  delete from public.bible_verses_staging where batch_id = b.id;
  update public.import_batches set status = 'published', published_at = now() where id = b.id;
  return n;
end;
$$;

revoke execute on function public.publish_import_batch(uuid, boolean) from public, anon, authenticated;
grant execute on function public.publish_import_batch(uuid, boolean) to service_role;
