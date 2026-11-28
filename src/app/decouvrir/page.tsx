import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { demoPassages, translationLabel, translationSource } from "@/lib/demo-passages";
import { createClient } from "../../../supabase/server";
import DiscoveryDeck from "./discovery-deck";

export default function DecouvrirPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <Suspense fallback={<DiscoveryLoading />}>
      <DiscoveryContent />
    </Suspense>
  );
}

function DiscoveryLoading() {
  return (
    <main className="discovery-shell" aria-live="polite" aria-busy="true">
      <p className="section-kicker">Votre espace de découverte</p>
      <h1>Chargement des passages…</h1>
    </main>
  );
}

async function DiscoveryContent() {
  await connection();
  let passages = demoPassages;
  let currentTranslationLabel = translationLabel;
  let currentTranslationSource = translationSource;

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    try {
      const supabase = await createClient();
      const { data: translation, error: translationError } = await supabase
        .from("bible_translations")
        .select("code, name, source_url")
        .eq("is_active", true)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (translationError) throw translationError;

      if (translation) {
        const { data, error } = await supabase
          .from("passages")
          .select("id, reference, book, chapter, text, theme, context_note")
          .eq("translation_code", translation.code)
          .eq("status", "published")
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: false });

        if (error) throw error;

        currentTranslationLabel = translation.name;
        currentTranslationSource = translation.source_url;
        if (data?.length) {
          passages = data.map((passage: { id: string; reference: string; book: string; chapter: number; text: string; theme: string | null; context_note: string | null }) => ({
            id: passage.id,
            reference: passage.reference,
            book: passage.book,
            chapter: passage.chapter,
            text: passage.text,
            theme: passage.theme ?? "À découvrir",
            context: passage.context_note ?? "Consultez le chapitre complet pour replacer ce passage dans son contexte.",
          }));
        }
      }
    } catch { /* Le catalogue éditorial reste facultatif pendant le développement. */ }
  }

  return (
    <DiscoveryDeck
      passages={passages}
      translationLabel={currentTranslationLabel}
      translationSource={currentTranslationSource}
    />
  );
}
