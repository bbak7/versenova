"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import type { DemoPassage } from "@/lib/demo-passages";
import { colorFor, lookFor } from "./deck-looks";
import { extendSeq } from "./deck-order";
import { KEYS, readJson, writeJson } from "./deck-storage";
import styles from "./swipe-deck.module.css";

type Props = { passages: DemoPassage[]; translationLabel: string; translationSource: string };
type Mode = "system" | "light" | "dark";
type Nav = { seq: string[]; cur: number; dirs: Record<number, 1 | -1> };

const PATHS: Record<string, ReactNode> = {
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>,
  book: <><path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13C17 4 14 4.5 12 6z" /><path d="M12 6v13" /></>,
  heart: <path d="M12 21s-8-5-9.5-10A5 5 0 0 1 12 7a5 5 0 0 1 9.5 4C20 16 12 21 12 21z" />,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />,
  menu: <><path d="M4 6h9M19 6h1M4 12h3M13 12h7M4 18h11M21 18h-1" /><circle cx="16" cy="6" r="2.5" /><circle cx="10" cy="12" r="2.5" /><circle cx="18" cy="18" r="2.5" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z" /></>,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>,
};

function Icon({ name }: { name: keyof typeof PATHS }) {
  return <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;
}

const noopSubscribe = () => () => {};
function subscribeLightPreference(callback: () => void) {
  const query = window.matchMedia("(prefers-color-scheme: light)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
const systemPrefersLight = () => window.matchMedia("(prefers-color-scheme: light)").matches;

function poolFor(passages: DemoPassage[], filter: string) {
  return passages.filter((item) => filter === "Tous" || item.theme === filter).map((item) => item.id);
}

function initialDeck(passages: DemoPassage[]) {
  const ids = new Set(passages.map((item) => item.id));
  const themes = new Set(passages.map((item) => item.theme));
  const seen = new Set(readJson<string[]>(KEYS.seen, []).filter((id) => ids.has(id)));
  const resume = readJson<boolean>(KEYS.resume, false) === true;
  const saved = resume ? readJson<{ f?: string; o?: unknown } | null>(KEYS.state, null) : null;
  let filter = "Tous";
  let seq: string[] = [];
  if (saved && Array.isArray(saved.o)) {
    if (typeof saved.f === "string" && themes.has(saved.f)) filter = saved.f;
    seq = saved.o.filter((id): id is string => typeof id === "string" && ids.has(id));
  }
  const extended = extendSeq(seq, 0, poolFor(passages, filter), seen);
  const known = new Set(extended.seen);
  if (extended.seq[0]) known.add(extended.seq[0]);
  writeJson(KEYS.seen, [...known]);
  writeJson(KEYS.state, { f: filter, o: extended.seq.slice(0, 60) });
  return { filter, resume, seq: extended.seq, seen: known };
}

export default function SwipeDeck(props: Props) {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!mounted) return <main className={styles.root} aria-busy="true"><p className={styles.boot}>Chargement des passages…</p></main>;
  return <Deck {...props} />;
}

function Deck({ passages, translationLabel, translationSource }: Props) {
  const byId = useMemo(() => new Map(passages.map((item) => [item.id, item])), [passages]);
  const looks = useMemo(() => new Map(passages.map((item) => [item.id, lookFor(item.id, item.theme)])), [passages]);
  const themes = useMemo(() => ["Tous", ...Array.from(new Set(passages.map((item) => item.theme))).sort((a, b) => a.localeCompare(b, "fr"))], [passages]);

  const [init] = useState(() => initialDeck(passages));
  const [filter, setFilter] = useState(init.filter);
  const [nav, setNav] = useState<Nav>({ seq: init.seq, cur: 0, dirs: {} });
  const [flipped, setFlipped] = useState(false);
  const [favs, setFavs] = useState<string[]>(() => readJson<string[]>(KEYS.favorites, []).filter((id) => passages.some((item) => item.id === id)));
  const [resume, setResume] = useState(init.resume);
  const [mode, setMode] = useState<Mode>(() => readJson<Mode>(KEYS.mode, "system"));
  const [toast, setToast] = useState("");
  const [intro, setIntro] = useState(true);
  const systemLight = useSyncExternalStore(subscribeLightPreference, systemPrefersLight, () => false);

  const seenRef = useRef(init.seen);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; dx: number; dy: number; lx: number; lt: number; v: number; moved: boolean } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const themesDialog = useRef<HTMLDialogElement>(null);
  const favsDialog = useRef<HTMLDialogElement>(null);
  const settingsDialog = useRef<HTMLDialogElement>(null);
  const api = useRef<{ next: (dir: 1 | -1) => void; prev: () => void; flip: () => void; fav: () => void }>({ next: () => {}, prev: () => {}, flip: () => {}, fav: () => {} });

  const currentId = nav.seq[nav.cur];
  const current = byId.get(currentId);
  const isLight = mode === "light" || (mode === "system" && systemLight);
  const glowColor = colorFor(current?.theme ?? "");

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  function say(message: string) {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 1800);
  }

  function topCard() {
    return stageRef.current?.querySelector<HTMLElement>('[data-top="true"]') ?? null;
  }

  function resetGesture() {
    const stage = stageRef.current;
    if (stage) {
      stage.style.setProperty("--dx", "0");
      stage.style.setProperty("--dy", "0");
      stage.style.setProperty("--p", "0");
      delete stage.dataset.drag;
    }
    const top = topCard();
    top?.style.setProperty("--rx", "0");
    top?.style.setProperty("--ry", "0");
  }

  function commit(seq: string[], cur: number, dirs: Nav["dirs"], activeFilter: string) {
    const id = seq[cur];
    if (id) seenRef.current = new Set(seenRef.current).add(id);
    writeJson(KEYS.seen, [...seenRef.current]);
    writeJson(KEYS.state, { f: activeFilter, o: seq.slice(cur, cur + 60) });
    resetGesture();
    setNav({ seq, cur, dirs });
    setFlipped(false);
  }

  function advance(dir: 1 | -1) {
    const extended = extendSeq(nav.seq, nav.cur + 1, poolFor(passages, filter), seenRef.current);
    seenRef.current = new Set(extended.seen);
    const kept = Object.fromEntries(Object.entries(nav.dirs).filter(([key]) => Number(key) >= nav.cur - 3)) as Nav["dirs"];
    commit(extended.seq, nav.cur + 1, { ...kept, [nav.cur]: dir }, filter);
  }

  function goBack() {
    if (nav.cur === 0) return;
    commit(nav.seq, nav.cur - 1, nav.dirs, filter);
  }

  function rebuild(nextFilter: string, first?: string) {
    const extended = extendSeq(first ? [first] : [], 0, poolFor(passages, nextFilter), seenRef.current);
    seenRef.current = new Set(extended.seen);
    setFilter(nextFilter);
    commit(extended.seq, 0, {}, nextFilter);
  }

  function toggleFavorite() {
    if (!currentId) return;
    const next = favs.includes(currentId) ? favs.filter((id) => id !== currentId) : [...favs, currentId];
    setFavs(next);
    writeJson(KEYS.favorites, next);
    say(next.includes(currentId) ? "Ajouté aux favoris sur cet appareil" : "Retiré des favoris");
  }

  function removeFavorite(id: string) {
    const next = favs.filter((item) => item !== id);
    setFavs(next);
    writeJson(KEYS.favorites, next);
  }

  function sharePassage() {
    if (!current) return;
    const text = `« ${current.text} » — ${current.reference} (${translationLabel})`;
    if (navigator.share) {
      navigator.share({ title: current.reference, text }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => say("Verset copié"), () => say("Copie impossible"));
    } else {
      say("Partage non disponible");
    }
  }

  function toggleMode() {
    const next: Mode = isLight ? "dark" : "light";
    setMode(next);
    writeJson(KEYS.mode, next);
  }

  function toggleResume(checked: boolean) {
    setResume(checked);
    writeJson(KEYS.resume, checked);
    say(checked ? "Reprise activée" : "Nouvel ordre à chaque visite");
  }

  useEffect(() => {
    api.current = { next: advance, prev: goBack, flip: () => setFlipped((value) => !value), fav: toggleFavorite };
  });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      const target = event.target as HTMLElement;
      if ((target.tagName === "BUTTON" || target.tagName === "A") && (event.key === "Enter" || event.key === " ")) return;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") { event.preventDefault(); api.current.next(-1); }
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") { event.preventDefault(); api.current.prev(); }
      else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); api.current.flip(); }
      else if (event.key === "f" || event.key === "F") api.current.fav();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function tilt(card: HTMLElement, nx: number, ny: number) {
    card.style.setProperty("--rx", (-ny * 14).toFixed(1));
    card.style.setProperty("--ry", (nx * 18).toFixed(1));
    card.style.setProperty("--gx", String(50 + nx * 100));
    card.style.setProperty("--gy", String(50 + ny * 100));
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const top = topCard();
    const target = event.target as HTMLElement;
    if (!top || !top.contains(target) || target.closest("a, button")) return;
    dragRef.current = { x: event.clientX, y: event.clientY, dx: 0, dy: 0, lx: event.clientX, lt: performance.now(), v: 0, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const top = topCard();
    const stage = stageRef.current;
    if (!top || !stage) return;
    const drag = dragRef.current;
    if (!drag) {
      if (event.pointerType === "mouse") {
        const box = top.getBoundingClientRect();
        tilt(top, (event.clientX - box.left) / box.width - 0.5, (event.clientY - box.top) / box.height - 0.5);
      }
      return;
    }
    drag.dx = event.clientX - drag.x;
    drag.dy = event.clientY - drag.y;
    const now = performance.now();
    drag.v = (event.clientX - drag.lx) / Math.max(now - drag.lt, 1);
    drag.lx = event.clientX;
    drag.lt = now;
    if (!drag.moved && Math.hypot(drag.dx, drag.dy) > 6) {
      drag.moved = true;
      stage.dataset.drag = "1";
    }
    if (!drag.moved) return;
    stage.style.setProperty("--dx", String(drag.dx));
    stage.style.setProperty("--dy", String(drag.dy));
    stage.style.setProperty("--p", String(Math.min(Math.abs(drag.dx) / 220, 1)));
    tilt(top, Math.max(-0.5, Math.min(0.5, -drag.dx / 600)), Math.max(-0.5, Math.min(0.5, drag.dy / 700)));
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* capture déjà relâchée */ }
    if (!drag.moved) {
      resetGesture();
      if (event.type === "pointerup") setFlipped((value) => !value);
      return;
    }
    if (Math.abs(drag.dx) > 95 || Math.abs(drag.v) > 0.7) advance(drag.dx < 0 ? -1 : 1);
    else resetGesture();
  }

  const positions: number[] = [];
  for (let pos = Math.max(0, nav.cur - 2); pos <= nav.cur + 4; pos += 1) positions.push(pos);
  const favoritePassages = favs.map((id) => byId.get(id)).filter((item): item is DemoPassage => Boolean(item)).reverse();
  const closeOnBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => { if (event.target === event.currentTarget) event.currentTarget.close(); };
  const contextText = (value: string) => value.replace(/^\[DÉMO\]\s*/, "");

  return (
    <main className={styles.root} data-theme={mode === "system" ? undefined : mode}>
      <div className={styles.glow} style={{ background: glowColor }} aria-hidden="true" />

      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="VerseNova, retourner à l’accueil">VerseNova</Link>
        <div className={styles.tools}>
          <button type="button" className={styles.round} onClick={() => favsDialog.current?.showModal()} aria-label={`Mes favoris (${favs.length})`} aria-haspopup="dialog">
            <Icon name="heart" /><span className={styles.badge} hidden={!favs.length}>{favs.length}</span>
          </button>
          <button type="button" className={styles.round} onClick={() => settingsDialog.current?.showModal()} aria-label="Menu et réglages" aria-haspopup="dialog"><Icon name="menu" /></button>
          <button type="button" className={styles.round} onClick={toggleMode} aria-label={isLight ? "Passer en mode sombre" : "Passer en mode clair"}><Icon name={isLight ? "moon" : "sun"} /></button>
        </div>
      </header>

      <div className={styles.themes}>
        <button type="button" className={styles.allBtn} onClick={() => themesDialog.current?.showModal()} aria-haspopup="dialog"><Icon name="grid" />Thèmes</button>
        <div className={styles.scroller} role="group" aria-label="Filtrer par thème">
          {themes.map((theme) => (
            <button key={theme} type="button" className={styles.chip} aria-pressed={theme === filter} style={{ "--c": theme === "Tous" ? "var(--muted)" : colorFor(theme) } as CSSProperties} onClick={() => rebuild(theme)}>{theme}</button>
          ))}
        </div>
      </div>

      <div className={styles.scene}>
        <div
          ref={stageRef}
          className={`${styles.stage}${intro ? ` ${styles.intro}` : ""}`}
          role="group"
          aria-roledescription="carrousel"
          aria-label="Cartes de versets"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onPointerLeave={() => { if (!dragRef.current) { const top = topCard(); top?.style.setProperty("--rx", "0"); top?.style.setProperty("--ry", "0"); } }}
        >
          {positions.map((pos) => {
            const item = byId.get(nav.seq[pos]);
            const look = item ? looks.get(item.id) : undefined;
            if (!item || !look) return null;
            const d = pos - nav.cur;
            const state = d < 0 ? styles.gone : d === 0 ? styles.top : d >= 4 ? styles.far : "";
            const cardStyle = { "--d": d, "--sk": pos % 2 ? 1 : -1, "--dir": nav.dirs[pos] ?? 1, "--bf": look.bf, "--bb": look.bb, "--cf": look.cf, "--tg": look.tg, "--ts": look.ts } as CSSProperties;
            return (
              <div key={pos} className={`${styles.card} ${state}${d === 0 && flipped ? ` ${styles.flipped}` : ""}`} style={cardStyle} data-top={d === 0 ? "true" : undefined} aria-hidden={d !== 0} inert={d !== 0}>
                <div className={styles.tilt}>
                  <div className={styles.flip}>
                    <div className={`${styles.face} ${styles.front}`}>
                      <div className={styles.glare} />
                      <span className={styles.tag}>{item.theme}</span>
                      <p className={`${styles.verse}${item.text.length > 130 ? ` ${styles.long}` : ""}`}>{item.text}</p>
                      <div className={styles.ref}><b>{item.reference}</b><span>{translationLabel}</span></div>
                    </div>
                    <div className={`${styles.face} ${styles.back}`}>
                      <div className={styles.glare} />
                      <h2 className={styles.backTitle}>Contexte</h2>
                      <p className={styles.backSub}>{item.book} {item.chapter}</p>
                      <p className={styles.note}>{contextText(item.context)}</p>
                      <Link className={styles.cta} href={{ pathname: "/creer", query: { text: item.text, reference: item.reference, translation: translationLabel } }}><Icon name="edit" />Créer une affiche</Link>
                      <p className={styles.credit}>{item.reference} · {translationLabel}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={styles.meta}>
        <div className={styles.dock} role="toolbar" aria-label="Actions sur la carte">
          <button type="button" className={styles.act} onClick={goBack} disabled={nav.cur === 0}><span className={styles.ic}><Icon name="undo" /></span>Retour</button>
          <button type="button" className={styles.act} onClick={() => setFlipped((value) => !value)} aria-pressed={flipped}><span className={styles.ic}><Icon name="book" /></span>Contexte</button>
          <button type="button" className={`${styles.act} ${styles.big} ${styles.fav}`} onClick={toggleFavorite} aria-pressed={favs.includes(currentId ?? "")}><span className={styles.ic}><Icon name="heart" /></span>Favori</button>
          <button type="button" className={styles.act} onClick={sharePassage}><span className={styles.ic}><Icon name="share" /></span>Partager</button>
          <button type="button" className={`${styles.act} ${styles.primary}`} onClick={() => advance(1)}><span className={styles.ic}><Icon name="arrow" /></span>Suivant</button>
        </div>
        <p className={styles.hint}>Texte : {translationLabel} · <a href={translationSource} target="_blank" rel="noreferrer">eBible.org</a> · domaine public<span className={styles.kbd}> · Clavier : ← → · Entrée · F</span></p>
      </div>

      <dialog ref={themesDialog} className={styles.dialog} aria-label="Tous les thèmes" onClick={closeOnBackdrop}>
        <div className={styles.dh}><h2 className={styles.dtitle}>Choisir un thème</h2><button type="button" className={styles.round} onClick={() => themesDialog.current?.close()} aria-label="Fermer"><Icon name="close" /></button></div>
        <div className={styles.grid}>
          {themes.map((theme) => (
            <button key={theme} type="button" className={styles.chip} aria-pressed={theme === filter} style={{ "--c": theme === "Tous" ? "var(--muted)" : colorFor(theme) } as CSSProperties} onClick={() => { rebuild(theme); themesDialog.current?.close(); }}>
              {theme}<em>{theme === "Tous" ? passages.length : passages.filter((item) => item.theme === theme).length}</em>
            </button>
          ))}
        </div>
      </dialog>

      <dialog ref={favsDialog} className={styles.dialog} aria-label="Mes favoris" onClick={closeOnBackdrop}>
        <div className={styles.dh}><h2 className={styles.dtitle}>Mes favoris</h2><button type="button" className={styles.round} onClick={() => favsDialog.current?.close()} aria-label="Fermer"><Icon name="close" /></button></div>
        {favoritePassages.length ? favoritePassages.map((item) => (
          <div className={styles.fr} key={item.id}>
            <button type="button" className={styles.fo} style={{ "--c": colorFor(item.theme) } as CSSProperties} onClick={() => { favsDialog.current?.close(); rebuild(filter, item.id); }}><b>{item.reference}</b><span>{item.text}</span></button>
            <button type="button" className={`${styles.round} ${styles.fx}`} onClick={() => removeFavorite(item.id)} aria-label={`Retirer ${item.reference} des favoris`}><Icon name="close" /></button>
          </div>
        )) : <p className={styles.empty}>Aucun favori pour l’instant. Touche le cœur sous une carte pour la retrouver ici.</p>}
        <p className={styles.note2}>Les favoris sont gardés sur cet appareil. Avec un compte, ils seront synchronisés entre appareils.</p>
      </dialog>

      <dialog ref={settingsDialog} className={styles.dialog} aria-label="Menu et réglages" onClick={closeOnBackdrop}>
        <div className={styles.dh}><h2 className={styles.dtitle}>Réglages</h2><button type="button" className={styles.round} onClick={() => settingsDialog.current?.close()} aria-label="Fermer"><Icon name="close" /></button></div>
        <label className={styles.sw}>
          <span><b>Reprendre où je me suis arrêté</b><small>À ton retour, tu retrouves la dernière carte et l’ordre en cours. Désactivé, un nouvel ordre est tiré à chaque visite.</small></span>
          <input type="checkbox" role="switch" checked={resume} onChange={(event) => toggleResume(event.target.checked)} />
        </label>
        <p className={styles.note2}>Dans les deux cas, les cartes que tu n’as pas encore vues passent avant celles déjà vues.</p>
        <div className={styles.acts}>
          <button type="button" className={styles.pill} onClick={() => { settingsDialog.current?.close(); rebuild(filter); say("Cartes mélangées"); }}>Mélanger maintenant</button>
          <button type="button" className={styles.pill} onClick={() => { seenRef.current = new Set(currentId ? [currentId] : []); writeJson(KEYS.seen, [...seenRef.current]); say("Cartes vues oubliées"); }}>Oublier les cartes vues</button>
        </div>
        <nav className={styles.links} aria-label="Explorer VerseNova">
          <Link className={styles.link} href="/rechercher"><Icon name="search" />Rechercher un verset</Link>
          <Link className={styles.link} href="/creer"><Icon name="edit" />Atelier de création</Link>
          <Link className={styles.link} href="/connexion"><Icon name="user" />Connexion</Link>
        </nav>
      </dialog>

      <div className={styles.toast} data-on={toast ? "1" : "0"} role="status" aria-live="polite">{toast}</div>
      <p className={styles.srOnly} aria-live="polite">{current ? `${current.reference}, ${translationLabel}` : ""}</p>
    </main>
  );
}
