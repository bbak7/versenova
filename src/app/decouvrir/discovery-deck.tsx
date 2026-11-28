"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import type { DemoPassage } from "@/lib/demo-passages";
import styles from "./discovery-deck.module.css";
import DiscoveryNavigation from "./discovery-navigation";

const FAVORITES_KEY = "versenova:favorites:v1";
const REMEMBER_ORDER_KEY = "versenova:remember-discovery-order:v1";
const DISCOVERY_SESSION_KEY = "versenova:discovery-session:v1";

type DiscoverySnapshot = { version: 1; order: string[]; currentId: string | null; theme: string };

function shuffleIds(ids: string[], avoidFirst?: string) {
  const shuffled = [...ids];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  if (shuffled.length > 1 && avoidFirst && shuffled[0] === avoidFirst) {
    const swapIndex = 1 + Math.floor(Math.random() * (shuffled.length - 1));
    [shuffled[0], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[0]];
  }
  return shuffled;
}

function prioritizeIds(front: string[], fullOrder: string[]) {
  const frontSet = new Set(front);
  return [...front, ...fullOrder.filter((id) => !frontSet.has(id))];
}

type CardPalette = {
  id: string;
  start: string;
  end: string;
  ink: string;
  muted: string;
  chip: string;
  decoration: string;
};

const cardPalettes: CardPalette[] = [
  { id: "berry", start: "#e93879", end: "#9c2eaa", ink: "#fffdfd", muted: "rgba(255,253,253,.76)", chip: "rgba(255,255,255,.17)", decoration: "rgba(255,255,255,.10)" },
  { id: "violet", start: "#8f43f4", end: "#4c2bb1", ink: "#ffffff", muted: "rgba(255,255,255,.76)", chip: "rgba(255,255,255,.16)", decoration: "rgba(255,255,255,.10)" },
  { id: "sunrise", start: "#ffd979", end: "#f2a64f", ink: "#2b2034", muted: "rgba(43,32,52,.68)", chip: "rgba(255,255,255,.43)", decoration: "rgba(255,255,255,.24)" },
  { id: "petal", start: "#fff2df", end: "#f0ddfb", ink: "#2d2237", muted: "rgba(45,34,55,.66)", chip: "rgba(255,255,255,.58)", decoration: "rgba(255,255,255,.42)" },
  { id: "lagoon", start: "#c8f0e7", end: "#91d4dc", ink: "#1f3036", muted: "rgba(31,48,54,.67)", chip: "rgba(255,255,255,.45)", decoration: "rgba(255,255,255,.28)" },
  { id: "midnight", start: "#342743", end: "#17131f", ink: "#fffdfd", muted: "rgba(255,253,253,.72)", chip: "rgba(255,255,255,.14)", decoration: "rgba(183,142,255,.13)" },
];

function paletteFor(id: string, cardIndex: number) {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return cardPalettes[(hash + cardIndex) % cardPalettes.length];
}

function cardStyle(palette: CardPalette): CSSProperties {
  return {
    "--poster-background": `linear-gradient(145deg, ${palette.start} 0%, ${palette.end} 100%)`,
    "--poster-text": palette.ink,
    "--poster-muted": palette.muted,
    "--poster-chip": palette.chip,
    "--poster-decoration": palette.decoration,
  } as CSSProperties;
}

function BrandMark() {
  return (
    <span aria-hidden="true" className="brand-mark">
      <svg viewBox="0 0 36 36" fill="none">
        <path d="M18 3.5 21.5 14.5 32.5 18l-11 3.5L18 32.5l-3.5-11L3.5 18l11-3.5L18 3.5Z" />
        <circle cx="18" cy="18" r="3.25" />
      </svg>
    </span>
  );
}

function Icon({ name }: { name: "bookmark" | "arrow" | "share" | "close" | "poster" }) {
  if (name === "bookmark") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.75 4.75h10.5v15L12 16.2l-5.25 3.55v-15Z" /></svg>;
  }
  if (name === "arrow") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>;
  }
  if (name === "share") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" /></svg>;
  }
  if (name === "poster") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 15l2.3-2.5 2 2 2.7-3 2 3.5M8 8.5h.01" /></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
}

function ToggleMark({ enabled }: { enabled: boolean }) {
  return <span className={`discovery-switch-track${enabled ? " enabled" : ""}`} aria-hidden="true"><span /></span>;
}

type DiscoveryDeckProps = {
  passages: DemoPassage[];
  translationLabel: string;
  translationSource: string;
};

export default function DiscoveryDeck({ passages, translationLabel, translationSource }: DiscoveryDeckProps) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesReady, setFavoritesReady] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState("Tout");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [deckOrder, setDeckOrder] = useState<string[]>([]);
  const [rememberOrder, setRememberOrder] = useState(false);
  const [deckReady, setDeckReady] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [swipeDirection, setSwipeDirection] = useState<"left" | "right" | null>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const sessionInitialized = useRef(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(FAVORITES_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setFavorites(parsed.filter((value): value is string => typeof value === "string"));
        }
      }
    } catch {
      setNotice("Les favoris ne sont pas disponibles dans ce navigateur.");
    } finally {
      setFavoritesReady(true);
    }
  }, []);

  useEffect(() => {
    if (!favoritesReady) return;
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      setNotice("Impossible d’enregistrer ce favori dans le navigateur.");
    }
  }, [favorites, favoritesReady]);

  const themeOptions = useMemo(() => ["Tout", ...new Set(passages.map((item) => item.theme).filter((theme) => theme && theme !== "À découvrir"))], [passages]);
  const orderedPassages = useMemo(() => {
    const byId = new Map(passages.map((item) => [item.id, item]));
    const ordered = deckOrder.map((id) => byId.get(id)).filter((item): item is DemoPassage => Boolean(item));
    const orderedIds = new Set(ordered.map((item) => item.id));
    return [...ordered, ...passages.filter((item) => !orderedIds.has(item.id))];
  }, [deckOrder, passages]);
  const visiblePassages = useMemo(() => {
    const source = showFavorites ? orderedPassages.filter((item) => favorites.includes(item.id)) : orderedPassages;
    return selectedTheme === "Tout" ? source : source.filter((item) => item.theme === selectedTheme);
  }, [favorites, orderedPassages, selectedTheme, showFavorites]);

  useEffect(() => {
    if (sessionInitialized.current) return;
    sessionInitialized.current = true;
    const ids = passages.map((item) => item.id);
    let restored = false;
    try {
      const shouldRemember = window.localStorage.getItem(REMEMBER_ORDER_KEY) === "true";
      setRememberOrder(shouldRemember);
      const rawSnapshot = shouldRemember ? window.localStorage.getItem(DISCOVERY_SESSION_KEY) : null;
      if (rawSnapshot) {
        const snapshot = JSON.parse(rawSnapshot) as Partial<DiscoverySnapshot>;
        if (snapshot.version === 1 && Array.isArray(snapshot.order)) {
          const validOrder = [...new Set(snapshot.order.filter((id): id is string => typeof id === "string" && ids.includes(id)))];
          const validIds = new Set(validOrder);
          const completeOrder = [...validOrder, ...shuffleIds(ids.filter((id) => !validIds.has(id)))];
          const nextTheme = typeof snapshot.theme === "string" && themeOptions.includes(snapshot.theme) ? snapshot.theme : "Tout";
          const byId = new Map(passages.map((item) => [item.id, item]));
          const themed = completeOrder.map((id) => byId.get(id)).filter((item): item is DemoPassage => item !== undefined && (nextTheme === "Tout" || item.theme === nextTheme));
          const restoredIndex = typeof snapshot.currentId === "string" ? themed.findIndex((item) => item.id === snapshot.currentId) : 0;
          if (completeOrder.length) {
            setDeckOrder(completeOrder);
            setSelectedTheme(nextTheme);
            setCurrentIndex(Math.max(0, restoredIndex));
            restored = true;
          }
        }
      }
      if (!restored) setDeckOrder(shuffleIds(ids));
    } catch {
      setDeckOrder(shuffleIds(ids));
      setNotice("La reprise de votre ordre n’est pas disponible dans ce navigateur.");
    } finally {
      setDeckReady(true);
    }
  }, [passages, themeOptions]);

  useEffect(() => {
    if (!deckReady || !rememberOrder) return;
    const currentId = visiblePassages[currentIndex]?.id ?? null;
    const snapshot: DiscoverySnapshot = { version: 1, order: deckOrder, currentId, theme: selectedTheme };
    try {
      window.localStorage.setItem(DISCOVERY_SESSION_KEY, JSON.stringify(snapshot));
    } catch {
      setNotice("Impossible d’enregistrer votre ordre de découverte sur cet appareil.");
    }
  }, [currentIndex, deckOrder, deckReady, rememberOrder, selectedTheme, visiblePassages]);
  const passage = visiblePassages[currentIndex];
  const palette = passage ? paletteFor(passage.id, currentIndex) : cardPalettes[0];

  function moveBy(delta: number) {
    setContextOpen(false);
    setNotice("");
    const count = visiblePassages.length;
    if (!count) return;
    if (delta > 0 && currentIndex >= count - 1) {
      const visibleIds = visiblePassages.map((item) => item.id);
      setDeckOrder((order) => prioritizeIds(shuffleIds(visibleIds, visibleIds[visibleIds.length - 1]), order.length ? order : passages.map((item) => item.id)));
      setCurrentIndex(0);
      return;
    }
    setCurrentIndex((index) => (index + delta + count) % count);
  }

  function animateMove(delta: number) {
    if (swipeDirection || !visiblePassages.length) return;
    setSwipeDirection(delta > 0 ? "left" : "right");
  }

  function toggleRememberOrder(checked: boolean) {
    setRememberOrder(checked);
    try {
      window.localStorage.setItem(REMEMBER_ORDER_KEY, String(checked));
      if (!checked) window.localStorage.removeItem(DISCOVERY_SESSION_KEY);
    } catch {
      setNotice("Impossible de mémoriser votre ordre de découverte sur cet appareil.");
    }
  }

  function finishSwipe() {
    if (!swipeDirection) return;
    moveBy(swipeDirection === "left" ? 1 : -1);
    setSwipeDirection(null);
  }

  function toggleFavorite() {
    if (!passage) return;
    const isSaved = favorites.includes(passage.id);
    setFavorites((current) => isSaved
      ? current.filter((id) => id !== passage.id)
      : [...current, passage.id]);
    setNotice(isSaved ? "Retiré de vos favoris." : "Enregistré dans vos favoris sur cet appareil.");
  }

  function wrapText(ctx: CanvasRenderingContext2D, value: string, maxWidth: number) {
    const words = value.trim().split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  async function createShareImage(target: DemoPassage, colors: CardPalette) {
    await document.fonts.ready;
    await Promise.all([document.fonts.load('500 67px "Newsreader"'), document.fonts.load('500 18px "Plus Jakarta Sans"')]);
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
    gradient.addColorStop(0, colors.start);
    gradient.addColorStop(1, colors.end);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = colors.decoration;
    ctx.beginPath();
    ctx.arc(920, 150, 260, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(90, 1180, 200, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = colors.ink;
    ctx.font = '700 27px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText("✦  VERSENOVA", 540, 106);
    ctx.font = '600 22px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.globalAlpha = 0.84;
    ctx.fillText(target.theme.toLocaleUpperCase("fr-FR"), 540, 170);
    ctx.globalAlpha = 1;

    const maxWidth = 830;
    let fontSize = 67;
    let lines: string[] = [];
    do {
      ctx.font = `500 ${fontSize}px "Newsreader", Georgia, serif`;
      lines = wrapText(ctx, target.text, maxWidth);
      if (lines.length * fontSize * 1.36 <= 700 || fontSize <= 42) break;
      fontSize -= 2;
    } while (fontSize > 40);

    ctx.fillStyle = colors.ink;
    ctx.font = `500 ${fontSize}px "Newsreader", Georgia, serif`;
    ctx.textBaseline = "middle";
    const lineGap = fontSize * 1.36;
    const firstY = 655 - ((lines.length - 1) * lineGap) / 2;
    lines.forEach((line, index) => ctx.fillText(line, 540, firstY + index * lineGap, maxWidth));

    ctx.textBaseline = "alphabetic";
    ctx.font = '700 35px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(target.reference, 540, 1065, maxWidth);
    ctx.globalAlpha = 0.76;
    ctx.font = '500 23px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(translationLabel, 540, 1110, maxWidth);
    ctx.globalAlpha = 1;
    ctx.font = '500 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.globalAlpha = 0.78;
    ctx.fillText("Une parole à garder près de soi", 540, 1252);
    ctx.globalAlpha = 1;

    return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  async function sharePassage() {
    if (!passage) return;
    setNotice("Préparation de votre affiche…");
    try {
      const blob = await createShareImage(passage, palette);
      if (!blob) throw new Error("Canvas unavailable");
      const file = new File([blob], `VerseNova-${passage.reference.replace(/[^\w-]+/g, "-")}.png`, { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: passage.reference, text: `${passage.reference} · ${translationLabel}` });
        setNotice("Votre affiche a été partagée.");
      } else {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setNotice("Affiche téléchargée en PNG, prête à partager.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        setNotice("");
        return;
      }
      setNotice("L’affiche n’a pas pu être préparée.");
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest("button, a")) return;
    pointerStart.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerUp(event: PointerEvent<HTMLElement>) {
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) < 55 || Math.abs(deltaX) < Math.abs(deltaY) * 1.15) return;
    animateMove(deltaX < 0 ? 1 : -1);
  }

  function switchView(nextView: boolean) {
    setShowFavorites(nextView);
    setSelectedTheme("Tout");
    setCurrentIndex(0);
    setContextOpen(false);
    setSwipeDirection(null);
    setNotice("");
  }

  return (
    <main className="discovery-shell">
      <header className="discovery-header">
        <Link className="brand" href="/" aria-label="VerseNova, retourner à l’accueil">
          <BrandMark />
          <span>Verse<span className="brand-light">Nova</span></span>
        </Link>
        <DiscoveryNavigation onDiscover={() => switchView(false)} />
      </header>
      <div className="discovery-workspace">
        <aside className="discovery-sidebar" aria-label="Favoris et préférences">
          <button type="button" className={`discovery-favorites-link${showFavorites ? " active" : ""}`} aria-pressed={showFavorites} onClick={() => switchView(true)}><Icon name="bookmark" /><span>Favoris</span><span className="discovery-favorite-count">{favorites.length}</span></button>
          <div className="discovery-theme-picker">
            <button type="button" className="discovery-theme-trigger" aria-expanded={themeMenuOpen} aria-haspopup="listbox" onClick={() => setThemeMenuOpen((open) => !open)}>
              <strong>{selectedTheme}</strong><svg className="discovery-theme-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
            </button>
            {themeMenuOpen && <div className="discovery-theme-menu" role="listbox" aria-label="Filtrer les passages par thème">
              {themeOptions.map((theme) => <button type="button" role="option" aria-selected={selectedTheme === theme} key={theme} className={`${styles.themeFilterButton} ${selectedTheme === theme ? styles.themeFilterActive : ""}`} onClick={() => { setSelectedTheme(theme); setCurrentIndex(0); setContextOpen(false); setThemeMenuOpen(false); setShowFavorites(false); }}>{theme}</button>)}
            </div>}
          </div>
          <label className="discovery-remember">
            <input type="checkbox" checked={rememberOrder} onChange={(event) => toggleRememberOrder(event.target.checked)} />
            <span className="discovery-remember-copy"><strong>Reprendre ma dernière carte</strong><small>{rememberOrder ? "Ta position sera conservée" : "Garder l’ordre et la position"}</small></span>
            <ToggleMark enabled={rememberOrder} />
          </label>
        </aside>
        <section className="discovery-main">
          <header className="discovery-main-heading" aria-labelledby="discovery-title">
            <div><p className="section-kicker">À EXPLORER</p><h1 id="discovery-title">Un passage à la fois.</h1><p className="discovery-subtitle">Des paroles à garder, méditer et partager.</p></div>
          </header>
      {passage ? (
        <section className="discovery-stage" aria-label="Passage à découvrir">
          <div className="card-deck">
          <div className="card-stack card-stack-back" aria-hidden="true" />
          <div className="card-stack card-stack-front" aria-hidden="true" />
          <article
            className={`passage-card${swipeDirection ? ` swipe-${swipeDirection}` : ""}`}
            style={cardStyle(palette)}
            data-palette={palette.id}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => { pointerStart.current = null; }}
            onAnimationEnd={finishSwipe}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") animateMove(-1);
              if (event.key === "ArrowRight") animateMove(1);
            }}
            aria-label={`${passage.reference}, ${translationLabel}. Balayez pour passer au verset suivant.`}
            tabIndex={0}
          >
            <div className="passage-card-top">
              <span className="passage-card-brand"><BrandMark /> <span>VERSE<span>NOVA</span></span></span>
              <span className="theme-chip">{passage.theme}</span>
            </div>
            <div className="passage-card-body">
              <span className="quote-mark" aria-hidden="true">“</span>
              <p className="passage-text">{passage.text}</p>
              <div className="passage-reference">
                <span className="reference-line" />
                <span>{passage.reference}</span>
              </div>
            </div>
            <div className="passage-card-footer">
              <span className="translation-label">{translationLabel}</span>
              <div className="card-actions">
                <button type="button" className={`icon-button ${favorites.includes(passage.id) ? "saved" : ""}`} onClick={toggleFavorite} aria-label={favorites.includes(passage.id) ? "Retirer des favoris" : "Ajouter aux favoris"} aria-pressed={favorites.includes(passage.id)} title={favorites.includes(passage.id) ? "Retirer des favoris" : "Ajouter aux favoris"}>
                  <Icon name="bookmark" />
                </button>
                <Link className="icon-button" href={{ pathname: "/creer", query: { text: passage.text, reference: passage.reference, translation: translationLabel } }} aria-label="Personnaliser cette affiche" title="Personnaliser cette affiche">
                  <Icon name="poster" />
                </Link>
                <button type="button" className="icon-button" onClick={sharePassage} aria-label="Partager l’affiche du passage" title="Partager l’affiche">
                  <Icon name="share" />
                </button>
              </div>
            </div>
          </article>
          </div>

          <div className="deck-controls">
            <button type="button" className="round-control" onClick={() => animateMove(-1)} disabled={!!swipeDirection} aria-label="Passage précédent">←</button>
            <button type="button" className="context-toggle" onClick={() => setContextOpen((open) => !open)} aria-expanded={contextOpen}>
              {contextOpen ? "Masquer le contexte" : "Lire le contexte"}
              <span aria-hidden="true">{contextOpen ? "−" : "+"}</span>
            </button>
            <button type="button" className="round-control next-control" onClick={() => animateMove(1)} disabled={!!swipeDirection} aria-label="Passage suivant"><Icon name="arrow" /></button>
          </div>
          <p className="swipe-hint"><span aria-hidden="true">↔</span> Faites glisser la carte vers la gauche ou la droite</p>

          {contextOpen && (
            <aside className="context-panel" aria-label={`Contexte de ${passage.reference}`}>
              <div className="context-heading"><span>01 / CONTEXTE</span><button type="button" onClick={() => setContextOpen(false)} aria-label="Fermer le contexte"><Icon name="close" /></button></div>
              <h2>{passage.book} {passage.chapter}</h2>
              <p>{passage.context}</p>
              <a href={translationSource} target="_blank" rel="noreferrer">Lire la traduction à la source <span aria-hidden="true">↗</span></a>
            </aside>
          )}
          <p className="source-credit">Texte : {translationLabel} · <a href={translationSource} target="_blank" rel="noreferrer">eBible.org</a> · domaine public</p>
        </section>
      ) : (
        <section className="empty-favorites" aria-live="polite">
          <div className="empty-mark"><BrandMark /></div>
          <h2>Vos favoris vous attendent.</h2>
          <p>Enregistrez un passage pendant votre découverte : vous pourrez le retrouver ici sur cet appareil.</p>
          <button type="button" className="primary-button" onClick={() => switchView(false)}>Reprendre la découverte <Icon name="arrow" /></button>
        </section>
      )}

        </section>
      </div>

      <footer className="discovery-footer">
        <span>VerseNova · Affiches bibliques à partager</span>
        <Link href="/">Retour à l’accueil</Link>
      </footer>
      <p className="sr-only" role="status" aria-live="polite">{notice}</p>
    </main>
  );
}
