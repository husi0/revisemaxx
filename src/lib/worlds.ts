// The four programmes and everything drawn for them. Plain strings, so the Next.js site
// and the single-file site share one copy. Colours for each live in src/app/motion.css.
export const PROGRAMMES = ["pre-dp", "myp", "dp", "sat"] as const;
export type Programme = (typeof PROGRAMMES)[number];
export const isProgramme = (p: unknown): p is Programme => PROGRAMMES.includes(p as Programme);

export const WORLD: Record<Programme, { title: string; line: string; motif: string }> = {
  "pre-dp": {
    title: "the year before",
    line: "Maths, science, English, study skills and first looks at TOK and CAS. The IB publishes no single Pre-DP syllabus, so this is a bridge your school can adapt.",
    // a bridge, with someone crossing it
    motif:
      '<path class="m-draw" pathLength="1" d="M14 58C34 18 86 18 106 58"/><path d="M6 58H114"/>' +
      [[22.9, 44.9], [34, 35.5], [46.6, 29.9], [60, 28], [73.4, 29.9], [86, 35.5], [97.1, 44.9]]
        .map(([x, y], i) => `<path class="m-hang" style="--i:${i}" d="M${x} ${y}V58"/>`)
        .join("") +
      '<circle class="m-walk m-solid" r="4.5"/>',
  },
  myp: {
    title: "years 1 to 5",
    line: "Eight subject groups, with each year's typical units and the four assessment criteria.",
    // five years, five steps
    motif:
      [0, 1, 2, 3, 4].map((i) => `<rect class="m-step" style="--i:${i}" x="${10 + i * 21}" y="${54 - i * 9}" width="15" height="${14 + i * 9}" rx="1.5"/>`).join("") +
      '<circle class="m-hop m-solid" r="4.5"/>',
  },
  dp: {
    title: "six groups and a core",
    line: "Subjects from the six groups, the core and the HL topics.",
    // six subject groups around TOK, the extended essay and CAS
    motif:
      '<g class="m-spin"><circle class="m-ring" cx="60" cy="40" r="30" pathLength="60" stroke-dasharray="7.4 2.6"/></g>' +
      '<g class="m-spin m-back"><circle class="m-solid" cx="60" cy="29.5" r="4.6"/><circle class="m-solid" cx="69.1" cy="45.2" r="4.6"/><circle class="m-solid" cx="50.9" cy="45.2" r="4.6"/></g>',
  },
  sat: {
    title: "two modules, one adapts",
    line: "The Digital SAT by domain: Reading and Writing, and Math.",
    // module 1 decides which module 2 you get
    motif:
      '<rect x="8" y="28" width="28" height="24" rx="3"/><path d="M36 40C58 40 56 18 82 18M36 40C58 40 56 62 82 62"/>' +
      '<rect class="m-mod" x="82" y="7" width="28" height="22" rx="3"/><rect class="m-mod m-late" x="82" y="51" width="28" height="22" rx="3"/>' +
      '<circle class="m-up m-solid" r="4.5"/>',
  },
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export const motif = (p: Programme) => `<svg class="motif" viewBox="0 0 120 80" aria-hidden="true">${WORLD[p].motif}</svg>`;

/** The programme button in the nav, with its panel of four. `href` gives the subjects page for a programme. */
export function switcherHtml(current: Programme, href: (p: Programme) => string) {
  return (
    `<div class="sw" data-sw><button type="button" class="sw-btn" aria-expanded="false" aria-controls="sw-panel"><span class="sr">programme: </span>` +
    `<span class="sw-now">${PROGRAMMES.map((p) => `<span data-now="${p}"${p === current ? "" : " hidden"}>${motif(p)}<b>${p}</b></span>`).join("")}</span></button>` +
    `<div class="sw-panel" id="sw-panel" inert>` +
    PROGRAMMES.map(
      (p, i) =>
        `<a href="${href(p)}" data-prog="${p}" data-pick="${p}" style="--i:${i}"${p === current ? ' aria-current="true"' : ""}>${motif(p)}<b>${p}</b><span class="small">${WORLD[p].title}</span></a>`,
    ).join("") +
    `</div></div>`
  );
}

export type WorldSubject = { name: string; href: string };
/** The big four-panel selector on the home page. One panel is open at a time. */
export function worldsHtml(current: Programme, worlds: Record<Programme, { subjects: WorldSubject[]; topics: number }>, href: (p: Programme) => string) {
  return (
    `<div class="worlds" data-worlds>` +
    PROGRAMMES.map((p) => {
      const w = worlds[p], on = p === current;
      return (
        `<div class="world${on ? " on" : ""}" data-prog="${p}"><h3><button type="button" data-world="${p}" aria-expanded="${on}" aria-controls="world-${p}"><span>${p}</span></button></h3>${motif(p)}` +
        `<div class="world-body" id="world-${p}"${on ? "" : " inert"}><p class="world-line study">${esc(WORLD[p].line)}</p>` +
        `<ul class="world-subs">${w.subjects.map((s, i) => `<li style="--i:${i}"><a href="${s.href}">${esc(s.name.toLowerCase().replace(new RegExp(`^${p} `), ""))}</a></li>`).join("")}</ul>` +
        `<a class="btn world-go" href="${href(p)}">open ${p}<span class="small">${plural(w.subjects.length, "subject")}, ${plural(w.topics, "topic")}</span></a></div></div>`
      );
    }).join("") +
    `</div>`
  );
}

export type MapEnd = { name: string; note?: string; href: string; prog: Programme };
export type MapData = { from: MapEnd[]; to: MapEnd[]; links: [number, number][] };

/** Joins every earlier topic to the DP subjects that rely on it. MYP years and school units are folded into their subject. */
export function buildMap(
  links: { from: { subject: string; subjectName: string; programme: string; group: string; topic: string; topicName: string }; to: { subject: string; subjectName: string } }[],
  href: (path: string) => string,
): MapData {
  const from: MapEnd[] = [], to: MapEnd[] = [], fi = new Map<string, number>(), ti = new Map<string, number>(), seen = new Set<string>(), out: [number, number][] = [];
  for (const l of links) {
    if (!isProgramme(l.from.programme) || l.from.programme === "dp") continue;
    const school = l.from.group === "School units", fold = school || l.from.programme === "myp";
    const fk = fold ? l.from.subject : `${l.from.subject}/${l.from.topic}`;
    if (!fi.has(fk)) fi.set(fk, from.push({ name: school ? `Pre-DP ${l.from.subjectName.replace(/ \(.*/, "")}` : fold ? l.from.subjectName : l.from.topicName, note: fold ? l.from.programme : l.from.subjectName, href: href(fk), prog: l.from.programme }) - 1);
    if (!ti.has(l.to.subject)) ti.set(l.to.subject, to.push({ name: l.to.subjectName, href: href(l.to.subject), prog: "dp" }) - 1);
    const pair: [number, number] = [fi.get(fk)!, ti.get(l.to.subject)!];
    if (!seen.has(pair.join())) { seen.add(pair.join()); out.push(pair); }
  }
  // order the left side by where its threads go, so as few as possible cross
  const pull = from.map((_, i) => { const own = out.filter((l) => l[0] === i); return own.reduce((a, l) => a + l[1], 0) / own.length; });
  const order = from.map((_, i) => i).sort((a, b) => pull[a] - pull[b]);
  return { from: order.map((i) => from[i]), to, links: out.map(([a, b]) => [order.indexOf(a), b]) };
}

/** The thread map: earlier topics on the left, DP subjects on the right. fx.ts draws the threads. */
export function mapHtml(m: MapData, start: string) {
  const side = (ends: MapEnd[], key: "from" | "to") =>
    `<ul class="map-${key}" aria-label="${key === "from" ? "earlier topics" : "dp subjects"}">` +
    ends
      .map((e, i) => `<li data-prog="${e.prog}"><button type="button" data-${key}="${i}" data-href="${e.href}" aria-pressed="false">${esc(e.name)}</button></li>`)
      .join("") +
    `</ul>`;
  return (
    `<div class="map" data-map data-start="${Math.max(0, m.to.findIndex((t) => t.name === start))}" data-links="${m.links.map((l) => l.join("-")).join(" ")}">` +
    side(m.from, "from") + `<svg class="map-threads" aria-hidden="true"></svg>` + side(m.to, "to") +
    `</div><p class="map-out study" aria-live="polite"></p>`
  );
}

/** Headline that rises word by word. Pass `*word` for the serif italic. */
export const kinetic = (words: string[]) =>
  words.map((w, i) => { const it = w.startsWith("*"); return `<span class="kw" style="--i:${i}"><${it ? "em" : "span"}>${esc(it ? w.slice(1) : w)}</${it ? "em" : "span"}></span>`; }).join(" ");

/** The six study tools, each with a small drawing that plays when it comes into view and on hover. */
const T = (d: string) => `<svg class="tool-art" viewBox="0 0 64 48" aria-hidden="true">${d}</svg>`;
export const TOOLS: { name: string; text: string; art: string }[] = [
  { name: "notes", text: "Short notes, three key definitions and the formulas you need.", art: T([10, 20, 30, 40].map((y, i) => `<path class="t-line" style="--i:${i}" pathLength="1" d="M8 ${y}H${[56, 48, 56, 34][i]}"/>`).join("")) },
  { name: "lesson", text: "The same notes one idea at a time, for a first read.", art: T([0, 1, 2, 3].map((i) => `<circle class="t-dot" style="--i:${i}" cx="${11 + i * 14}" cy="24" r="5"/>`).join("")) },
  { name: "blurt", text: "Write what you remember, then see which key terms you missed.", art: T('<path class="t-line" pathLength="1" d="M8 32C14 10 20 10 20 24S28 40 32 24 42 12 44 26 50 34 56 22"/>') },
  { name: "quiz", text: "Multiple choice, a matching question and a written answer with a mark scheme.", art: T('<rect x="16" y="8" width="32" height="32" rx="4"/><path class="t-line t-tick" pathLength="1" d="M23 25L30 32L42 17"/>') },
  { name: "timed paper", text: "The whole set at one minute per mark, marked when you hand it in.", art: T('<circle cx="32" cy="25" r="17"/><path class="t-hand" d="M32 25V13"/><path d="M32 25H39"/>') },
  { name: "flashcards", text: "Spaced repetition, so cards you know well come back less often.", art: T('<rect class="t-under" x="16" y="10" width="34" height="26" rx="3"/><rect class="t-card" x="14" y="12" width="34" height="26" rx="3"/>') },
];
export const toolsHtml = () => `<dl class="tools">${TOOLS.map((t) => `<div>${t.art}<dt>${t.name}</dt><dd class="mut">${t.text}</dd></div>`).join("")}</dl>`;

/** A sliding choice of one programme, as radio buttons so arrow keys and forms work. */
export const segHtml = (name: string, current: string, withAll: boolean) =>
  `<fieldset class="seg${withAll ? " big with-all" : ""}"><legend class="sr">programme</legend>` +
  PROGRAMMES.map((p) => `<label><input type="radio" name="${name}" value="${p}"${p === current ? " checked" : ""}>${motif(p)}<span>${p}</span></label>`).join("") +
  (withAll ? `<label><input type="radio" name="${name}" value="all"${current === "all" ? " checked" : ""}><span>all</span></label>` : "") +
  `</fieldset>`;

/** The big name across the foot of every page. */
export const wordmarkHtml = () => `<div class="wordmark" aria-hidden="true">${[..."revisemaxx."].map((c, i) => `<i style="--i:${i}">${c}</i>`).join("")}</div>`;

/** Ring drawn around a score. */
export const ringHtml = (pct: number) =>
  `<svg class="ring" viewBox="0 0 120 120" aria-hidden="true" style="--pct:${pct}"><circle cx="60" cy="60" r="54"/><circle class="ring-on" cx="60" cy="60" r="54" pathLength="100"/></svg>`;
