import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { demoPassages, translationLabel } from "@/lib/demo-passages";
import type { DemoPassage } from "@/lib/demo-passages";
import { createClient } from "../../../supabase/server";
import SearchVerses from "./search-verses";

export default function RechercherPage() {
  return (
    <Suspense fallback={<main className="search-page"><p className="search-intro" aria-live="polite" aria-busy="true">Chargement de la recherche…</p></main>}>
      <RechercherContent />
    </Suspense>
  );
}

async function RechercherContent() {
  await connection();
  let passages: DemoPassage[] = demoPassages;
  let label = `${translationLabel} · sélection éditoriale`;
  try {
    const supabase = await createClient();
    const { data: translation } = await supabase.from("bible_translations").select("code, name").eq("is_active", true).order("created_at", { ascending: true }).limit(1).maybeSingle();
    if (translation) {
      const { data } = await supabase.from("passages").select("id, reference, book, chapter, text, theme, context_note").eq("translation_code", translation.code).eq("status", "published").order("sort_order", { ascending: true }).order("created_at", { ascending: false });
      if (data?.length) {
        passages = data.map((passage: { id: string; reference: string; book: string; chapter: number; text: string; theme: string | null; context_note: string | null }) => ({ id: passage.id, reference: passage.reference, book: passage.book, chapter: passage.chapter, text: passage.text, theme: passage.theme ?? "À découvrir", context: passage.context_note ?? "" }));
        label = `${translation.name} · catalogue publié`;
      }
    }
  } catch { /* Le catalogue de démonstration permet de garder l’écran utilisable en développement. */ }

  return <main className="search-page"><header className="search-header"><Link className="brand" href="/decouvrir"><span className="brand-mark" aria-hidden="true">✦</span><span>Verse<span className="brand-light">Nova</span></span></Link><Link className="search-return" href="/decouvrir">Retour à la découverte</Link></header><section className="search-content"><p className="account-kicker">EXPLORER LES ÉCRITURES</p><h1>Rechercher un verset</h1><p className="search-intro">Cherche dans les passages disponibles et retrouve ceux que tu veux relire.</p><SearchVerses passages={passages} sourceLabel={label} /></section></main>;
}
