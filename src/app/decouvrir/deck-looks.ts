// Neuf familles de styles de carte : unie, points, dégradé flou, montagnes, mer, nuit, papier, rayures, rayons.
export type Look = { base: string; bf: string; bb: string; cf?: string; tg?: string; ts?: string };

export const THEME_COLORS: Record<string, string> = {
  Foi: "#5b4bd6", Paix: "#1d7f86", Amour: "#b02a5a", Courage: "#c4561a", Espérance: "#946508", Sagesse: "#2f5d8a",
  Gratitude: "#3f7d3a", Guérison: "#1f8a6a", Prière: "#6b3fa0", Pardon: "#9c3d54", Joie: "#b86e00", Force: "#3b4d68",
  Jésus: "#1c3f94", "Saint-Esprit": "#bf3b2b", Baptême: "#1a73a8", Onction: "#7d6317", Travail: "#4a5d23",
};
const FALLBACK = ["#5b4bd6", "#1d7f86", "#b02a5a", "#c4561a", "#3b4d68", "#2f5d8a", "#3f7d3a", "#6b3fa0"];

function hash(value: string) {
  let h = 0;
  for (const character of value) h = (h * 31 + character.charCodeAt(0)) >>> 0;
  return h;
}

export function colorFor(theme: string) {
  return THEME_COLORS[theme] ?? FALLBACK[hash(theme) % FALLBACK.length];
}

function rgb(hex: string) {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function mix(a: string, b: string, t: number) {
  const x = rgb(a), y = rgb(b);
  return "#" + x.map((v, i) => ("0" + Math.round(v + (y[i] - v) * t).toString(16)).slice(-2)).join("");
}
const uri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const svg = (inner: string) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 500 700' preserveAspectRatio='xMidYMid slice'>${inner}</svg>`;
const sky = (a: string, b: string) => `<defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs><rect width='500' height='700' fill='url(#s)'/>`;

export function lookFor(id: string, theme: string): Look {
  const base = colorFor(theme);
  const k = hash(id) % 9;
  const dark = mix(base, "#000000", 0.42), light = mix(base, "#ffffff", 0.3);
  const look: Look = { base, bf: base, bb: mix(base, "#000000", 0.3) };
  if (k === 1) look.bf = `radial-gradient(rgba(255,255,255,.17) 2px,transparent 2.6px) 0 0/22px 22px,${base}`;
  else if (k === 2) look.bf = `radial-gradient(circle at 12% 8%,${light},transparent 55%),radial-gradient(circle at 95% 38%,${mix(base, "#ff5fa2", 0.5)},transparent 52%),radial-gradient(circle at 25% 100%,${mix(base, "#2de2e6", 0.45)},transparent 58%),${dark}`;
  else if (k === 3) look.bf = uri(svg(sky(dark, mix(base, "#ffffff", 0.12)) + `<circle cx='375' cy='400' r='44' fill='${light}' opacity='.75'/><path d='M0 560 L110 450 L200 540 L290 430 L400 550 L500 480 V700 H0Z' fill='${mix(base, "#000000", 0.2)}'/><path d='M0 620 L90 540 L190 610 L300 520 L420 620 L500 570 V700 H0Z' fill='${mix(base, "#000000", 0.4)}'/><path d='M0 680 L140 620 L260 670 L380 630 L500 670 V700 H0Z' fill='${mix(base, "#000000", 0.6)}'/>`));
  else if (k === 4) {
    let waves = "";
    [520, 572, 624, 676].forEach((y, i) => { waves += `<path d='M0 ${y} Q62 ${y - 26} 125 ${y} T250 ${y} T375 ${y} T500 ${y} V700 H0Z' fill='${mix(base, "#000000", 0.12 + i * 0.16)}'/>`; });
    look.bf = uri(svg(sky(dark, mix(base, "#ffffff", 0.1)) + `<circle cx='140' cy='430' r='38' fill='${light}' opacity='.7'/>${waves}`));
  } else if (k === 5) {
    let stars = "";
    for (let i = 1; i < 34; i += 1) stars += `<circle cx='${(i * 97) % 500}' cy='${(i * 173) % 430}' r='${i % 3 ? 1 : 1.8}' fill='#fff' opacity='${0.4 + (i % 5) * 0.12}'/>`;
    look.bf = uri(svg(sky(mix(base, "#000000", 0.7), dark) + stars + `<circle cx='370' cy='130' r='34' fill='#fff7da'/><circle cx='386' cy='122' r='32' fill='${mix(base, "#000000", 0.62)}'/><path d='M0 640 Q120 560 250 620 T500 600 V700 H0Z' fill='${mix(base, "#000000", 0.75)}'/>`));
  } else if (k === 6) {
    look.bf = mix(base, "#ffffff", 0.9);
    look.bb = look.bf;
    look.cf = "#1c1b26";
    look.tg = "rgba(20,20,40,.09)";
    look.ts = "none";
  } else if (k === 7) look.bf = `repeating-linear-gradient(135deg,rgba(255,255,255,.08) 0 14px,transparent 14px 28px),${base}`;
  else if (k === 8) look.bf = `repeating-conic-gradient(from 0deg at 50% 100%,rgba(255,255,255,.1) 0 7deg,transparent 7deg 14deg),radial-gradient(circle at 50% 100%,${light},transparent 62%),${base}`;
  return look;
}
