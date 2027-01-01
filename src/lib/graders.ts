// Checklist graders for coursework. One copy for both versions: the pages print the HTML and fx.ts makes it work.
// The criteria and marks are the IB's. The checks are our own words, and nobody but the student does the marking.
export type Criterion = { name: string; max: number; checks: string[] };
export type Grader = { slug: string; name: string; short: string; group: "core" | "ia"; about: string; rules: string[]; criteria: Criterion[] };

const SCIENCE: Criterion[] = [
  { name: "Research design", max: 6, checks: [
    "The research question names the independent and dependent variables and the system you studied.",
    "The background explains the science that the question needs, and nothing else.",
    "You explain why you chose the range, the number of repeats and the way you measured.",
    "The control variables are listed, with how you kept each one steady.",
    "Somebody else could repeat the method from what you wrote, including safety and ethics where they matter.",
  ] },
  { name: "Data analysis", max: 6, checks: [
    "The raw data is recorded clearly, with units and sensible decimal places.",
    "You processed the data in a way that answers the question, with a sample calculation.",
    "Uncertainties are shown and carried through the processing.",
    "Graphs have labelled axes with units, a suitable line and error bars where they help.",
    "There are no mistakes in the processing that change the result.",
  ] },
  { name: "Conclusion", max: 6, checks: [
    "The conclusion answers the research question you started with.",
    "It uses your own processed results and their uncertainties as the reasons.",
    "It compares your result with accepted science or published values.",
    "The sources are referenced so that a reader can find them.",
  ] },
  { name: "Evaluation", max: 6, checks: [
    "You name specific weaknesses of this method, not general ones such as human error.",
    "You say how much each weakness could have changed the result, and in which direction.",
    "Each improvement is realistic and fixes one of the weaknesses you named.",
    "You explain how far the conclusion can be trusted.",
  ] },
];

export const GRADERS: Grader[] = [
  {
    slug: "extended-essay", name: "Extended essay", short: "all five criteria, out of 30", group: "core",
    about: "For essays first assessed in 2027 or later.",
    rules: ["Up to 4,000 words.", "The reflective statement is up to 500 words."],
    criteria: [
      { name: "Framework for the essay", max: 6, checks: [
        "The research question is a clear question that can be answered in 4,000 words.",
        "The introduction says why the question is worth asking and how you will answer it.",
        "The methods or sources fit the question, and you say why you chose them.",
        "The structure follows what is normal in your subject, and every section has a job.",
      ] },
      { name: "Knowledge and understanding", max: 6, checks: [
        "The sources are relevant, varied and good enough for an academic essay.",
        "You use what the sources say to build your own point, not only to repeat them.",
        "Subject terms are used correctly all the way through.",
        "The essay shows that you understand the ideas behind the topic, not only the facts.",
      ] },
      { name: "Analysis and line of argument", max: 6, checks: [
        "Most paragraphs explain or interpret evidence. Few only describe.",
        "Every section moves the answer to the research question forward.",
        "The argument can be followed from the question to the conclusion without gaps.",
        "The conclusion answers the question and brings in no new evidence.",
      ] },
      { name: "Discussion and evaluation", max: 8, checks: [
        "You say what your findings mean, not only what they are.",
        "Evidence that goes against your argument is included and dealt with.",
        "You weigh the strengths and limits of your sources or methods.",
        "You say how those limits affect the conclusion.",
        "Your judgements are backed up by evidence in the essay.",
      ] },
      { name: "Reflection", max: 4, checks: [
        "The statement gives real examples of how your thinking or work changed.",
        "It says what you learned about yourself as a learner, not only what you did.",
        "It says how you would use those skills again.",
      ] },
    ],
  },
  {
    slug: "tok-essay", name: "TOK essay", short: "one mark out of 10", group: "core",
    about: "The essay gets one overall mark. These checks follow what examiners are asked to look for.",
    rules: ["Up to 1,600 words.", "The title must be one of the six prescribed for your exam session, copied exactly."],
    criteria: [
      { name: "The whole essay", max: 10, checks: [
        "Every paragraph is about the title, and uses its key words.",
        "The discussion is linked to areas of knowledge, and the links help the argument.",
        "Each claim is backed up by a specific, real example.",
        "The argument is clear and in a sensible order from start to finish.",
        "Different points of view are explained fairly.",
        "You weigh those points of view against each other instead of only listing them.",
        "You say what follows if your argument is right.",
        "The conclusion gives an answer to the title.",
      ] },
    ],
  },
  {
    slug: "tok-exhibition", name: "TOK exhibition", short: "one mark out of 10", group: "core",
    about: "The exhibition gets one overall mark for the three objects and the commentary together.",
    rules: ["Up to 950 words of commentary.", "Three objects, and one IA prompt used for all of them."],
    criteria: [
      { name: "The whole exhibition", max: 10, checks: [
        "There are three objects or images of objects, and each one is a specific real thing.",
        "The real world context of each object is stated: where, when and whose it is.",
        "The link between each object and the prompt is explained, not only claimed.",
        "You say what each object adds that the other two don't.",
        "The commentary uses the words of the prompt when it makes its points.",
        "Nearly every point is backed up by evidence about the object.",
      ] },
    ],
  },
  {
    slug: "science-ia", name: "Science IA", short: "biology, chemistry, physics and SEHS, out of 24", group: "ia",
    about: "The scientific investigation. Biology, chemistry, physics and SEHS share these four criteria.",
    rules: ["Up to 3,000 words."],
    criteria: SCIENCE,
  },
  {
    slug: "math-ia", name: "Math exploration", short: "AA and AI, out of 20", group: "ia",
    about: "For exams up to November 2028. The criteria change for exams from May 2029, so ask your teacher which ones you have.",
    rules: ["About 12 to 20 pages."],
    criteria: [
      { name: "Presentation", max: 4, checks: [
        "There is an introduction, an aim and a conclusion that matches the aim.",
        "Somebody in your class could follow it without asking you.",
        "Graphs and tables sit next to the text that talks about them.",
        "Nothing is repeated or there only to fill space.",
      ] },
      { name: "Mathematical communication", max: 4, checks: [
        "Notation is correct everywhere, with no calculator notation.",
        "Key terms and variables are defined when they first appear.",
        "You use more than one way to show the maths, such as formulas, graphs and tables.",
      ] },
      { name: "Personal engagement", max: 3, checks: [
        "You made choices of your own, such as your own data, examples or questions.",
        "You tried something, checked it and followed up what you found.",
        "The reader can see your thinking, not a copy of a textbook.",
      ] },
      { name: "Reflection", max: 3, checks: [
        "You say what each result means for the aim, not only at the end.",
        "You talk about limits, and about how sure you can be.",
        "You compare methods, or ask what would happen if something changed.",
      ] },
      { name: "Use of mathematics", max: 6, checks: [
        "The maths is at the level of your course and is needed for the aim.",
        "The maths is correct.",
        "Every step is explained, so it is clear that you understand it.",
        "At HL: it is also precise, and it links ideas or goes further than routine questions.",
      ] },
    ],
  },
  {
    slug: "economics-ia", name: "Economics commentary", short: "one commentary, out of 14", group: "ia",
    about: "For one commentary. The portfolio has three, and the last 3 of its 45 marks are for following the rules below.",
    rules: ["Up to 800 words for each commentary.", "Each one uses a different unit, a different source and a different key concept.", "The article is no more than a year old when you write."],
    criteria: [
      { name: "Diagrams", max: 3, checks: [
        "The diagram fits the article and is drawn and labelled correctly.",
        "It is about this market, with real names and numbers where you have them.",
        "The text explains what the diagram shows.",
      ] },
      { name: "Terminology", max: 2, checks: [
        "Economic terms are used correctly all the way through.",
        "The terms help to explain the article and are not only listed.",
      ] },
      { name: "Application and analysis", max: 3, checks: [
        "The theory you chose fits what happens in the article.",
        "You use facts and figures from the article as evidence.",
        "Cause and effect are explained step by step.",
      ] },
      { name: "Key concept", max: 3, checks: [
        "One key concept is named and explained.",
        "It is linked to the article.",
        "The link is used in the analysis or evaluation, not only in the first line.",
      ] },
      { name: "Evaluation", max: 3, checks: [
        "You weigh effects on different groups, or in the short and long run.",
        "Your judgements are backed up by theory or by the article.",
        "The conclusion is balanced and follows from what you wrote.",
      ] },
    ],
  },
  {
    slug: "business-ia", name: "Business management IA", short: "the research project, out of 25", group: "ia",
    about: "The business research project, for exams from 2024.",
    rules: ["Up to 1,800 words.", "Three to five supporting documents, not older than three years."],
    criteria: [
      { name: "Integration of a key concept", max: 5, checks: [
        "One key concept is chosen: change, creativity, ethics or sustainability.",
        "The research question connects the concept to one real business.",
        "The concept is used in the analysis, not only named at the start.",
        "The conclusion comes back to the concept.",
      ] },
      { name: "Supporting documents", max: 4, checks: [
        "The documents go deep enough to answer the question.",
        "They show different points of view.",
        "They are recent, and the parts you used are marked.",
      ] },
      { name: "Selection and application of tools and theories", max: 4, checks: [
        "The tools and theories fit the question.",
        "Each one is used with real information about the business.",
        "You say what each tool can't tell you.",
      ] },
      { name: "Analysis and evaluation", max: 5, checks: [
        "Findings come from the documents, and you say which one.",
        "Different findings are brought together, not listed one by one.",
        "Both sides are weighed before a judgement.",
        "You say which assumptions the judgement depends on.",
      ] },
      { name: "Conclusions", max: 3, checks: [
        "The conclusion answers the research question.",
        "It uses only evidence that is already in the project.",
        "It says what is still uncertain.",
      ] },
      { name: "Structure", max: 2, checks: ["The sections are in a logical order.", "Each paragraph follows on from the one before."] },
      { name: "Presentation", max: 2, checks: ["There is a title page, a contents page, headings and page numbers.", "Every source is in the bibliography and the documents are attached."] },
    ],
  },
  {
    slug: "ess-ia", name: "ESS IA", short: "the investigation, out of 30", group: "ia",
    about: "The individual investigation in environmental systems and societies, for exams from 2026.",
    rules: ["Up to 3,000 words."],
    criteria: [
      { name: "Research question and inquiry", max: 4, checks: [
        "The question is focused and can be answered with the data you could collect.",
        "The background explains the environmental issue and where it happens.",
        "You say why the question matters for that issue.",
      ] },
      { name: "Strategy", max: 4, checks: [
        "You describe a real strategy that tries to deal with the issue.",
        "You explain a tension around it, such as who gains and who loses.",
        "The strategy is connected to your research question.",
      ] },
      { name: "Method", max: 4, checks: [
        "The method fits the question and can be repeated.",
        "You justify the sampling or the choice of data.",
        "Safety and ethics are covered where they matter.",
      ] },
      { name: "Treatment of data", max: 6, checks: [
        "Raw data is recorded clearly, with units.",
        "The processing is correct and fits the question.",
        "Graphs or tables show the pattern that matters.",
        "Uncertainty or spread in the data is shown.",
      ] },
      { name: "Analysis and conclusion", max: 6, checks: [
        "Patterns, trends and odd results are explained.",
        "The conclusion answers the question and uses your data.",
        "The result is compared with other sources or theory.",
      ] },
      { name: "Evaluation", max: 6, checks: [
        "Specific strengths and weaknesses of the method are explained.",
        "You say how the weaknesses affect the conclusion.",
        "Improvements are realistic and tied to those weaknesses.",
        "You raise a question that is still open.",
      ] },
    ],
  },
  {
    slug: "geography-ia", name: "Geography IA", short: "the fieldwork report, out of 25", group: "ia",
    about: "The written report on your fieldwork.",
    rules: ["Up to 2,500 words."],
    criteria: [
      { name: "Fieldwork question and geographic context", max: 3, checks: [
        "The question is narrow and tied to a part of the syllabus.",
        "The place is described, with a map that has a scale, a key and a north arrow.",
        "You give the theory behind the question or a prediction.",
      ] },
      { name: "Methods of investigation", max: 3, checks: [
        "Each method is described and justified.",
        "The sampling is explained: where, when and how many.",
        "The methods gave enough primary data to answer the question.",
      ] },
      { name: "Quality and treatment of information collected", max: 6, checks: [
        "The information is directly about the question.",
        "It is shown in the best form for it, such as maps, graphs or annotated photos.",
        "Maps and graphs have titles, labels and units.",
        "There is enough of it to see a pattern.",
      ] },
      { name: "Written analysis", max: 8, checks: [
        "Trends and patterns are described with figures from your data.",
        "You explain why the patterns happen, using geographic theory.",
        "Results that don't fit are pointed out and explained.",
        "Statistical or other techniques are used correctly where they help.",
        "Everything links back to the fieldwork question.",
      ] },
      { name: "Conclusion", max: 2, checks: ["It answers the fieldwork question clearly.", "It agrees with your analysis."] },
      { name: "Evaluation", max: 3, checks: [
        "Strengths and weaknesses of the methods are explained.",
        "Improvements are realistic, and you say what they would change.",
        "You think about how the question or the place could be changed.",
      ] },
    ],
  },
  {
    slug: "english-oral", name: "English A individual oral", short: "four criteria, out of 40", group: "ia",
    about: "Practise the oral, record it, then listen back with this list.",
    rules: ["10 minutes of talking, then 5 minutes of questions from your teacher.", "Two extracts and one global issue."],
    criteria: [
      { name: "Knowledge, understanding and interpretation", max: 10, checks: [
        "You place each extract in the whole work or body of work.",
        "Your points about both works are backed up by references to them.",
        "You interpret what the works say about the global issue, not only what happens.",
      ] },
      { name: "Analysis and evaluation", max: 10, checks: [
        "You name the choices the author made, such as structure, images or tone.",
        "You explain how each choice presents the global issue.",
        "You judge how well those choices work.",
      ] },
      { name: "Focus and organization", max: 10, checks: [
        "Everything you say is about the global issue.",
        "Both works get about the same time.",
        "One point leads to the next, and you don't jump between ideas.",
      ] },
      { name: "Language", max: 10, checks: [
        "Your sentences are clear and mostly without mistakes.",
        "You use the right words for talking about literature or texts.",
        "Your tone fits a formal talk, and your pace is easy to follow.",
      ] },
    ],
  },
];

export const totalOf = (g: Grader) => g.criteria.reduce((a, c) => a + c.max, 0);
export const ANSWERS = ["not yet", "partly", "yes"];
/** A guess at the marks for one criterion from its checks (0, 1 or 2 each). null until every check is answered. */
export function guess(max: number, answers: (number | undefined)[]) {
  if (answers.some((a) => a === undefined)) return null;
  return Math.round((answers.reduce<number>((n, a) => n + a!, 0) / (answers.length * 2)) * max);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
type Link = (path: string) => string;

/** The page that lists all of them. */
export function gradersHtml(link: Link) {
  const list = (group: Grader["group"], title: string) =>
    `<section class="block" aria-label="${title}"><h2 class="h3">${title}</h2>` +
    GRADERS.filter((g) => g.group === group).map((g) => `<a class="index-row no-num" href="${link(`/graders/${g.slug}`)}"><span class="name g-name">${esc(g.name)}</span><span class="count mut small">${esc(g.short)}</span></a>`).join("") +
    `</section>`;
  return (
    `<h1>coursework graders</h1><p class="lead mid">Go through your draft one criterion at a time. You get a rough mark and a list of what to fix first.</p>` +
    `<p class="mut mid">You do the marking, so be strict. Your answers stay in this browser.</p>` +
    list("core", "DP core") + list("ia", "internal assessments")
  );
}

export function graderHtml(g: Grader, link: Link) {
  const total = totalOf(g), n = g.criteria.reduce((a, c) => a + c.checks.length, 0);
  return (
    `<div class="grader" data-grader="${g.slug}"><p class="small"><a href="${link("/graders")}">all graders</a></p>` +
    `<h1 class="g-name">${esc(g.name)}</h1><p class="lead mid">${esc(g.about)}</p><ul class="mut">${g.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` +
    `<div class="g-grid"><div class="g-list">` +
    g.criteria.map((c, i) =>
      `<section class="g-crit" data-max="${c.max}"><div class="row between"><h2 class="h3 g-name">${g.criteria.length > 1 ? `${"ABCDEFG"[i]}. ` : ""}${esc(c.name)}</h2><p class="g-mark"><span data-mark>0</span><span class="mut small"> of ${c.max}</span></p></div>` +
      `<div class="g-bar" aria-hidden="true"><i></i></div>` +
      c.checks.map((t, k) =>
        `<fieldset class="g-check plain" data-check="${i}-${k}"><legend>${esc(t)}</legend><div class="row">` +
        ANSWERS.map((a, v) => `<label class="chip check"><input type="radio" name="${g.slug}-${i}-${k}" value="${v}">${a}</label>`).reverse().join("") +
        `</div></fieldset>`).join("") +
      `</section>`).join("") +
    `</div><aside class="g-side card strong" aria-label="your result"><p class="g-total"><b data-total>0</b><span class="mut"> of ${total}</span></p>` +
    `<p class="small mut" data-left aria-live="polite">0 of ${n} checks answered</p><h2 class="h3">fix first</h2><ol class="small" data-fix><li class="mut">Your list fills up as you answer.</li></ol>` +
    `<button type="button" class="btn ghost sm" data-clear>start again</button>` +
    `<p class="small mut" style="margin:1rem 0 0">This is a rough guess from your own answers, not a predicted grade. Your teacher and the IB decide the mark.</p></aside></div></div>`
  );
}

// ---------- in the browser ----------
export const GRADER_KEY = "revisemax:graders";
type Store = Record<string, Record<string, number>>;
const read = (): Store => { try { return JSON.parse(localStorage.getItem(GRADER_KEY) ?? "{}") ?? {}; } catch { return {}; } };

export function mountGrader(root: HTMLElement, done: (el: Element) => void) {
  const slug = root.dataset.grader!, checks = [...root.querySelectorAll<HTMLElement>("[data-check]")];
  const saved = read()[slug] ?? {};
  const get = (el: HTMLElement) => { const on = el.querySelector<HTMLInputElement>("input:checked"); return on ? Number(on.value) : undefined; };
  const $ = <T extends HTMLElement>(q: string) => root.querySelector<T>(q)!;
  for (const c of checks) {
    const v = saved[c.dataset.check!];
    if (v !== undefined) { const i = c.querySelector<HTMLInputElement>(`input[value="${v}"]`); if (i) i.checked = true; }
  }
  const draw = () => {
    let total = 0;
    const fix: { text: string; weight: number; v: number }[] = [];
    root.querySelectorAll<HTMLElement>(".g-crit").forEach((s) => {
      const max = Number(s.dataset.max), own = [...s.querySelectorAll<HTMLElement>("[data-check]")], got = own.map(get);
      // before every check is answered, show what the answers so far have earned
      const mark = guess(max, got) ?? Math.floor((got.reduce<number>((a, v) => a + (v ?? 0), 0) / (own.length * 2)) * max);
      total += mark;
      s.querySelector("[data-mark]")!.textContent = String(mark);
      s.querySelector<HTMLElement>(".g-bar i")!.style.scale = `${mark / max} 1`;
      own.forEach((el, i) => { const v = got[i]; if (v !== undefined && v < 2) fix.push({ text: el.querySelector("legend")!.textContent!, weight: ((2 - v) * max) / own.length, v }); });
    });
    const answered = checks.filter((c) => get(c) !== undefined).length, all = answered === checks.length;
    $("[data-total]").textContent = String(total);
    $("[data-left]").textContent = all ? "every check answered" : `${answered} of ${checks.length} checks answered`;
    const list = $("[data-fix]");
    list.textContent = "";
    fix.sort((a, b) => b.weight - a.weight).slice(0, 5).forEach((f) => { const li = document.createElement("li"); li.textContent = `${f.text} (${ANSWERS[f.v]})`; list.append(li); });
    if (!fix.length) { const li = document.createElement("li"); li.className = "mut"; li.textContent = all ? "Nothing on your list. Ask somebody else to check it with you." : "Your list fills up as you answer."; list.append(li); }
    return all;
  };
  const save = () => {
    const s = read(), mine: Record<string, number> = {};
    for (const c of checks) { const v = get(c); if (v !== undefined) mine[c.dataset.check!] = v; }
    if (Object.keys(mine).length) s[slug] = mine; else delete s[slug];
    try { if (Object.keys(s).length) localStorage.setItem(GRADER_KEY, JSON.stringify(s)); else localStorage.removeItem(GRADER_KEY); } catch { /* not saved */ }
  };
  let was = draw();
  root.addEventListener("change", () => { save(); const all = draw(); if (all && !was) done($(".g-total")); was = all; });
  $("[data-clear]").addEventListener("click", () => {
    root.querySelectorAll<HTMLInputElement>("input:checked").forEach((i) => (i.checked = false));
    save(); was = draw();
    root.querySelector<HTMLElement>("input")?.focus();
  });
}
