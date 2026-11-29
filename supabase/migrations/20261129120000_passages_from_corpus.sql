-- VerseNova: le texte et la référence d'un passage proviennent toujours du corpus biblique.
-- À chaque insertion ou modification dans public.passages, le texte, le nom du livre et la référence
-- sont recalculés à partir de public.bible_verses; une référence absente du corpus est refusée.
-- Aucune donnée n'est modifiée par cette migration elle-même.

create function public.passages_sync_from_corpus()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_book_id smallint;
  v_book_name text;
  v_last integer;
  v_count integer;
  v_text text;
begin
  v_last := coalesce(new.verse_end, new.verse_start);

  select tb.book_id, tb.name into v_book_id, v_book_name
  from public.translation_books tb
  where tb.translation_code = new.translation_code and tb.name = new.book;

  if v_book_id is null then
    raise exception 'Livre « % » introuvable dans la traduction %', new.book, new.translation_code
      using errcode = '23514';
  end if;

  select string_agg(v.text, ' ' order by v.verse), count(*) into v_text, v_count
  from public.bible_verses v
  where v.translation_code = new.translation_code
    and v.book_id = v_book_id
    and v.chapter = new.chapter
    and v.verse between new.verse_start and v_last;

  if v_count <> v_last - new.verse_start + 1 then
    raise exception 'Référence absente du corpus : % % : % à %', v_book_name, new.chapter, new.verse_start, v_last
      using errcode = '23514';
  end if;

  new.book := v_book_name;
  new.text := v_text;
  new.reference := v_book_name || ' ' || new.chapter || ':' || new.verse_start
    || case when new.verse_end is not null and new.verse_end <> new.verse_start then '-' || new.verse_end else '' end;
  return new;
end;
$$;

revoke execute on function public.passages_sync_from_corpus() from public, anon, authenticated;

create trigger passages_a_sync_from_corpus
  before insert or update on public.passages
  for each row execute function public.passages_sync_from_corpus();
