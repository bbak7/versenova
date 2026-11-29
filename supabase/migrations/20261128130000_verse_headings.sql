-- VerseNova: titres de psaumes conservés à part du texte des versets.
-- Migration additive : ajoute une colonne facultative et met à jour la fonction de publication.

alter table public.bible_verses_staging add column heading text check (heading is null or length(btrim(heading)) > 0);
alter table public.bible_verses add column heading text check (heading is null or length(btrim(heading)) > 0);

create or replace function public.publish_import_batch(p_batch uuid, p_replace boolean default false)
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

  insert into public.bible_verses (translation_code, book_id, chapter, verse, text, heading, source_batch_id)
  select b.translation_code, s.book_id, s.chapter, s.verse, s.text, s.heading, b.id
  from public.bible_verses_staging s
  where s.batch_id = b.id
  on conflict (translation_code, book_id, chapter, verse)
  do update set text = excluded.text, heading = excluded.heading, source_batch_id = excluded.source_batch_id;
  get diagnostics n = row_count;

  if n <> b.verse_count then
    raise exception 'Nombre de versets incohérent : % publiés pour % attendus', n, b.verse_count;
  end if;

  delete from public.bible_verses_staging where batch_id = b.id;
  update public.import_batches set status = 'published', published_at = now() where id = b.id;
  return n;
end;
$$;
