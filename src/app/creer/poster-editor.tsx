"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "./poster-editor.module.css";

type Format = "square" | "portrait";
type Background = "violet" | "sunset" | "night" | "paper";
type Alignment = "left" | "center" | "right";

const backgrounds: Record<Background, { name: string; preview: string; export: string; defaultInk: string }> = {
  violet: { name: "Violet", preview: "linear-gradient(145deg, #9947ff 0%, #6330d4 100%)", export: "#7b3fe4", defaultInk: "#ffffff" },
  sunset: { name: "Aurore", preview: "linear-gradient(145deg, #ffbd82 0%, #ef6c88 50%, #8057d8 100%)", export: "#ef7e83", defaultInk: "#ffffff" },
  night: { name: "Nuit", preview: "linear-gradient(145deg, #282032 0%, #17131e 100%)", export: "#211a2c", defaultInk: "#ffffff" },
  paper: { name: "Ivoire", preview: "linear-gradient(145deg, #fff9e9 0%, #eee7d8 100%)", export: "#f5efdf", defaultInk: "#271c35" },
};

const palette = ["#ffffff", "#211a2c", "#ffe5a3", "#d9cdf8", "#f3b8c2"];

export default function PosterEditor() {
  const searchParams = useSearchParams();
  const [format, setFormat] = useState<Format>("square");
  const [background, setBackground] = useState<Background>("violet");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [text, setText] = useState(() => searchParams.get("text") ?? "L’Éternel est mon berger : je ne manquerai de rien.");
  const [reference, setReference] = useState(() => searchParams.get("reference") ?? "Psaume 23:1");
  const [translation] = useState(() => searchParams.get("translation") ?? "Louis Segond 1910");
  const [font, setFont] = useState<"serif" | "sans">("serif");
  const [fontSize, setFontSize] = useState(29);
  const [textColor, setTextColor] = useState("#ffffff");
  const [alignment, setAlignment] = useState<Alignment>("center");
  const [lineHeight, setLineHeight] = useState(1.42);
  const [cornerRadius, setCornerRadius] = useState(24);
  const [referenceAtTop, setReferenceAtTop] = useState(false);
  const [showBrand, setShowBrand] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!photoUrl?.startsWith("blob:")) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  function selectPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Choisissez un fichier image.");
      return;
    }
    setPhotoUrl(URL.createObjectURL(file));
    setNotice("Votre image est prête à être utilisée.");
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

  async function exportPoster() {
    await document.fonts.ready;
    await Promise.all([document.fonts.load('600 48px "Newsreader"'), document.fonts.load('600 16px "Plus Jakarta Sans"')]);
        const canvas = document.createElement("canvas");
    const width = 1080;
    const height = format === "square" ? 1080 : 1350;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setNotice("L’export d’image n’est pas disponible dans ce navigateur.");
      return;
    }

    const radius = Math.max(0, Math.min(cornerRadius * 3, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(width - radius, 0);
    ctx.arcTo(width, 0, width, radius, radius);
    ctx.lineTo(width, height - radius);
    ctx.arcTo(width, height, width - radius, height, radius);
    ctx.lineTo(radius, height);
    ctx.arcTo(0, height, 0, height - radius, radius);
    ctx.lineTo(0, radius);
    ctx.arcTo(0, 0, radius, 0, radius);
    ctx.closePath();
    ctx.clip();

    if (photoUrl) {
      const image = new window.Image();
      image.src = photoUrl;
      try {
        await image.decode();
      } catch {
        setNotice("Cette image n’a pas pu être chargée.");
        return;
      }
      const scale = Math.max(width / image.width, height / image.height);
      const drawWidth = image.width * scale;
      const drawHeight = image.height * scale;
      ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
      ctx.fillStyle = "rgba(22, 17, 30, 0.26)";
      ctx.fillRect(0, 0, width, height);
    } else {
      if (background === "violet" || background === "sunset") {
        const gradient = ctx.createLinearGradient(0, 0, width, height);
        if (background === "violet") {
          gradient.addColorStop(0, "#9947ff");
          gradient.addColorStop(1, "#6330d4");
        } else {
          gradient.addColorStop(0, "#ffbd82");
          gradient.addColorStop(0.5, "#ef6c88");
          gradient.addColorStop(1, "#8057d8");
        }
        ctx.fillStyle = gradient;
      } else {
        ctx.fillStyle = backgrounds[background].export;
      }
      ctx.fillRect(0, 0, width, height);
      if (background === "violet" || background === "sunset") {
        const glow = ctx.createRadialGradient(width * 0.82, height * 0.12, 0, width * 0.82, height * 0.12, width * 0.78);
        glow.addColorStop(0, background === "violet" ? "rgba(226, 190, 255, 0.42)" : "rgba(255, 228, 176, 0.36)");
        glow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      }
    }

    const inset = width * 0.12;
    const maxWidth = width - inset * 2;
    const bodyFont = Math.round(fontSize * 2.6);
    ctx.fillStyle = textColor;
    ctx.textAlign = alignment;
    ctx.textBaseline = "middle";
    ctx.font = `${font === "serif" ? "600 " : "650 "}${bodyFont}px ${font === "serif" ? '"Newsreader", Georgia, serif' : '"Plus Jakarta Sans", Arial, sans-serif'}`;
    const lines = wrapText(ctx, text || "Votre verset ici", maxWidth);
    const lineGap = bodyFont * lineHeight;
    const bodyHeight = lines.length * lineGap;
    const centerX = alignment === "left" ? inset : alignment === "right" ? width - inset : width / 2;
    const bodyCenterY = height * (referenceAtTop ? 0.56 : 0.48);
    const firstLineY = bodyCenterY - bodyHeight / 2 + lineGap / 2;
    lines.forEach((line, index) => ctx.fillText(line, centerX, firstLineY + index * lineGap, maxWidth));

    ctx.font = '700 37px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.globalAlpha = 0.92;
    const refY = referenceAtTop ? height * 0.17 : bodyCenterY + bodyHeight / 2 + height * 0.07;
    ctx.fillText(reference || "Référence", centerX, refY, maxWidth);
    ctx.globalAlpha = 0.72;
    ctx.font = '500 23px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(translation, centerX, refY + 39, maxWidth);
    ctx.globalAlpha = 1;

    if (showBrand) {
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.72;
      ctx.font = '700 24px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText("✦  VERSENOVA", width / 2, height - height * 0.075);
      ctx.globalAlpha = 1;
    }

    canvas.toBlob((blob) => {
      if (!blob) {
        setNotice("L’image n’a pas pu être créée.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `versenova-${format === "square" ? "1x1" : "4x5"}.png`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Votre affiche a été téléchargée en PNG.");
    }, "image/png");
  }

  const previewStyle = {
    aspectRatio: format === "square" ? "1 / 1" : "4 / 5",
    borderRadius: `${cornerRadius}px`,
    background: photoUrl
      ? `linear-gradient(rgba(22, 17, 30, 0.26), rgba(22, 17, 30, 0.26)), url("${photoUrl}") center / cover`
      : backgrounds[background].preview,
    color: textColor,
  };
  const textStyle = {
    fontFamily: font === "serif" ? "Newsreader, Georgia, serif" : "Plus Jakarta Sans, Arial, sans-serif",
    fontSize: `clamp(22px, ${fontSize / 3.4}vw, ${fontSize}px)`,
    lineHeight,
    textAlign: alignment,
  } as const;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="VerseNova, accueil">
          <span className={styles.brandMark} aria-hidden="true">✦</span>
          <span>Verse<span>Nova</span></span>
        </Link>
        <nav className={styles.headerNav} aria-label="Navigation principale">
          <Link href="/decouvrir">Découvrir</Link>
          <span className={styles.navCurrent}>Atelier de création</span>
        </nav>
        <span className={styles.headerEdition}>TEXTE · {translation}</span>
      </header>

      <section className={styles.heading}>
        <div>
          <p className={styles.kicker}><span /> L’atelier VerseNova</p>
          <h1>Une parole.<br /><em>Votre création.</em></h1>
          <p className={styles.lede}>Composez une carte à votre image, puis emportez-la pour la partager.</p>
        </div>
        <div className={styles.stepMark}><span>01</span><i /> <span>CRÉATION</span></div>
      </section>

      <div className={styles.workspace}>
        <aside className={styles.controls} aria-label="Personnaliser votre affiche">
          <div className={styles.controlHeading}>
            <div><span>VOTRE CARTE</span><h2>Personnaliser</h2></div>
            <span className={styles.controlNumber}>01 / 03</span>
          </div>

          <section className={styles.controlSection}>
            <div className={styles.sectionTitle}><h3>Format</h3><span>Réseaux sociaux</span></div>
            <div className={styles.segmented} role="group" aria-label="Format de l’affiche">
              <button type="button" className={format === "square" ? styles.selected : ""} onClick={() => setFormat("square")}><span className={styles.squareGlyph} /> Carré <small>1:1</small></button>
              <button type="button" className={format === "portrait" ? styles.selected : ""} onClick={() => setFormat("portrait")}><span className={styles.portraitGlyph} /> Portrait <small>4:5</small></button>
            </div>
          </section>

          <section className={styles.controlSection}>
            <div className={styles.sectionTitle}><h3>Arrière-plan</h3><span>Une ambiance</span></div>
            <div className={styles.swatches} role="group" aria-label="Choisir un arrière-plan">
              {(Object.keys(backgrounds) as Background[]).map((key) => (
                <button key={key} type="button" className={`${styles.swatch} ${background === key && !photoUrl ? styles.swatchSelected : ""}`} style={{ background: backgrounds[key].preview }} onClick={() => { setBackground(key); setTextColor(backgrounds[key].defaultInk); setPhotoUrl(null); }} aria-label={backgrounds[key].name} aria-pressed={background === key && !photoUrl} />
              ))}
              <label className={`${styles.uploadSwatch} ${photoUrl ? styles.swatchSelected : ""}`} title="Importer une photo">
                <span aria-hidden="true">＋</span><input type="file" accept="image/*" onChange={selectPhoto} aria-label="Importer une photo personnelle" />
              </label>
            </div>
            <p className={styles.helper}>{photoUrl ? "Photo personnelle" : "Choisissez une couleur, un dégradé ou importez une image."}</p>
          </section>

          <section className={styles.controlSection}>
            <div className={styles.sectionTitle}><h3>Votre texte</h3><span>LS 1910</span></div>
            <label className={styles.fieldLabel} htmlFor="verse-text">Verset</label>
            <textarea id="verse-text" className={styles.verseInput} value={text} maxLength={360} onChange={(event) => setText(event.target.value)} rows={4} />
            <label className={styles.fieldLabel} htmlFor="verse-reference">Référence biblique</label>
            <input id="verse-reference" className={styles.textInput} value={reference} maxLength={80} onChange={(event) => setReference(event.target.value)} />
          </section>

          <section className={styles.controlSection}>
            <div className={styles.sectionTitle}><h3>Typographie</h3><span>{fontSize} px</span></div>
            <div className={styles.fontChoices} role="group" aria-label="Typographie">
              <button type="button" className={font === "serif" ? styles.fontSelected : ""} onClick={() => setFont("serif")}><span className={styles.serifSample}>Aa</span> Élégante</button>
              <button type="button" className={font === "sans" ? styles.fontSelected : ""} onClick={() => setFont("sans")}><span className={styles.sansSample}>Aa</span> Moderne</button>
            </div>
            <label className={styles.rangeLabel} htmlFor="font-size"><span>Taille du texte</span><span>{fontSize}px</span></label>
            <input id="font-size" className={styles.range} type="range" min="22" max="38" value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} />
            <label className={styles.rangeLabel} htmlFor="line-height"><span>Espacement</span><span>{lineHeight.toFixed(2)}</span></label>
            <input id="line-height" className={styles.range} type="range" min="1.2" max="1.8" step="0.05" value={lineHeight} onChange={(event) => setLineHeight(Number(event.target.value))} />
          </section>

          <section className={styles.controlSection}>
            <div className={styles.sectionTitle}><h3>Finition</h3><span>Les détails comptent</span></div>
            <div className={styles.rangeBlock}>
              <label className={styles.rangeLabel} htmlFor="corner-radius"><span>Coins</span><span>{cornerRadius}px</span></label>
              <input id="corner-radius" className={styles.range} type="range" min="0" max="48" step="2" value={cornerRadius} onChange={(event) => setCornerRadius(Number(event.target.value))} />
            </div>
            <div className={styles.finishRow}>
              <div>
                <span className={styles.fieldLabel}>Couleur du texte</span>
                <div className={styles.colorRow}>
                  {palette.map((color) => <button key={color} type="button" className={`${styles.colorDot} ${textColor === color ? styles.colorSelected : ""}`} style={{ background: color }} aria-label={`Texte ${color}`} aria-pressed={textColor === color} onClick={() => setTextColor(color)} />)}
                  <label className={styles.customColor} title="Choisir une couleur personnalisée">＋<input type="color" value={textColor} onChange={(event) => setTextColor(event.target.value)} aria-label="Couleur personnalisée du texte" /></label>
                </div>
              </div>
              <div className={styles.alignGroup} role="group" aria-label="Alignement du texte">
                {(["left", "center", "right"] as Alignment[]).map((value) => <button key={value} type="button" className={alignment === value ? styles.alignSelected : ""} onClick={() => setAlignment(value)} aria-label={`Aligner à ${value === "left" ? "gauche" : value === "right" ? "droite" : "centre"}`} aria-pressed={alignment === value}>{value === "left" ? "≡" : value === "right" ? "≡" : "☰"}</button>)}
              </div>
            </div>
            <label className={styles.toggleRow}><span><strong>Référence en haut</strong><small>Déplacer la référence au-dessus du texte</small></span><input type="checkbox" checked={referenceAtTop} onChange={(event) => setReferenceAtTop(event.target.checked)} /></label>
            <label className={styles.toggleRow}><span><strong>Signature VerseNova</strong><small>Une marque discrète au bas de la carte</small></span><input type="checkbox" checked={showBrand} onChange={(event) => setShowBrand(event.target.checked)} /></label>
          </section>
        </aside>

        <section className={styles.previewArea} aria-label="Aperçu de l’affiche">
          <div className={styles.previewTopline}><span><i /> APERÇU EN DIRECT</span><span>{format === "square" ? "1080 × 1080" : "1080 × 1350"}</span></div>
          <div className={styles.canvasWrap}>
            <article className={styles.poster} style={previewStyle}>
              <div className={styles.posterInner}>
                {referenceAtTop && <><span className={styles.posterReference}>{reference || "Référence"}</span><span className={styles.posterTranslation}>{translation}</span></>}
                <p className={styles.posterText} style={textStyle}>{text || "Votre verset ici"}</p>
                {!referenceAtTop && <><span className={styles.posterReference}>{reference || "Référence"}</span><span className={styles.posterTranslation}>{translation}</span></>}
              </div>
              {showBrand && <span className={styles.posterBrand}><b>✦</b> VerseNova</span>}
            </article>
          </div>
          <div className={styles.previewBottomline}><span>Chaque détail se met à jour instantanément.</span><span>PNG · Haute résolution</span></div>
          <div className={styles.exportRow}>
            <Link className={styles.backLink} href="/decouvrir">← Retour au passage</Link>
            <button type="button" className={styles.exportButton} onClick={exportPoster}><span aria-hidden="true">↗</span> Télécharger l’affiche</button>
          </div>
          <p className={styles.exportNote}>Votre image est générée sur cet appareil. Elle contient le texte, la référence et la traduction sélectionnée.</p>
          <p className={styles.notice} role="status" aria-live="polite">{notice}</p>
        </section>
      </div>

      <footer className={styles.footer}><Link href="/">VerseNova</Link><span>Un instant pour lire. Une image à partager.</span><span>LS 1910 · Attribution conservée</span></footer>
    </main>
  );
}
