"use client";

import { useMemo, useState } from "react";
import type { DemoPassage } from "@/lib/demo-passages";

export default function SearchVerses({ passages, sourceLabel }: { passages: DemoPassage[]; sourceLabel: string }) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("fr");
    if (!term) return [];
    return passages.filter((passage) => `${passage.reference} ${passage.book} ${passage.text} ${passage.theme}`.toLocaleLowerCase("fr").includes(term)).slice(0, 50);
  }, [passages, query]);

  return <div className="search-tool"><label className="search-input-label" htmlFor="verse-search">Référence, livre, thème ou expression</label><input id="verse-search" className="search-input" type="search" placeholder="Ex. Psaume 23, espérance…" value={query} onChange={(event) => setQuery(event.target.value)} /><p className="search-source">Recherche dans : {sourceLabel}</p>{query.trim() ? <div className="search-results" aria-live="polite">{results.length ? results.map((passage) => <article key={passage.id} className="search-result"><div><span>{passage.theme}</span><h2>{passage.reference}</h2></div><p>{passage.text}</p></article>) : <p className="search-empty">Aucun passage trouvé dans le catalogue disponible.</p>}</div> : <p className="search-empty">Saisis quelques mots pour commencer ta recherche.</p>}</div>;
}
