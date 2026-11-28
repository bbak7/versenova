"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "../../../../supabase/client";
import styles from "../admin.module.css";

export default function UpdatePasswordForm() {
  const supabase = useMemo(() => createClient(), []);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      setReady(Boolean(data.session));
      if (error || !data.session) setNotice("Le lien est invalide ou a expiré. Retourne à la connexion admin et demande un nouveau lien.");
    });
    return () => { active = false; };
  }, [supabase]);

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) {
      setNotice("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setBusy(true);
    setNotice("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setNotice(`Mise à jour impossible : ${error.message}`);
      return;
    }
    setSaved(true);
    setNotice("Mot de passe enregistré. Tu peux maintenant te connecter à l’espace éditeur.");
    setPassword("");
    setConfirmPassword("");
  }

  return (
    <main className={styles.authShell}>
      <a className={styles.backLink} href="/admin">← Retour à l’espace éditeur</a>
      <section className={styles.authCard}>
        <p className={styles.kicker}>Espace réservé</p>
        <h1>Choisir un mot de passe</h1>
        <p className={styles.lead}>Choisis un mot de passe pour ton compte éditeur VerseNova.</p>
        {ready && !saved && (
          <form className={styles.form} onSubmit={savePassword}>
            <label>Nouveau mot de passe<input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
            <label>Confirmer le mot de passe<input type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></label>
            <p className={styles.fieldHint}>Utilise au moins 8 caractères.</p>
            <button className={styles.primaryButton} type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer le mot de passe"}</button>
          </form>
        )}
        {notice && <p className={saved ? styles.success : styles.error} role="status">{notice}</p>}
        {saved && <a className={styles.primaryButton} href="/admin" style={{ display: "grid", placeItems: "center", marginTop: 16, textDecoration: "none" }}>Aller à la connexion</a>}
      </section>
    </main>
  );
}
