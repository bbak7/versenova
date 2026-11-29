#!/usr/bin/env node
// Import d'un corpus biblique USFM vers Supabase (zone de préparation), avec rapport de contrôle.
//
//   node scripts/import-usfm.mjs check <dossier-usfm> [--allow-partial]
//   node scripts/import-usfm.mjs load  <dossier-usfm> --translation fraLSG \
//        --source-name "eBible.org fraLSG (USFM)" --source-url https://ebible.org/Scriptures/details.php?id=fraLSG
//
// `check` n'a besoin d'aucun accès réseau. `load` lit SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) et
// SUPABASE_SERVICE_ROLE_KEY dans l'environnement du terminal : ne jamais les écrire dans un fichier du dépôt.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";
import { BOOKS, BY_CODE } from "./books.mjs";

export const PARSER_VERSION = "usfm-1.1";
const HEADINGS = new Set(["id","ide","h","h1","h2","h3","toc1","toc2","toc3","toca1","toca2","mt","mt1","mt2","mt3","mt4","imt","ms","ms1","ms2","ms3","mr","s","s1","s2","s3","s4","sr","r","d","sp","rem","sts","cl","cd","cp","ca","va","vp","periph"]);

export function cleanInline(s) {
  return s
    .replace(/\\f\s.*?\\f\*/gs, "")
    .replace(/\\fe\s.*?\\fe\*/gs, "")
    .replace(/\\x\s.*?\\x\*/gs, "")
    .replace(/\\\+?w\s+([^|\\]*?)(?:\|[^\\]*)?\\\+?w\*/g, "$1")
    .replace(/\\\+?[a-z][a-z0-9]*\*/g, "")
    .replace(/\\\+?[a-z][a-z0-9]*(?=\s|$)[ \t]?/g, "")
    .replace(/~/g, "\u00A0")
    .replace(/\/\//g, " ")
    .replace(/[ \t\r\n]+/g, " ")
    .trim();
}

export function parseUsfm(content) {
  const out = { code: null, verses: [], warnings: [], titles: 0 };
  let chapter = 0, cur = null, inHeading = false;
  // Dans la LS 1910, le titre d'un psaume est écrit dans le verset 1 (ou 2), avant un saut de ligne \b.
  // On le range dans `heading` pour que le verset ne contienne que son texte.
  const flush = () => {
    if (!cur) return;
    let text = cleanInline(cur.raw), heading = null;
    if (out.code === "PSA" && cur.breakAt && cur.verse <= 2) {
      const h = cleanInline(cur.raw.slice(0, cur.breakAt)), b = cleanInline(cur.raw.slice(cur.breakAt));
      if (h && b && h.length <= 300) { heading = h; text = b; out.titles++; }
    }
    out.verses.push({ chapter: cur.chapter, verse: cur.verse, text, heading });
    cur = null;
  };
  for (const line of content.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = line.match(/^\\([a-z][a-z0-9]*)(?:\s+(.*))?$/i);
    if (!m) { if (!inHeading && cur && line.trim()) cur.raw += " " + line; continue; }
    const marker = m[1].toLowerCase(), rest = m[2] ?? "";
    if (marker === "id") { flush(); out.code = rest.trim().split(/\s+/)[0].toUpperCase(); inHeading = true; continue; }
    if (marker === "c") { flush(); chapter = parseInt(rest, 10) || 0; inHeading = true; continue; }
    if (marker === "v") {
      flush(); inHeading = false;
      const vm = rest.match(/^(\d+)([a-z]?)(?:[-–](\d+))?\s*(.*)$/s);
      if (!vm) { out.warnings.push(`Marqueur de verset illisible au chapitre ${chapter}: « ${rest.slice(0, 30)} »`); continue; }
      if (vm[3]) out.warnings.push(`Verset groupé ${chapter}:${vm[1]}-${vm[3]} enregistré sous ${chapter}:${vm[1]}`);
      cur = { chapter, verse: parseInt(vm[1], 10), raw: vm[4] };
      continue;
    }
    if (HEADINGS.has(marker)) { flush(); inHeading = true; continue; }
    if (marker === "b") { if (cur && cur.breakAt === undefined && cur.raw.trim()) cur.breakAt = cur.raw.length; continue; }
    inHeading = false;
    if (cur && rest.trim()) cur.raw += " " + rest;
    else if (cur && /^[a-z]/i.test(marker) && !/^(p|m|q\d?|li\d?|pi\d?|mi|nb|b|ph\d?|qr|qc|qm\d?)$/.test(marker)) cur.raw += " " + line;
  }
  flush();
  return out;
}

export function buildCorpus(dir) {
  const files = fs.readdirSync(dir).filter(f => /\.(usfm|sfm)$/i.test(f)).sort();
  const hash = crypto.createHash("sha256");
  const byBook = {}, skipped = [], fileWarnings = []; let titles = 0;
  for (const f of files) {
    const buf = fs.readFileSync(path.join(dir, f));
    hash.update(f).update(buf);
    const p = parseUsfm(buf.toString("utf8"));
    if (!p.code || !BY_CODE[p.code]) { skipped.push(`${f} (${p.code ?? "sans \\id"})`); continue; }
    if (byBook[p.code]) fileWarnings.push(`Livre ${p.code} présent dans plusieurs fichiers : ${f}`);
    byBook[p.code] = p.verses; titles += p.titles;
    p.warnings.forEach(w => fileWarnings.push(`${p.code}: ${w}`));
  }
  return { byBook, skipped, fileWarnings, titles, sha256: hash.digest("hex"), fileCount: files.length };
}

export function validate(corpus, { allowPartial = false } = {}) {
  const errors = [], warnings = [...corpus.fileWarnings], rows = [];
  const missing = [];
  for (const [id, code, , name, expected] of BOOKS) {
    const verses = corpus.byBook[code];
    if (!verses) { missing.push(code); continue; }
    const seen = new Set(), chapters = new Map();
    for (const v of verses) {
      const key = `${v.chapter}:${v.verse}`;
      if (!v.chapter || !v.verse) { errors.push(`${name}: verset sans chapitre ou numéro valide (${key})`); continue; }
      if (seen.has(key)) { errors.push(`${name} ${key}: doublon`); continue; }
      seen.add(key);
      if (!v.text) { errors.push(`${name} ${key}: texte vide`); continue; }
      if (/[\\\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]|\|/.test(v.text + (v.heading ?? ""))) errors.push(`${name} ${key}: caractère ou marqueur suspect`);
      if (!chapters.has(v.chapter)) chapters.set(v.chapter, []);
      chapters.get(v.chapter).push(v.verse);
      rows.push({ book_id: id, chapter: v.chapter, verse: v.verse, text: v.text, heading: v.heading });
    }
    const nums = [...chapters.keys()].sort((a, b) => a - b);
    const maxCh = nums[nums.length - 1] ?? 0;
    for (let c = 1; c <= maxCh; c++) if (!chapters.has(c)) errors.push(`${name}: chapitre ${c} absent`);
    if (maxCh !== expected) warnings.push(`${name}: ${maxCh} chapitres trouvés, ${expected} attendus dans le canon protestant`);
    for (const [c, vs] of chapters) {
      const max = Math.max(...vs);
      const gaps = []; for (let n = 1; n <= max; n++) if (!vs.includes(n)) gaps.push(n);
      if (gaps.length) warnings.push(`${name} ${c}: versets absents ${gaps.join(", ")}`);
    }
  }
  if (missing.length) (allowPartial ? warnings : errors).push(`Livres absents (${missing.length}) : ${missing.join(", ")}`);
  return { errors, warnings, rows, missing };
}

const SAMPLES = [["JHN",3,16],["PSA",23,1],["GEN",1,1],["PRO",3,5],["ISA",41,10],["REV",22,21]];
function sampleLines(rows) {
  return SAMPLES.map(([code, c, v]) => {
    const id = BY_CODE[code].id, r = rows.find(x => x.book_id === id && x.chapter === c && x.verse === v);
    return `${BY_CODE[code].name} ${c}:${v} → ${r ? r.text : "(absent)"}${r && r.heading ? "   [titre : " + r.heading + "]" : ""}`;
  });
}

async function main() {
  const [cmd, dir, ...rest] = process.argv.slice(2);
  const flag = n => rest.includes(`--${n}`), opt = n => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : undefined; };
  if (!["check", "load"].includes(cmd) || !dir) { console.error("Usage : node scripts/import-usfm.mjs <check|load> <dossier-usfm> [options]"); process.exit(2); }
  const corpus = buildCorpus(dir);
  const res = validate(corpus, { allowPartial: flag("allow-partial") });
  const report = { parser: PARSER_VERSION, sha256: corpus.sha256, files: corpus.fileCount, skipped_files: corpus.skipped, verse_count: res.rows.length, psalm_titles_separated: corpus.titles, books: Object.keys(corpus.byBook).length, errors: res.errors, warnings: res.warnings };
  fs.writeFileSync("import-report.json", JSON.stringify(report, null, 2));
  console.log(`Fichiers lus : ${corpus.fileCount} | livres reconnus : ${report.books}/66 | versets : ${res.rows.length}`);
  console.log(`Titres de psaumes séparés du verset : ${corpus.titles}`);
  console.log(`Fichiers ignorés (hors canon) : ${corpus.skipped.length ? corpus.skipped.join(", ") : "aucun"}`);
  console.log(`Empreinte SHA-256 : ${corpus.sha256}`);
  console.log(`Erreurs : ${res.errors.length} | Avertissements : ${res.warnings.length}  (détail : import-report.json)`);
  res.errors.slice(0, 15).forEach(e => console.log("  ERREUR  " + e));
  res.warnings.slice(0, 15).forEach(w => console.log("  attention  " + w));
  console.log("\nÉchantillons à comparer avec la source :");
  sampleLines(res.rows).forEach(l => console.log("  " + l));
  if (res.errors.length) { console.error("\nImport bloqué : corriger les erreurs ci-dessus."); process.exit(1); }
  if (cmd === "check") return;

  const code = opt("translation"), sourceName = opt("source-name"), sourceUrl = opt("source-url");
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!code || !sourceName) { console.error("Options requises : --translation et --source-name"); process.exit(2); }
  if (!url || !key) { console.error("Définir SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans le terminal (jamais dans un fichier du dépôt)."); process.exit(2); }
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { data: batch, error: be } = await sb.from("import_batches").insert({ translation_code: code, source_name: sourceName, source_url: sourceUrl ?? null, source_sha256: corpus.sha256, parser_version: PARSER_VERSION, verse_count: res.rows.length, report }).select("id").single();
  if (be) { console.error("Création du lot impossible :", be.message); process.exit(1); }
  const reject = async msg => { await sb.from("import_batches").update({ status: "rejected" }).eq("id", batch.id); console.error(msg); process.exit(1); };
  for (let i = 0; i < res.rows.length; i += 1000) {
    const chunk = res.rows.slice(i, i + 1000).map(r => ({ batch_id: batch.id, ...r }));
    const { error } = await sb.from("bible_verses_staging").insert(chunk);
    if (error) await reject(`Chargement interrompu à la ligne ${i} : ${error.message}`);
    process.stdout.write(`\rChargé : ${Math.min(i + 1000, res.rows.length)}/${res.rows.length}`);
  }
  const tb = BOOKS.filter(b => corpus.byBook[b[1]]).map(b => ({ translation_code: code, book_id: b[0], name: b[3], sort_order: b[0], chapter_count: Math.max(...corpus.byBook[b[1]].map(v => v.chapter)) }));
  const { error: te } = await sb.from("translation_books").upsert(tb, { onConflict: "translation_code,book_id" });
  if (te) await reject(`\nLivres de la traduction : ${te.message}`);
  await sb.from("import_batches").update({ status: "validated" }).eq("id", batch.id);
  console.log(`\n\nLot ${batch.id} chargé et validé. Rien n'est encore public.\nAprès avoir comparé les échantillons, publier avec, dans l'éditeur SQL de Supabase :\n\n  select public.publish_import_batch('${batch.id}');\n`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
