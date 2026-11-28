"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "../../../supabase/client";

const links = [
  { href: "/decouvrir", label: "Découvrir", icon: "spark" },
  { href: "/creer", label: "Atelier de création", icon: "edit" },
  { href: "/rechercher", label: "Rechercher un verset", icon: "search" },
];

function NavIcon({ name }: { name: string }) {
  if (name === "edit") return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>;
  if (name === "search") return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/><path d="M8.2 10.8h5.2M10.8 8.2v5.2"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2Z"/></svg>;
}

function UserIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>;
}

export default function DiscoveryNavigation({ onDiscover }: { onDiscover: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  function handleNavigation(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (href === "/decouvrir" && pathname === "/decouvrir") {
      event.preventDefault();
      onDiscover();
    }
  }

  useEffect(() => {
    const supabase = createClient();
    void supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function signOut() {
    setSigningOut(true);
    const { error } = await createClient().auth.signOut();
    setSigningOut(false);
    setAccountOpen(false);
    if (!error) router.refresh();
  }

  return (
    <>
      <nav className="discovery-desktop-nav" aria-label="Navigation principale">
        {links.map((link) => <Link key={link.href} href={link.href} onClick={(event) => handleNavigation(event, link.href)} className={pathname === link.href ? "active" : ""} aria-current={pathname === link.href ? "page" : undefined}><NavIcon name={link.icon}/>{link.label}</Link>)}
      </nav>
      <details className="discovery-mobile-menu">
        <summary aria-label="Ouvrir le menu de navigation">Menu</summary>
        <nav aria-label="Navigation mobile">
          {links.map((link) => <Link key={link.href} href={link.href} onClick={(event) => handleNavigation(event, link.href)} aria-current={pathname === link.href ? "page" : undefined}><NavIcon name={link.icon}/>{link.label}</Link>)}
        </nav>
      </details>
      <div className="discovery-account">
        {user ? (
          <>
            <button type="button" className="discovery-account-trigger" aria-expanded={accountOpen} onClick={() => setAccountOpen((open) => !open)}>
              <span className="discovery-account-avatar" aria-hidden="true">{(user.email?.[0] ?? "U").toUpperCase()}</span>
              <span className="discovery-account-name">{user.user_metadata?.name || user.email?.split("@")[0] || "User"}</span>
            </button>
            {accountOpen && <div className="discovery-account-menu"><span>{user.email}</span><button type="button" onClick={signOut} disabled={signingOut}>{signingOut ? "Déconnexion…" : "Se déconnecter"}</button></div>}
          </>
        ) : <Link className="discovery-account-trigger" href="/connexion"><span className="discovery-account-avatar"><UserIcon /></span><span>Connexion</span></Link>}
      </div>
    </>
  );
}
