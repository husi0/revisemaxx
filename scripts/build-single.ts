// Builds revisemax-site.html: the whole site in one file that opens with a double click.
// Fonts, maths and every topic are packed in, so the page makes no network requests.
// Run: npx tsx scripts/build-single.ts [output path]
// Add --publish to also make dist/publish, the folder to upload to a web host. That needs site.json filled in.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import katex from "katex";
import { buildSync } from "esbuild";
import { CURRICULUM, RENAMED, slugify } from "../src/lib/curriculum";
import { SubjectContent, topicProblems } from "../src/lib/content-schema";
import { noteFor } from "../src/lib/today";
import { loadWritten } from "./written-files";
import { hasKeyword } from "../src/lib/keywords";
import { GUIDES } from "../src/lib/guides";
import { prereqsFor } from "../src/lib/prerequisites";
import { EMAIL, LEGAL_UPDATED, legalPages } from "../src/lib/legal";
import { missingDetails, SITE } from "../src/lib/site";
import { switcherHtml, wordmarkHtml } from "../src/lib/worlds";

const root = path.join(__dirname, "..");
const publish = process.argv.includes("--publish");
const out = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? path.join(root, "dist", "revisemax-site.html");
const fail = (msg: string): never => {
  throw new Error(msg);
};

if (publish && missingDetails().length) {
  console.error(`Fill in site.json before publishing. Still missing:\n- ${missingDetails().join("\n- ")}`);
  process.exit(1);
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const MARKED = /(\\\([\s\S]+?\\\)|```[\s\S]+?```|`[^`\n]+`)/g;
const hasMarkup = (s: string) => /\\\(|`/.test(s);

// Escaped HTML with code between backticks and maths between \( and \) rendered by KaTeX. A bad formula stops the build.
function rich(s: string, where: string): string {
  return s
    .split(MARKED)
    .map((part) => {
      if (part.startsWith("\\(") && part.endsWith("\\)") && part.length > 4) {
        try {
          return katex.renderToString(part.slice(2, -2), { throwOnError: true, output: "htmlAndMathml" });
        } catch (e) {
          return fail(`maths error in ${where}: ${(e as Error).message}`);
        }
      }
      if (part.length > 6 && part.startsWith("```")) return `<code class="codeblock">${escapeHtml(part.slice(3, -3).trim())}</code>`;
      if (part.length > 2 && part.startsWith("`")) return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      if (part.includes("`")) fail(`unbalanced backtick in ${where}: ${s}`);
      if (part.includes("\\(") || part.includes("\\)")) fail(`unbalanced \\( \\) in ${where}: ${s}`);
      return escapeHtml(part);
    })
    .join("");
}
function plain(s: string, where: string): string {
  if (hasMarkup(s)) fail(`maths or code is not allowed in ${where}: ${s}`);
  return s;
}

const written = loadWritten();
let topicsWithContent = 0;
let questionTotal = 0;
let cardTotal = 0;

const subjects = CURRICULUM.map((entry) => {
  const file = path.join(root, "content", `${entry.slug}.json`);
  if (!fs.existsSync(file)) fail(`missing content/${entry.slug}.json`);
  const c = SubjectContent.parse(JSON.parse(fs.readFileSync(file, "utf8")));
  const topics = entry.topics.map((name) => {
    const t = c.topics.find((x) => x.name === name) ?? fail(`no content for ${entry.slug} | ${name}`);
    const problems = topicProblems(t);
    if (problems.length) fail(`${entry.slug} | ${name}: ${problems.join("; ")}`);
    const where = `${entry.slug} | ${name}`;
    topicsWithContent++;
    const defs = t.definitions.map(([term, def], i) => [plain(term, `${where} term ${i + 1}`), rich(def, where), plain(def, `${where} definition ${i + 1}`)]);
    const cards = t.flashcards.map(([f, b]) => [rich(f, where), rich(b, where)]);
    const keyTerms = [...new Set([...t.definitions.map((d) => d[0]), ...t.flashcards.map((f) => f[0])])].filter(
      (k) => k.length <= 40 && !k.trim().endsWith("?") && !hasMarkup(k),
    );
    const free = t.free.map((f) => ({
      q: rich(f.q, where),
      marks: f.marks,
      command: f.commandTerm,
      scheme: f.markScheme.map((p) => ({ point: plain(p.point, where), keywords: p.keywords })),
      model: rich(f.modelAnswer, where),
      note: noteFor(t.notes, `${f.q}  ${f.modelAnswer}`),
    }));
    // Every model answer must score full marks against its own mark scheme.
    t.free.forEach((f, i) => {
      const got = f.markScheme.filter((p) => p.keywords.some((k) => hasKeyword(f.modelAnswer, k))).length;
      if (Math.min(got, f.marks) < f.marks) fail(`${where} free ${i + 1}: model answer scores ${got} of ${f.marks}`);
    });
    const w = written.get(`${entry.slug}/${name}`);
    // Kept as text and drawn when it is opened: ready-made maths for all of them would add 7 MB. Drawing it here once finds mistakes.
    const exam = w && { title: plain(w.title, where), context: w.context, table: w.table, parts: w.parts };
    if (exam) [exam.context ?? "", ...(exam.table ? [exam.table.head, ...exam.table.rows].flat() : []), ...exam.parts.flatMap((p) => [p.q, ...p.points, p.modelAnswer])].forEach((x) => rich(x, where));
    const questionCount = t.mcq.length + 1 + t.free.length;
    questionTotal += questionCount;
    cardTotal += cards.length;
    return {
      slug: slugify(name),
      name: plain(name, where),
      summary: rich(t.summary, where),
      summaryText: t.summary,
      syllabus: t.syllabus ? rich(t.syllabus, where) : "",
      notes: t.notes.map((n) => rich(n, where)),
      defs,
      formulas: t.formulas.map((f) => rich(f, where)),
      mcq: t.mcq.map((m) => ({ q: rich(m.q, where), options: m.options.map((o) => rich(o, where)), answer: m.answer, explanation: rich(m.explanation, where), note: noteFor(t.notes, `${m.q} ${m.options[m.answer]} ${m.explanation}`) })),
      free,
      exam,
      cards,
      keyTerms,
      questionCount,
      totalMarks: t.mcq.length + t.definitions.length + t.free.reduce((a, f) => a + f.marks, 0),
      // the ready check: earlier topics as "subject/topic" with the question numbers to use, or null for all
      pre: prereqsFor(entry.slug, name).map((p) => [`${p.subject}/${p.topic}`, p.questions]),
    };
  });
  const slugs = new Set(topics.map((t) => t.slug));
  if (slugs.size !== topics.length) fail(`duplicate topic slugs in ${entry.slug}`);
  return {
    slug: entry.slug,
    name: entry.name,
    programme: entry.programme,
    group: entry.group,
    description: rich(c.description, entry.slug),
    officialUrl: c.officialUrl,
    officialHost: new URL(c.officialUrl).hostname,
    topics,
  };
});

// The contact and legal pages, as finished HTML.
const emailLink = SITE.email ? `<a href="mailto:${escapeHtml(SITE.email)}">${escapeHtml(SITE.email)}</a>` : "[contact email goes here]";
const legalText = (s: string) => escapeHtml(s).replaceAll(EMAIL, emailLink);
const legal = Object.fromEntries(
  legalPages("single").map((p) => [
    p.slug,
    {
      title: p.title,
      html:
        `<article class="mid prose"><span class="kicker">last updated ${LEGAL_UPDATED}</span><h1>${p.title.toLowerCase()}</h1><div class="study">` +
        p.sections.map((s) => `<section><h2 class="lc">${escapeHtml(s.heading)}</h2>${s.body.map((b) => (typeof b === "string" ? `<p>${legalText(b)}</p>` : `<ul>${b.map((x) => `<li>${legalText(x)}</li>`).join("")}</ul>`)).join("")}</section>`).join("") +
        `</div></article>`,
    },
  ]),
);

const data = {
  email: SITE.email,
  legal,
  stats: { subjects: subjects.length, topics: topicsWithContent, questions: questionTotal, flashcards: cardTotal },
  subjects,
  renamed: RENAMED,
  guides: GUIDES.map((g) => ({ ...g, linkHost: g.link ? new URL(g.link).hostname : "" })),
};

// Fonts: our two families plus KaTeX's, all as woff2 data URLs.
const b64 = (file: string) => fs.readFileSync(file).toString("base64");
const fontCss = fs
  .readFileSync(path.join(root, "single", "fonts", "fonts.css"), "utf8")
  .replace(/url\(FONT:([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${b64(path.join(root, "single", "fonts", f))})`);
const katexDir = path.join(root, "node_modules", "katex", "dist");
const katexCss = fs.readFileSync(path.join(katexDir, "katex.min.css"), "utf8").replace(/src:url\(fonts\/([\w-]+)\.woff2\) format\("woff2"\)[^;}]*/g, (_, f) => {
  return `src:url(data:font/woff2;base64,${b64(path.join(katexDir, "fonts", `${f}.woff2`))}) format("woff2")`;
});
if (/url\(fonts\//.test(katexCss)) fail("a KaTeX font was not inlined");

const appCss = fs.readFileSync(path.join(root, "single", "app.css"), "utf8");
const appJs = fs.readFileSync(path.join(root, "single", "app.js"), "utf8");
// Selectors and motion come from the same files the Next.js site uses.
const motionCss = fs.readFileSync(path.join(root, "src", "app", "motion.css"), "utf8");
const fxJs = buildSync({
  stdin: { contents: 'export * from "./src/lib/fx"; export * from "./src/lib/worlds"; export * from "./src/lib/home"; export * from "./src/lib/graders"; export { grouped } from "./src/lib/groups"; export * as L from "./src/lib/levels"; export { hasKeyword } from "./src/lib/keywords"; export * as P from "./src/lib/practice"; export * as T from "./src/lib/today"; export * from "./src/lib/session-ui"; export * from "./src/lib/written-ui"; export * from "./src/lib/report-ui"; export { drawnWritten } from "./src/lib/rich-html";', resolveDir: root, loader: "ts" },
  bundle: true, write: false, format: "iife", globalName: "FX", target: "es2020", minify: true,
}).outputFiles[0].text;
if (/<\/script/i.test(fxJs)) fail("fx.ts must not contain a closing script tag");
if (/<\/script/i.test(appJs)) fail("app.js must not contain a closing script tag");
const json = JSON.stringify(data).replace(/</g, "\\u003c");

const favicon =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#14231c"/><text x="12" y="45" font-family="Arial, sans-serif" font-weight="700" font-size="38" fill="#f1eee6">r</text><circle cx="45" cy="42" r="6" fill="#ff5a1f"/></svg>',
  );

const themeJs = `try{var t=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t}catch(e){}`;
const appScript = `\n${appJs}\n`;
// Only these three scripts may run, and the page may not contact anything.
const hashes = [themeJs, fxJs, appScript].map((s) => `'sha256-${crypto.createHash("sha256").update(s).digest("base64")}'`).join(" ");
const csp = `default-src 'none'; script-src ${hashes}; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`;
const description = "Free notes, quizzes, flashcards and timed papers for Pre-DP, MYP, DP and the Digital SAT.";

const html = `<!DOCTYPE html>
<!--
Fonts: Bricolage Grotesque, Copyright 2022 The Bricolage Grotesque Project Authors (https://github.com/ateliertriay/bricolage).
Instrument Serif, Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif).
Both under the SIL Open Font License 1.1 (https://openfontlicense.org).
Maths: KaTeX. ${fs.readFileSync(path.join(root, "node_modules", "katex", "LICENSE"), "utf8").trim()}
-->
<html lang="en" data-prog="pre-dp">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ReviseMaxx: free IB and SAT revision</title>
<meta name="description" content="${description}">
<meta property="og:title" content="ReviseMaxx: free IB and SAT revision">
<meta property="og:description" content="${description}">
<meta property="og:type" content="website">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f1eee6">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0e1612">
<link rel="icon" href="${favicon}">
<script>${themeJs}</script>
<style>
${fontCss}
${katexCss}
${appCss}
${motionCss}
</style>
</head>
<body>
<a href="#main" class="skip" id="skip">skip to content</a>
<div class="cursor-light" id="cursor-light" aria-hidden="true"></div>
<div id="app">
<header class="nav"><div class="wrap">
<a href="#/" class="logo" aria-label="revisemaxx home">revisemaxx<span>.</span></a>
<nav id="navlinks" class="navlinks" aria-label="main"></nav>
<div class="navright">
${switcherHtml("pre-dp", (p) => `#/subjects?programme=${p}`)}
<button class="iconbtn" id="theme" type="button"></button>
<a href="#/profile" class="btn ghost sm hide-sm" id="profilelink">profile</a>
<button class="iconbtn menu-toggle" id="menu" type="button" aria-label="menu" aria-expanded="false" aria-controls="navlinks"></button>
</div>
</div></header>
<main id="main" class="wrap page" tabindex="-1"><div id="loading" class="skeleton" style="padding-top:0"><p class="mut small">Loading the notes. On a slow connection this can take a moment.</p><div aria-hidden="true"><span class="sk" style="width:min(26rem,80%);height:3rem"></span><span class="sk" style="width:min(38rem,100%);height:1rem"></span><span class="sk" style="width:min(31rem,85%);height:1rem"></span><div class="sk-rows">${[62, 48, 70, 55].map((w) => `<div><span class="sk" style="width:${w}%;height:1.5rem"></span><span class="sk" style="width:${w - 14}%;height:.8rem"></span></div>`).join("")}</div></div></div><noscript><style>#loading{display:none}</style><p>ReviseMaxx needs JavaScript. Please turn it on and reload the page.</p></noscript></main>
<footer class="footer"><div class="wrap">
<div class="cols">
<div><a href="#/" class="logo" style="display:inline">revisemaxx<span>.</span></a>
<p class="mut small" style="margin-top:.8rem;max-width:320px">free revision for pre-dp, myp, dp and the digital sat. not affiliated with the ib or the college board.</p></div>
<div><p class="fh">study</p><a href="#/today">today’s revision</a><a href="#/subjects">subjects</a><a href="#/practice">practice and mock exams</a><a href="#/written">exam-style questions</a><a href="#/mistakes">your mistakes</a><a href="#/planner">study planner</a><a href="#/bridge">bridge to dp</a><a href="#/graders">coursework graders</a><a href="#/guides">guides</a><a href="#/calculator">calculator</a><a href="#/focus">focus</a></div>
<div><p class="fh">site</p><a href="#/dashboard">dashboard</a><a href="#/profile">profile</a><a href="#/about">about</a><a href="#/contact">contact</a><a href="#/contact" data-report="">report a mistake</a><a href="#/terms">terms</a><a href="#/privacy">privacy</a><a href="#/cookies">cookies</a></div>
</div>
${wordmarkHtml()}
<p class="mut small" style="margin-top:1rem">© <span id="year">2026</span> revisemaxx</p>
</div></footer>
</div>
<div id="toast" class="toast" aria-hidden="true" hidden></div>
<div id="announce" class="sr" role="status" aria-live="polite"></div>
<script type="application/json" id="data">${json}</script>
<script>${fxJs}</script>
<script>${appScript}</script>
</body>
</html>
`;

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(
  `Wrote ${out} (${(html.length / 1024 / 1024).toFixed(2)} MB): ${data.stats.subjects} subjects, ${data.stats.topics} topics, ${data.stats.questions} questions, ${data.stats.flashcards} flashcards`,
);

if (publish) {
  const dir = path.join(path.dirname(out), "publish");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
  fs.writeFileSync(path.join(dir, "robots.txt"), "User-agent: *\nAllow: /\n");
  fs.writeFileSync(
    path.join(dir, "_headers"),
    `/*
  Content-Security-Policy: frame-ancestors 'none'
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Strict-Transport-Security: max-age=31536000
`,
  );
  console.log(`Wrote ${dir}. Upload that folder to your web host.`);
} else if (missingDetails().length) {
  console.log(`Before this goes online, fill in site.json. Still missing: ${missingDetails().join(", ")}`);
}
