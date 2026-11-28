"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../supabase/client";

export default function AccountForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setErrorMessage("");
    const supabase = createClient();
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/decouvrir");
        router.refresh();
      } else {
        const emailRedirectTo = `${window.location.origin}/auth/callback?next=/decouvrir`;
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo } });
        if (error) throw error;
        if (data.session) {
          router.replace("/decouvrir");
          router.refresh();
        } else {
          setMessage("Un lien de confirmation vient d’être envoyé à cette adresse e-mail.");
        }
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Une erreur est survenue. Réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="account-mode" role="tablist" aria-label="Connexion ou création de compte">
      <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setMessage(""); setErrorMessage(""); }}>Connexion</button>
      <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setMessage(""); setErrorMessage(""); }}>Créer un compte</button>
    </div>
    <form className="account-form" onSubmit={submit}>
      <label htmlFor="account-email">Adresse e-mail</label>
      <input id="account-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
      <label htmlFor="account-password">Mot de passe</label>
      <input id="account-password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
      <button type="submit" className="account-submit" disabled={busy}>{busy ? "Un instant…" : mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
    </form>
    {message && <p className="account-message" role="status">{message}</p>}
    {errorMessage && <p className="account-error" role="alert">{errorMessage}</p>}
  </>;
}
