"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "../../../supabase/client";
import styles from "./admin.module.css";

type PassageStatus = "draft" | "review" | "published" | "archived";
type PassageFilter = "all" | PassageStatus;
type Passage = {
  id: string;
  translation_code: string;
  book: string;
  chapter: number;
  verse_start: number;
  verse_end: number | null;
  reference: string;
  text: string;
  theme: string | null;
  context_note: string | null;
  status: PassageStatus;
  sort_order: number;
  created_at: string;
};
type Translation = { code: string; name: string; is_active: boolean };
type PassageForm = {
  translation_code: string;
  book: string;
  chapter: string;
  verse_start: string;
  verse_end: string;
  reference: string;
  text: string;
  theme: string;
  context_note: string;
  status: PassageStatus;
  sort_order: string;
};
type ViewState = "loading" | "signed-out" | "not-editor" | "ready" | "error";

const emptyForm: PassageForm = {
  translation_code: "fraLSG",
  book: "",
  chapter: "",
  verse_start: "",
  verse_end: "",
  reference: "",
  text: "",
  theme: "",
  context_note: "",
  status: "draft",
  sort_order: "0",
};

const statusLabels: Record<PassageStatus, string> = {
  draft: "Brouillon",
  review: "À relire",
  published: "Publié",
  archived: "Archivé",
};

export default function AdminWorkspace() {
  const supabase = useMemo(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return null;
    return createClient();
  }, []);
  const [view, setView] = useState<ViewState>("loading");
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [translations, setTranslations] = useState<Translation[]>([]);
  const [passages, setPassages] = useState<Passage[]>([]);
  const [form, setForm] = useState<PassageForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showRecovery, setShowRecovery] = useState(false);

  const [statusFilter, setStatusFilter] = useState<PassageFilter>("all");
  const metrics = useMemo(() => ({
    total: passages.length,
    published: passages.filter((passage) => passage.status === "published").length,
    review: passages.filter((passage) => passage.status === "review").length,
    draft: passages.filter((passage) => passage.status === "draft").length,
  }), [passages]);
  const visiblePassages = useMemo(() => statusFilter === "all" ? passages : passages.filter((passage) => passage.status === statusFilter), [passages, statusFilter]);

  const loadWorkspace = useCallback(async () => {
    if (!supabase) {
      setNotice("La configuration Supabase est absente. Vérifie les variables du fichier .env.local.");
      setView("error");
      return;
    }

    setView("loading");
    setNotice("");
    const { data: userResult, error: userError } = await supabase.auth.getUser();
    if (userError && userError.name !== "AuthSessionMissingError") {
      setNotice(`Impossible de vérifier la session : ${userError.message}`);
      setView("error");
      return;
    }
    if (!userResult.user) {
      const params = new URLSearchParams(window.location.search);
      if (params.get("auth") === "callback-error") {
        const reason = params.get("reason");
        setNotice(reason === "missing-token"
          ? "Le lien reçu n’a transmis aucun code de validation à VerseNova. Vérifie le modèle e-mail « Reset Password » dans Supabase."
          : "Supabase n’a pas pu valider ce lien. Il a peut-être expiré, déjà été utilisé ou a été ouvert dans un autre navigateur. Demande un nouveau lien et ouvre-le dans le même navigateur.");
        params.delete("auth");
        params.delete("reason");
        const query = params.toString();
        window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
      }
      setView("signed-out");
      return;
    }

    setUserId(userResult.user.id);
    setEmail(userResult.user.email ?? "");
    const { data: adminRecord, error: adminError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", userResult.user.id)
      .maybeSingle();

    if (adminError) {
      setNotice(`Vérification des droits impossible : ${adminError.message}`);
      setView("error");
      return;
    }
    if (!adminRecord) {
      setView("not-editor");
      return;
    }

    const [translationResult, passageResult] = await Promise.all([
      supabase.from("bible_translations").select("code, name, is_active").order("name"),
      supabase.from("passages")
        .select("id, translation_code, book, chapter, verse_start, verse_end, reference, text, theme, context_note, status, sort_order, created_at")
        .order("created_at", { ascending: false }),
    ]);
    if (translationResult.error || passageResult.error) {
      setNotice(`Chargement impossible : ${(translationResult.error ?? passageResult.error)?.message}`);
      setView("error");
      return;
    }

    const nextTranslations = (translationResult.data ?? []) as Translation[];
    setTranslations(nextTranslations);
    setPassages((passageResult.data ?? []) as Passage[]);
    setForm((current) => ({ ...current, translation_code: current.translation_code || nextTranslations.find((item) => item.is_active)?.code || "" }));
    setView("ready");
  }, [supabase]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setNotice("La configuration Supabase est absente. Vérifie les variables du fichier .env.local.");
      return;
    }
    setBusy(true);
    setNotice("");
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
    if (error) {
      setNotice("Connexion impossible. Vérifie l’adresse et le mot de passe de ton compte éditeur.");
      setBusy(false);
      return;
    }
    setPassword("");
    await loadWorkspace();
    setBusy(false);
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setNotice("La configuration Supabase est absente. Vérifie les variables du fichier .env.local.");
      return;
    }
    setBusy(true);
    setNotice("");
    const redirectTo = `${window.location.origin}/auth/callback?next=/admin/update-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(loginEmail, { redirectTo });
    setBusy(false);
    if (error) {
      const isEmailRateLimit = error.code === "over_email_send_rate_limit" || error.message.toLowerCase().includes("email rate limit exceeded");
      setNotice(isEmailRateLimit
        ? "La limite d’envoi d’e-mails de Supabase est atteinte. N’insiste pas sur le bouton : attends que la limite se réinitialise ou configure un SMTP personnalisé dans Supabase."
        : `Demande impossible : ${error.message}`);
      return;
    }
    setNotice("Si cette adresse correspond à un compte, un e-mail contenant le lien pour définir un nouveau mot de passe va être envoyé.");
  }

  async function signOut() {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    setBusy(false);
    if (error) {
      setNotice(`Déconnexion impossible : ${error.message}`);
      return;
    }
    setUserId("");
    setView("signed-out");
    setNotice("");
  }

  function updateForm<K extends keyof PassageForm>(key: K, value: PassageForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function startNewPassage() {
    setEditingId(null);
    setForm({ ...emptyForm, translation_code: translations.find((item) => item.is_active)?.code ?? "" });
    setNotice("");
    document.getElementById("passage-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function editPassage(passage: Passage) {
    setEditingId(passage.id);
    setForm({
      translation_code: passage.translation_code,
      book: passage.book,
      chapter: String(passage.chapter),
      verse_start: String(passage.verse_start),
      verse_end: passage.verse_end === null ? "" : String(passage.verse_end),
      reference: passage.reference,
      text: passage.text,
      theme: passage.theme ?? "",
      context_note: passage.context_note ?? "",
      status: passage.status,
      sort_order: String(passage.sort_order),
    });
    setNotice("");
    document.getElementById("passage-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resetForm() {
    setEditingId(null);
    setForm({ ...emptyForm, translation_code: translations.find((item) => item.is_active)?.code ?? "" });
  }

  async function savePassage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !userId) return;
    const verseStart = Number(form.verse_start);
    const verseEnd = form.verse_end ? Number(form.verse_end) : null;
    if (verseEnd !== null && verseEnd < verseStart) {
      setNotice("Le verset de fin doit être égal ou supérieur au verset de début.");
      return;
    }

    setBusy(true);
    setNotice("");
    const values = {
      translation_code: form.translation_code,
      book: form.book.trim(),
      chapter: Number(form.chapter),
      verse_start: verseStart,
      verse_end: verseEnd,
      reference: form.reference.trim(),
      text: form.text.trim(),
      theme: form.theme.trim() || null,
      context_note: form.context_note.trim() || null,
      status: form.status,
      sort_order: Number(form.sort_order) || 0,
      updated_by: userId,
    };
    const result = editingId
      ? await supabase.from("passages").update(values).eq("id", editingId).select("id").single()
      : await supabase.from("passages").insert({ ...values, created_by: userId }).select("id").single();

    if (result.error) {
      setNotice(`Enregistrement impossible : ${result.error.message}`);
      setBusy(false);
      return;
    }

    const successMessage = editingId ? "Passage mis à jour." : "Passage ajouté.";
    resetForm();
    await loadWorkspace();
    setNotice(successMessage);
    setBusy(false);
  }

  if (view === "loading") {
    return <main className={styles.loading} aria-live="polite">Chargement de l’espace éditeur…</main>;
  }

  if (view === "signed-out") {
    return (
      <main className={styles.authShell}>
        <a className={styles.backLink} href="/">← Retour à VerseNova</a>
        <section className={styles.authCard}>
          <p className={styles.kicker}>Espace réservé</p>
          <h1>{showRecovery ? "Définir un mot de passe" : "Connexion éditeur"}</h1>
          <p className={styles.lead}>{showRecovery ? "Saisis l’adresse e-mail de ton compte éditeur. Supabase t’enverra un lien sécurisé pour choisir un mot de passe." : "Connecte-toi avec le compte éditeur créé dans Supabase. Il n’y a pas d’inscription publique."}</p>
          {showRecovery ? (
            <form className={styles.form} onSubmit={requestPasswordReset}>
              <label>Adresse e-mail<input type="email" autoComplete="username" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} required /></label>
              <button className={styles.primaryButton} type="submit" disabled={busy}>{busy ? "Envoi…" : "Envoyer le lien"}</button>
              <button className={styles.textButton} type="button" onClick={() => { setShowRecovery(false); setNotice(""); }}>← Retour à la connexion</button>
            </form>
          ) : (
            <form className={styles.form} onSubmit={signIn}>
              <label>Adresse e-mail<input type="email" autoComplete="username" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} required /></label>
              <label>Mot de passe<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
              <button className={styles.primaryButton} type="submit" disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
              <button className={styles.textButton} type="button" onClick={() => { setShowRecovery(true); setNotice(""); }}>Définir ou réinitialiser mon mot de passe</button>
            </form>
          )}
          {notice && <p className={showRecovery && !notice.startsWith("Demande impossible") && !notice.startsWith("La limite") ? styles.success : styles.error} role="alert">{notice}</p>}
        </section>
      </main>
    );
  }

  if (view === "not-editor") {
    return (
      <main className={styles.authShell}>
        <a className={styles.backLink} href="/">← Retour à VerseNova</a>
        <section className={styles.authCard}>
          <p className={styles.kicker}>Accès refusé</p>
          <h1>Compte non autorisé</h1>
          <p className={styles.lead}>Le compte {email || "connecté"} n’est pas inscrit dans <code>public.admin_users</code>. Seul un éditeur autorisé peut gérer le catalogue.</p>
          {notice && <p className={styles.error} role="alert">{notice}</p>}
          <button className={styles.secondaryButton} type="button" onClick={signOut} disabled={busy}>Se déconnecter</button>
        </section>
      </main>
    );
  }

  if (view === "error") {
    return (
      <main className={styles.authShell}>
        <a className={styles.backLink} href="/">← Retour à VerseNova</a>
        <section className={styles.authCard}>
          <p className={styles.kicker}>Espace éditeur</p>
          <h1>Chargement impossible</h1>
          <p className={styles.error} role="alert">{notice}</p>
          <button className={styles.secondaryButton} type="button" onClick={() => void loadWorkspace()}>Réessayer</button>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.adminShell}>
      <header className={styles.header}>
        <a className={styles.brand} href="/">Verse<span>Nova</span></a>
        <div className={styles.headerActions}><span>{email}</span><button className={styles.secondaryButton} type="button" onClick={signOut} disabled={busy}>Déconnexion</button></div>
      </header>

      <section className={styles.intro}>
        <div><p className={styles.kicker}>Catalogue éditorial</p><h1>Gérer les passages</h1><p className={styles.lead}>Prépare, relis et publie les passages qui alimentent la page Découvrir.</p></div>
        <button className={styles.primaryButton} type="button" onClick={startNewPassage}>＋ Nouveau passage</button>
      </section>

      <section className={styles.metrics} aria-label="Résumé du catalogue">
        <article className={styles.metricCard}><span>Passages au catalogue</span><strong>{metrics.total}</strong><small>Tous les statuts</small></article>
        <article className={styles.metricCard}><span>Publiés</span><strong>{metrics.published}</strong><small>Visibles sur Découvrir</small></article>
        <article className={styles.metricCard}><span>À relire</span><strong>{metrics.review}</strong><small>En attente de validation</small></article>
        <article className={styles.metricCard}><span>Brouillons</span><strong>{metrics.draft}</strong><small>Pas encore publiés</small></article>
      </section>

      {notice && <p className={notice.includes("impossible") || notice.includes("doit être") ? styles.error : styles.success} role="status">{notice}</p>}

      <section className={styles.workspace}>
        <form id="passage-form" className={styles.editorCard} onSubmit={savePassage}>
          <div className={styles.cardHeading}><div><p className={styles.kicker}>{editingId ? "Modification" : "Nouvelle fiche"}</p><h2>{editingId ? "Modifier le passage" : "Ajouter un passage"}</h2></div>{editingId && <button className={styles.textButton} type="button" onClick={resetForm}>Annuler</button>}</div>

<div className={styles.editorPreview} aria-live="polite"><span>APERÇU DE LA CARTE</span><p>{form.text || "Le texte du passage apparaîtra ici."}</p><strong>{form.reference || "Référence biblique"}</strong><small>{form.theme || "Thème éditorial"} · {translations.find((item) => item.code === form.translation_code)?.name ?? "LS 1910"}</small></div>

          <label>Traduction<select value={form.translation_code} onChange={(event) => updateForm("translation_code", event.target.value)} required disabled={!translations.length}><option value="">Choisir une traduction</option>{translations.map((translation) => <option key={translation.code} value={translation.code}>{translation.name}{translation.is_active ? " · active" : " · inactive"}</option>)}</select></label>
          {!translations.length && <p className={styles.fieldHint}>Aucune traduction disponible pour ce compte. Active une traduction dans Supabase.</p>}

          <div className={styles.fieldGrid}>
            <label>Livre<input value={form.book} onChange={(event) => updateForm("book", event.target.value)} placeholder="Psaumes" required /></label>
            <label>Chapitre<input type="number" min="1" value={form.chapter} onChange={(event) => updateForm("chapter", event.target.value)} required /></label>
            <label>Verset début<input type="number" min="1" value={form.verse_start} onChange={(event) => updateForm("verse_start", event.target.value)} required /></label>
            <label>Verset fin <span className={styles.fieldHint}>(facultatif)</span><input type="number" min="1" value={form.verse_end} onChange={(event) => updateForm("verse_end", event.target.value)} /></label>
          </div>

          <label>Référence affichée<input value={form.reference} onChange={(event) => updateForm("reference", event.target.value)} placeholder="Psaume 23:1" required /></label>
          <label>Texte du passage<textarea rows={5} value={form.text} onChange={(event) => updateForm("text", event.target.value)} required /></label>
          <label>Thème <span className={styles.fieldHint}>(facultatif)</span><input value={form.theme} onChange={(event) => updateForm("theme", event.target.value)} placeholder="Confiance" /></label>
          <label>Note de contexte <span className={styles.fieldHint}>(facultatif)</span><textarea rows={3} value={form.context_note} onChange={(event) => updateForm("context_note", event.target.value)} /></label>

          <div className={styles.fieldGrid}>
            <label>Statut<select value={form.status} onChange={(event) => updateForm("status", event.target.value as PassageStatus)}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Ordre d’affichage<input type="number" min="0" value={form.sort_order} onChange={(event) => updateForm("sort_order", event.target.value)} /></label>
          </div>
          <p className={styles.fieldHint}>Un passage en brouillon ou à relire ne sera pas visible dans Découvrir. L’archivage le retire du catalogue public.</p>
          <button className={styles.primaryButton} type="submit" disabled={busy || !translations.length}>{busy ? "Enregistrement…" : editingId ? "Enregistrer les modifications" : "Enregistrer le passage"}</button>
        </form>

        <section className={styles.listSection} aria-labelledby="passages-title">
          <div className={styles.cardHeading}><div><p className={styles.kicker}>Base de données</p><h2 id="passages-title">Passages enregistrés <span className={styles.count}>{passages.length}</span></h2></div></div>
          <div className={styles.listTools}>
            <div className={styles.filters} role="group" aria-label="Filtrer les passages">
              {([{ value: "all", label: "Tout" }, { value: "published", label: "Publiés" }, { value: "review", label: "À relire" }, { value: "draft", label: "Brouillons" }, { value: "archived", label: "Archivés" }] as const).map((filter) => <button key={filter.value} type="button" className={statusFilter === filter.value ? styles.filterActive : ""} aria-pressed={statusFilter === filter.value} onClick={() => setStatusFilter(filter.value)}>{filter.label}</button>)}
            </div>
            <span className={styles.resultCount}>{visiblePassages.length} passage{visiblePassages.length > 1 ? "s" : ""}</span>
          </div>
          {visiblePassages.length ? (
            <div className={styles.passageList}>
              {visiblePassages.map((passage) => (
                <article className={styles.passageCard} key={passage.id}>
                  <div className={styles.passageTop}><span className={`${styles.status} ${styles[passage.status]}`}>{statusLabels[passage.status]}</span><span className={styles.translationCode}>{passage.translation_code}</span></div>
                  <h3>{passage.reference}</h3>
                  <p className={styles.passageText}>{passage.text}</p>
                  {passage.theme && <span className={styles.theme}>{passage.theme}</span>}
                  <div className={styles.passageFooter}><span>{passage.book} · ch. {passage.chapter} · ordre {passage.sort_order}</span><button className={styles.textButton} type="button" onClick={() => editPassage(passage)}>Modifier</button></div>
                </article>
              ))}
            </div>
          ) : (
            <div className={styles.emptyState}><h3>{passages.length ? "Aucun passage dans ce filtre" : "Le catalogue est vide"}</h3><p>{passages.length ? "Choisis un autre statut pour afficher les passages correspondants." : "Ajoute un passage avec le formulaire. Il sera enregistré en brouillon par défaut."}</p></div>
          )}
        </section>
      </section>
      <footer className={styles.footer}><a href="/decouvrir">Voir la page Découvrir ↗</a><span>Les accès sont contrôlés par Supabase Auth et les politiques RLS.</span></footer>
    </main>
  );
}
