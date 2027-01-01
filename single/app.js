// ReviseMaxx in one file. Everything runs in the browser; progress is saved in localStorage.
// DATA is filled in by scripts/build-single.ts. All study text in DATA is already escaped HTML
// (maths pre-rendered with KaTeX), so it can go straight into innerHTML. Plain strings
// (names, terms, keywords) are escaped here with esc().
(function () {
  "use strict";
  var DATA = JSON.parse(document.getElementById("data").textContent);
  var app = document.getElementById("app");

  // ---------- small helpers ----------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function addDaysKey(key, n) { var p = key.split("-"); var d = new Date(+p[0], +p[1] - 1, +p[2] + n); return dayKey(d); }
  var L = FX.L; // SL and HL, from src/lib/levels.ts
  var T = FX.T; // today’s revision and the learning loop, from src/lib/today.ts
  var P = FX.P; // the shared rules for practice sets and study plans, from src/lib/practice.ts
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  var DAY_MS = 86400000;

  // ---------- icons (simple line icons) ----------
  function icon(paths, size) {
    size = size || 20;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
  }
  var I = {
    cards: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.5h.01"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    chart: '<path d="M4 20V4M4 20h16"/><path d="M8 15l4-4 3 3 5-6"/>',
    flame: '<path d="M12 21c4 0 7-2.7 7-6.5 0-4-3-6-4-9.5-1.5 1.5-2 3-2 4.5C11 8 9.5 6 9 3c-2.5 2.5-4 6-4 9 0 5 3 9 7 9z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  };

  // ---------- index of subjects and topics ----------
  var SUBJECTS = DATA.subjects;
  var BY_SLUG = Object.create(null);
  SUBJECTS.forEach(function (s) {
    BY_SLUG[s.slug] = s;
    s.bySlug = Object.create(null);
    s.topics.forEach(function (t) { s.bySlug[t.slug] = t; t.subject = s; t.key = s.slug + "/" + t.slug; });
  });
  var PROGRAMMES = ["pre-dp", "myp", "dp", "sat"];
  function findTopic(key) { var p = String(key).split("/"); var s = p.length === 2 ? BY_SLUG[p[0]] : null; return (s && s.bySlug[p[1]]) || null; }

  // ---------- ready check map: the earlier topics each DP topic builds on ----------
  var LEADS = Object.create(null); // earlier topic key -> topics that build on it
  SUBJECTS.forEach(function (s) {
    s.topics.forEach(function (t) {
      t.prereqs = (t.pre || []).map(function (p) { return { t: findTopic(p[0]), q: p[1] }; }).filter(function (p) { return p.t; });
      t.prereqs.forEach(function (p) { (LEADS[p.t.key] = LEADS[p.t.key] || []).push(t); });
    });
  });
  // About six questions in all: four from a single earlier topic, three each from two, two each from more.
  function perPrereq(n) { return n <= 1 ? 4 : n === 2 ? 3 : 2; }
  function prereqPool(p) { return p.q || p.t.mcq.map(function (_, i) { return i; }); }
  function readyCount(t) {
    var each = perPrereq(t.prereqs.length);
    return t.prereqs.reduce(function (a, p) { return a + Math.min(each, prereqPool(p).length); }, 0);
  }

  // Progress saved under a topic's old name moves to its new one.
  function moved(k) { var r = typeof k === "string" && DATA.renamed[k]; return r ? k.split("/")[0] + "/" + r.to : k; }

  // ---------- saved progress ----------
  var STORE_KEY = "revisemax:v1";
  var storageOk = true;
  function blank() { return { v: 1, profile: { name: "", programme: "pre-dp", dp: [], levels: {} }, topics: {}, attempts: [], cards: {}, streak: { n: 0, last: "" }, days: [], ready: {}, q: {}, sets: [], plan: null }; }
  function validState(x) {
    return !!(x && typeof x === "object" && x.v === 1 && x.profile && x.topics && typeof x.topics === "object" && Array.isArray(x.attempts) && x.cards && typeof x.cards === "object" && x.streak && Array.isArray(x.days));
  }
  // Keeps only well-formed values, so a hand-edited or damaged file cannot break the pages.
  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function clean(x) {
    var out = blank();
    out.profile.name = typeof x.profile.name === "string" ? x.profile.name.slice(0, 40) : "";
    out.profile.programme = PROGRAMMES.indexOf(x.profile.programme) >= 0 ? x.profile.programme : "pre-dp";
    out.profile.dp = Array.isArray(x.profile.dp) ? x.profile.dp.filter(function (k, i, a) { return typeof k === "string" && BY_SLUG[k] && BY_SLUG[k].programme === "dp" && a.indexOf(k) === i; }) : [];
    var lv = x.profile.levels && typeof x.profile.levels === "object" ? x.profile.levels : {};
    Object.keys(lv).forEach(function (k) { if (BY_SLUG[k] && L.hasLevels(k) && L.asLevel(lv[k])) out.profile.levels[k] = L.asLevel(lv[k]); });
    Object.keys(x.topics).forEach(function (k) {
      var t = x.topics[k];
      k = moved(k);
      if (findTopic(k) && t && typeof t === "object") out.topics[k] = { opened: num(t.opened), completed: t.completed === true };
    });
    out.attempts = x.attempts.filter(function (a) { return a && typeof a.k === "string" && findTopic(moved(a.k)) && ["quiz", "paper", "learn"].indexOf(a.mode) >= 0; })
      .map(function (a) { return { k: moved(a.k), mode: a.mode, score: num(a.score), max: num(a.max), at: num(a.at) }; });
    Object.keys(x.cards).forEach(function (k) {
      var c = x.cards[k], p = k.split("#"), r = DATA.renamed[p[0]];
      if (r && r.newCards) return; // those cards were rewritten
      k = moved(p[0]) + "#" + p[1];
      if (findTopic(moved(p[0])) && c && typeof c === "object") out.cards[k] = { ef: Math.max(1.3, num(c.ef) || 2.5), iv: num(c.iv), rep: num(c.rep), next: num(c.next) };
    });
    out.streak = { n: num(x.streak.n), last: /^\d{4}-\d{2}-\d{2}$/.test(x.streak.last) ? x.streak.last : "" };
    out.days = x.days.filter(function (d) { return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d); });
    // ready checks saved before this version simply are not there
    var ready = x.ready && typeof x.ready === "object" ? x.ready : {};
    Object.keys(ready).forEach(function (k) {
      var r = ready[k], t = findTopic(k = moved(k));
      if (!t || !r || typeof r !== "object" || !r.per || typeof r.per !== "object") return;
      var per = {};
      Object.keys(r.per).forEach(function (pk) {
        var v = r.per[pk];
        pk = moved(pk);
        if (findTopic(pk) && Array.isArray(v) && v.length === 2) per[pk] = [Math.max(0, num(v[0])), Math.max(0, num(v[1]))];
      });
      out.ready[k] = { at: num(r.at), got: num(r.got), max: num(r.max), per: per };
    });
    // results on single questions, practice sets and the study plan. Files from before they existed have none
    var qr = x.q && typeof x.q === "object" ? x.q : {};
    Object.keys(qr).forEach(function (k) {
      var v = qr[k], at = k.split("#"), old = DATA.renamed[at[0]], t = findTopic(moved(at[0]));
      if (!t || (old && old.newCards) || !hasQuestion(t, at[1]) || !v || typeof v !== "object") return;
      out.q[t.key + "#" + at[1]] = { got: num(v.got), max: num(v.max), tries: num(v.tries), streak: num(v.streak), missed: v.missed === true, at: num(v.at) };
    });
    out.sets = (Array.isArray(x.sets) ? x.sets : []).filter(function (a) { return a && typeof a.s === "string" && BY_SLUG[a.s] && ["practice", "mistakes", "mock", "daily", "written"].indexOf(a.mode) >= 0; })
      .map(function (a) { return { s: a.s, mode: a.mode, score: num(a.score), max: num(a.max), at: num(a.at) }; });
    out.plan = cleanPlan(x.plan);
    return out;
  }
  function hasQuestion(t, id) {
    var m = /^([mf])(\d+)$/.exec(id || "");
    return id === "match" || (id === "exam" && !!t.exam) || (!!m && +m[2] < (m[1] === "m" ? t.mcq : t.free).length);
  }
  function cleanPlan(p) {
    if (!p || typeof p !== "object" || !P.validDate(String(p.exam)) || P.MINUTES.indexOf(p.minutes) < 0) return null;
    var subjects = (Array.isArray(p.subjects) ? p.subjects : []).filter(function (k, i, a) { return typeof k === "string" && BY_SLUG[k] && a.indexOf(k) === i; });
    var off = (Array.isArray(p.off) ? p.off : []).filter(function (d, i, a) { return [0, 1, 2, 3, 4, 5, 6].indexOf(d) >= 0 && a.indexOf(d) === i; });
    return subjects.length && off.length < 7 ? { exam: p.exam, minutes: p.minutes, off: off, subjects: subjects } : null;
  }
  var S = (function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) { var x = JSON.parse(raw); if (validState(x)) return clean(x); }
      localStorage.setItem("revisemax:test", "1");
      localStorage.removeItem("revisemax:test");
    } catch (e) { storageOk = false; }
    return blank();
  })();
  function save() {
    if (!storageOk) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { storageOk = false; }
  }
  function programme() { return PROGRAMMES.indexOf(S.profile.programme) >= 0 ? S.profile.programme : "pre-dp"; }

  // A study action today keeps the streak going.
  function studied() {
    var today = dayKey();
    if (S.days.indexOf(today) < 0) { S.days.push(today); if (S.days.length > 400) S.days = S.days.slice(-400); }
    if (S.streak.last !== today) {
      S.streak.n = S.streak.last === addDaysKey(today, -1) ? S.streak.n + 1 : 1;
      S.streak.last = today;
    }
    save();
  }
  function currentStreak() {
    var today = dayKey();
    return S.streak.last === today || S.streak.last === addDaysKey(today, -1) ? S.streak.n : 0;
  }
  function topicState(key) { return S.topics[key] || { opened: 0, completed: false }; }
  // The latest evidence about an earlier topic: a ready check that used it, or its own quiz or paper.
  var SECURE = 0.75;
  function prereqStatus(k) {
    var best = null;
    Object.keys(S.ready).forEach(function (rk) {
      var r = S.ready[rk], p = r.per[k];
      if (p && (!best || r.at > best.at)) best = { at: r.at, ok: p[0] === p[1], got: p[0], max: p[1] };
    });
    S.attempts.forEach(function (a) {
      if (a.k === k && a.max && (!best || a.at > best.at)) best = { at: a.at, ok: a.score / a.max >= SECURE, got: a.score, max: a.max };
    });
    return best;
  }
  function statusTag(st) {
    if (!st) return '<span class="tag">not checked</span>';
    return st.ok ? '<span class="tag hit">secure</span>' : '<span class="tag miss">needs work</span>';
  }
  function topicAttempts(key) { return S.attempts.filter(function (a) { return a.k === key; }); }
  function topicHasCards(t) { return t.cards.some(function (_, i) { return !!S.cards[t.key + "#" + i]; }); }
  // 0 to 4: opened, quiz or paper taken, flashcards reviewed, marked complete.
  function topicScore(t) {
    var st = topicState(t.key);
    return (st.opened ? 1 : 0) + (topicAttempts(t.key).length ? 1 : 0) + (topicHasCards(t) ? 1 : 0) + (st.completed ? 1 : 0);
  }
  function dueCards(t, now) {
    now = now || Date.now();
    return t.cards.map(function (c, i) { return i; }).filter(function (i) { var c = S.cards[t.key + "#" + i]; return !c || c.next <= now; });
  }
  function reviewedDue(now) {
    // cards the student has reviewed before that are due again, grouped by topic
    var out = {};
    Object.keys(S.cards).forEach(function (k) {
      var c = S.cards[k];
      if (c.next > now) return;
      var tk = k.split("#")[0];
      if (!findTopic(tk)) return;
      out[tk] = (out[tk] || 0) + 1;
    });
    return out;
  }

  // ---------- SM-2 spaced repetition ----------
  var RATING_QUALITY = { 1: 1, 2: 3, 3: 4, 4: 5 };
  function sm2(state, quality) {
    var ef = state.ef, iv = state.iv, rep = state.rep;
    if (quality < 3) { rep = 0; iv = 1; }
    else { rep += 1; iv = rep === 1 ? 1 : rep === 2 ? 6 : Math.round(iv * ef); }
    ef = Math.max(1.3, ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
    return { ef: Math.round(ef * 100) / 100, iv: iv, rep: rep };
  }

  // ---------- marking ----------
  function markFree(answer, scheme) {
    return scheme.map(function (p) {
      return { point: p.point, hit: p.keywords.some(function (k) { return FX.hasKeyword(answer, k); }) };
    });
  }
  // The marks for a written answer, from the points that were found or that the student ticked.
  function withPoints(r, points) {
    r.points = points;
    r.got = Math.min(r.marks, points.filter(function (p) { return p.hit; }).length);
    r.correct = r.got === r.marks;
    return r;
  }

  // Builds the questions for a topic: multiple choice, one matching question, then written answers.
  function seeded(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  }
  function questionsFor(t) {
    var qs = t.mcq.map(function (m, i) {
      return { id: "m" + i, type: "mcq", text: m.q, options: m.options, answer: m.answer, marks: 1, command: "", explanation: m.explanation };
    });
    // matching: definitions in a shuffled order that never leaves every term against its own definition
    var n = t.defs.length, order, rnd = seeded(t.key), tries = 0;
    do {
      order = t.defs.map(function (_, i) { return i; });
      for (var i = n - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
      tries++;
    } while (tries < 20 && order.every(function (v, i) { return v === i; }));
    qs.push({
      id: "match",
      type: "matching",
      text: "Match each term to its definition.",
      left: t.defs.map(function (d) { return d[0]; }),
      right: order.map(function (k) { return t.defs[k][2]; }),
      answer: t.defs.map(function (_, i) { return order.indexOf(i); }),
      marks: n,
      command: "Define",
      explanation: t.defs.map(function (d) { return "<strong>" + esc(d[0]) + ":</strong> " + d[1]; }).join("<br>"),
    });
    t.free.forEach(function (f, i) {
      qs.push({ id: "f" + i, type: "free", text: f.q, marks: f.marks, command: f.command, scheme: f.scheme, explanation: f.model });
    });
    qs.forEach(function (q) { q.key = t.key + "#" + q.id; q.topic = t; });
    return qs;
  }
  function isAnswered(q, a) {
    if (q.type === "mcq") return typeof a === "number";
    if (q.type === "matching") return Array.isArray(a) && a.length === q.left.length && a.every(function (x) { return x >= 0; });
    return typeof a === "string" && a.trim().length > 0;
  }
  function markOne(q, a) {
    var r = { marks: q.marks, explanation: q.explanation };
    if (q.type === "mcq") { r.got = a === q.answer ? q.marks : 0; r.correct = r.got === q.marks; return r; }
    if (q.type === "matching") {
      var arr = Array.isArray(a) ? a : [];
      r.got = q.answer.filter(function (v, i) { return arr[i] === v; }).length;
      r.correct = r.got === q.marks;
      return r;
    }
    return withPoints(r, markFree(typeof a === "string" ? a : "", q.scheme));
  }
  // Saves the result of one question. old is what was saved before this answer, so correcting the marks doesn't count twice.
  function recordQuestion(q, r, old) {
    var n = P.tally(old, r.got, q.marks);
    S.q[q.key] = { got: n.got, max: q.marks, tries: n.tries, streak: n.streak, missed: n.missed, at: Date.now() };
    save();
  }

  // ---------- page-level lifecycle ----------
  var cleanups = [];
  function onCleanup(fn) { cleanups.push(fn); }
  function listen(target, ev, fn, opts) { target.addEventListener(ev, fn, opts); onCleanup(function () { target.removeEventListener(ev, fn, opts); }); }
  function every(ms, fn) { var id = setInterval(fn, ms); onCleanup(function () { clearInterval(id); }); return id; }

  var toastTimer = 0;
  function toast(msg) {
    var el = $("#toast");
    el.textContent = msg;
    el.hidden = false;
    $("#announce").textContent = msg;
    el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; $("#announce").textContent = ""; }, 2600);
  }

  // ---------- routing ----------
  function parseHash() {
    var h = location.hash.replace(/^#/, "");
    if (!h || h === "/") return { parts: [], query: {} };
    var qi = h.indexOf("?");
    var path = qi >= 0 ? h.slice(0, qi) : h;
    var query = {};
    if (qi >= 0) h.slice(qi + 1).split("&").forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf("=");
      try { query[decodeURIComponent(i >= 0 ? kv.slice(0, i) : kv)] = decodeURIComponent((i >= 0 ? kv.slice(i + 1) : "").replace(/\+/g, " ")); } catch (e) { /* ignore a broken part */ }
    });
    return { parts: path.split("/").filter(Boolean), query: query };
  }
  function href(path, query) {
    var q = query ? Object.keys(query).filter(function (k) { return query[k]; }).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(query[k]); }).join("&") : "";
    return "#/" + path + (q ? "?" + q : "");
  }
  function go(path, query) { location.hash = href(path, query); }

  function render() {
    cleanups.forEach(function (fn) { try { fn(); } catch (e) { /* keep going */ } });
    cleanups = [];
    var r = parseHash();
    var p = r.parts;
    var view = null;
    if (p.length === 0) view = viewHome();
    else if (p[0] === "subjects") {
      if (p.length === 1) view = viewSubjects(r.query);
      else {
        var s = BY_SLUG[p[1]];
        var t = s && p[2] ? s.bySlug[p[2]] : null;
        if (s && p.length === 2) view = viewSubject(s);
        else if (t && p.length === 3) view = viewTopic(t);
        else if (t && p.length === 4 && p[3] === "quiz") view = viewQuiz(t);
        else if (t && p.length === 4 && p[3] === "paper") view = viewPaper(t);
        else if (t && p.length === 4 && p[3] === "flashcards") view = viewCards(t);
        else if (t && p.length === 4 && p[3] === "ready") view = viewReady(t);
        else if (t && p.length === 4 && p[3] === "learn") view = viewLearn(t, !!r.query.due);
        else if (t && t.exam && p.length === 4 && p[3] === "written") view = viewWritten(t);
      }
    } else if (p.length <= 2 && p[0] === "guides") view = viewGuides(p[1]);
    else if (p.length === 1 && p[0] === "graders") view = { title: "Coursework graders", html: FX.gradersHtml(function (x) { return "#" + x; }) };
    else if (p.length === 2 && p[0] === "graders") view = viewGrader(p[1]);
    else if (p.length === 1 && p[0] === "calculator") view = viewCalculator();
    else if (p.length === 1 && p[0] === "focus") view = viewFocus();
    else if (p.length === 1 && p[0] === "dashboard") view = viewDashboard();
    else if (p.length === 1 && p[0] === "practice") view = viewPractice(r.query);
    else if (p.length === 2 && p[0] === "practice" && p[1] === "run") view = viewRun(r.query);
    else if (p.length === 1 && p[0] === "mistakes") view = viewMistakes(r.query);
    else if (p.length === 1 && p[0] === "planner") view = viewPlanner();
    else if (p.length === 1 && p[0] === "today") view = viewToday(r.query);
    else if (p.length === 1 && p[0] === "written") view = viewWrittenList(r.query.subject);
    else if (p.length === 1 && p[0] === "bridge") view = viewBridge();
    else if (p.length === 1 && p[0] === "profile") view = viewProfile();
    else if (p.length === 1 && Object.prototype.hasOwnProperty.call(DATA.legal, p[0])) view = DATA.legal[p[0]];
    if (!view) view = viewNotFound();

    document.title = view.title ? view.title + " · ReviseMaxx" : "ReviseMaxx: free IB and SAT revision";
    renderNav(p[0] || "");
    var here = p[0] === "subjects" && p[1] && BY_SLUG[p[1]];
    var picked = r.query && r.query.programme;
    FX.setProgramme(here ? here.programme : p[0] === "subjects" && PROGRAMMES.indexOf(picked) >= 0 ? picked : programme());
    var main = document.createElement("main");
    main.id = "main";
    main.className = "wrap page";
    main.tabIndex = -1;
    main.innerHTML = view.html;
    main.setAttribute("data-route", location.hash || "#/");
    var old = $("#main");
    old.parentNode.replaceChild(main, old);
    if (view.mount) view.mount(main);
    FX.scan(main);
    if (!view.keepScroll) window.scrollTo(0, 0);
    if (navigated) main.focus({ preventScroll: true });
    navigated = true;
  }
  var navigated = false;

  // ---------- shell: nav and footer ----------
  function renderNav(section) {
    var links = [["subjects", ""], ["practice", ""], ["planner", ""], ["bridge", ""], ["graders", ""], ["guides", ""], ["calculator", ""], ["focus", ""], ["dashboard", ""], ["profile", "show-sm"]];
    $("#navlinks").innerHTML = links.map(function (l) {
      return '<a href="#/' + l[0] + '"' + (l[1] ? ' class="' + l[1] + '"' : "") + (section === l[0] ? ' aria-current="page"' : "") + ">" + l[0] + "</a>";
    }).join("");
    $("#navlinks").classList.remove("open");
    $("#menu").setAttribute("aria-expanded", "false");
    if (section === "profile") $("#profilelink").setAttribute("aria-current", "page");
    else $("#profilelink").removeAttribute("aria-current");
  }
  function setupShell() {
    $("#menu").addEventListener("click", function () {
      var open = !$("#navlinks").classList.contains("open");
      $("#navlinks").classList.toggle("open", open);
      this.setAttribute("aria-expanded", String(open));
    });
    // a tap on a link or anywhere outside closes the menu, and so does Escape
    function closeMenu() { $("#navlinks").classList.remove("open"); $("#menu").setAttribute("aria-expanded", "false"); }
    document.addEventListener("click", function (e) {
      if (!e.target.closest("#menu") && (!e.target.closest("#navlinks") || e.target.closest("a"))) closeMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && $("#navlinks").classList.contains("open")) { closeMenu(); $("#menu").focus(); }
    });
    // the nav button and the four panels on the home page both save the choice; the nav links also navigate
    FX.start(function (p) { S.profile.programme = p; save(); });
    FX.mountReports({ email: true, send: function (ref, text) { location.href = reportMail(ref, text); return Promise.resolve("email"); } });
    var themeBtn = $("#theme");
    function paintTheme() {
      var dark = document.documentElement.dataset.theme === "dark";
      themeBtn.innerHTML = icon(dark ? I.sun : I.moon, 18);
      themeBtn.setAttribute("aria-label", dark ? "switch to light mode" : "switch to dark mode");
    }
    themeBtn.addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem("theme", next); } catch (e) { /* not saved */ }
      FX.swapTheme(themeBtn, function () { document.documentElement.dataset.theme = next; paintTheme(); });
    });
    paintTheme();
    $("#menu").innerHTML = '<span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>';
    // the skip link moves focus without changing the page address
    $("#skip").addEventListener("click", function (e) { e.preventDefault(); var m = $("#main"); m.focus(); m.scrollIntoView(); });
    $("#year").textContent = String(new Date().getFullYear());

    // cursor light: off on touch screens and with reduced motion
    var touch = matchMedia("(hover: none)").matches;
    var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!touch && !reduced) {
      var el = $("#cursor-light");
      var tx = innerWidth / 2, ty = innerHeight / 3, x = tx, y = ty;
      addEventListener("pointermove", function (e) { tx = e.clientX; ty = e.clientY; });
      (function tick() {
        x += (tx - x) * 0.12; y += (ty - y) * 0.12;
        el.style.setProperty("--x", x + "px"); el.style.setProperty("--y", y + "px");
        requestAnimationFrame(tick);
      })();
    }
  }

  // ---------- shared bits ----------
  function progressBar(pct, label) {
    return '<div class="progress" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + esc(label) + '"><span style="width:' + pct + '%"></span></div>';
  }
  function indexNo(i) { return pad2(i + 1); }
  var counting = 0;
  function stopCount() { clearInterval(counting); }
  function countUp(el, to) {
    var i = 0;
    var id = counting = every(30, function () { i++; el.textContent = String(Math.round((to * i) / 30)); if (i >= 30) clearInterval(id); });
  }

  // ---------- home ----------
  // The sample on the home page is a real ready-check question: Pre-DP chemistry, used by DP Stoichiometry.
  var SAMPLE = { key: "pre-dp-science-foundations/chemistry-basics", mcq: 2, forKey: "dp-chemistry/stoichiometry" };
  function mapLinks() {
    var out = [];
    SUBJECTS.forEach(function (s) {
      if (s.programme !== "dp") return;
      s.topics.forEach(function (t) {
        t.prereqs.forEach(function (p) {
          var f = p.t.subject;
          out.push({ from: { subject: f.slug, subjectName: f.name, programme: f.programme, group: f.group, topic: p.t.slug, topicName: p.t.name }, to: { subject: s.slug, subjectName: s.name } });
        });
      });
    });
    return out;
  }

  function viewHome() {
    var src = findTopic(SAMPLE.key), q = src.mcq[SAMPLE.mcq], target = findTopic(SAMPLE.forKey);
    var users = (LEADS[src.key] || []).filter(function (t) { return t.subject.programme === "dp"; });
    var dueMap = reviewedDue(Date.now()), due = 0;
    Object.keys(dueMap).forEach(function (k) { due += dueMap[k]; });
    var back = "";
    if (S.days.length) {
      back = '<p class="small mut" style="margin-top:1.2rem">Welcome back. ' +
        (due ? plural(due, "flashcard") + " " + (due === 1 ? "is" : "are") + " due" : "No flashcards are due") +
        (currentStreak() ? " and your streak is " + plural(currentStreak(), "day") : "") + '. <a href="#/dashboard">Open your dashboard</a>.</p>';
    }
    var worlds = {};
    PROGRAMMES.forEach(function (p) {
      var subs = SUBJECTS.filter(function (s) { return s.programme === p; });
      worlds[p] = { subjects: subs.map(function (s) { return { name: s.name, href: "#/subjects/" + s.slug }; }), topics: subs.reduce(function (a, s) { return a + s.topics.length; }, 0) };
    });
    var html =
      '<section class="hero"><div>' +
      "<h1>" + FX.kinetic(FX.HERO.words) + "</h1>" +
      '<p class="lead">' + FX.HERO.lead + "</p>" +
      '<div class="row">' + (S.days.length ? '<a href="#/today" class="btn accent">start today\u2019s revision</a><a href="#/subjects" class="btn ghost">pick a subject</a>' : '<a href="#/subjects" class="btn accent">pick a subject</a><a href="#/practice" class="btn ghost">start practising</a>') + "</div>" + back + "</div>" +
      '<div class="demo-in"><div class="card strong demo" data-tilt role="group" aria-labelledby="demo-h">' +
      '<p class="small mut" id="demo-h" style="margin:0 0 .8rem">From the ready check for <a href="' + topicHref(target) + '" class="study">' + esc(target.name) + "</a> in DP " + esc(target.subject.name) + '. This question tests <span class="study">' + esc(src.name) + "</span>, a Pre-DP topic.</p>" +
      '<p class="study" style="font-size:1.15rem;font-weight:600">' + q.q + "</p>" +
      q.options.map(function (o, i) { return '<button class="opt study" data-sample="' + i + '"><b>' + "ABCD"[i] + "</b><span>" + o + "</span></button>"; }).join("") +
      '<p class="small study" id="sample-out" aria-live="polite" style="min-height:3.2em;margin:0"></p></div></div></section>' +

      FX.homeHtml({ accounts: false, loggedIn: false, programme: programme(), worlds: worlds, stats: DATA.stats, map: FX.buildMap(mapLinks(), function (k) { return "#/subjects/" + k; }), ready: "/subjects/" + SAMPLE.forKey + "/ready", link: function (p) { return "#" + p; } });

    return {
      title: "",
      html: html,
      mount: function (root) {
        var picked = false;
        $$("[data-sample]", root).forEach(function (b) {
          b.addEventListener("click", function () {
            if (picked) return;
            picked = true;
            var i = +b.dataset.sample, right = i === q.answer;
            $$("[data-sample]", root).forEach(function (x, j) {
              x.disabled = true;
              if (j === q.answer) x.classList.add("right", "pop");
              else if (j === i) x.classList.add("wrong", "shake");
            });
            if (right) FX.burst(b);
            $("#sample-out", root).innerHTML = (right
              ? '<span class="ok">Secure.</span> ' + plural(users.length, "DP topic") + " build on " + esc(src.name) + ", so that part will hold."
              : '<span class="error">A gap.</span> ' + q.explanation + " Worth fixing before " + esc(target.name) + ".") +
              ' <a href="' + topicHref(src) + '">Open ' + esc(src.name) + "</a>.";
          });
        });
      },
    };
  }

  // ---------- subjects list with search ----------
  // Plain text of a topic's notes and definitions, built the first time it is searched.
  function searchText(t) {
    if (t.searchText === undefined) {
      var html = t.notes.join(" ") + " " + t.defs.map(function (d) { return d[0] + " " + d[2]; }).join(" ");
      t.searchText = html.replace(/<annotation[\s\S]*?<\/annotation>/g, " ").replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").toLowerCase();
    }
    return t.searchText;
  }
  function viewSubjects(query) {
    var prog = query.programme === "all" || PROGRAMMES.indexOf(query.programme) >= 0 ? query.programme : programme();
    var q = (query.q || "").trim().slice(0, 100);
    var group = (query.group || "").toLowerCase(); // MYP and DP write some group names with different capitals
    var groupsFor = function (pr) {
      var seen = [];
      SUBJECTS.forEach(function (s) { if ((pr === "all" || s.programme === pr) && seen.indexOf(s.group.toLowerCase()) < 0) seen.push(s.group.toLowerCase()); });
      return seen;
    };
    var html =
      '<h1>subjects</h1>' +
      '<form style="margin-bottom:2.5rem" role="search" id="search">' + FX.segHtml("programme", prog, true) +
      '<div><label for="q">search subjects and topics</label><input id="q" name="q" value="' + esc(q) + '" placeholder="for example: osmosis, quadratics, tok" autocomplete="off"></div>' +
      '<fieldset class="groups" id="groups"></fieldset></form><div id="results"></div>';

    return {
      title: "Subjects",
      html: html,
      mount: function (root) {
        var form = $("#search", root), qi = $("#q", root), gs = $("#groups", root);
        function chosen(name) { var c = $("input[name=" + name + "]:checked", form); return c ? c.value : ""; }
        function fillGroups(keep) {
          var gl = groupsFor(chosen("programme"));
          if (gl.indexOf(keep) < 0) keep = "";
          gs.hidden = gl.length < 2;
          gs.innerHTML = '<legend class="sr">subject group</legend>' + [""].concat(gl).map(function (g) {
            return '<label class="chip check"><input type="radio" name="group" value="' + esc(g) + '"' + (g === keep ? " checked" : "") + ">" + (g ? esc(g) : "all groups") + "</label>";
          }).join("");
        }
        fillGroups(group);
        function paint() {
          var pr = chosen("programme"), needle = qi.value.trim().toLowerCase().slice(0, 100), gr = chosen("group");
          var inScope = SUBJECTS.filter(function (s) { return (pr === "all" || s.programme === pr) && (!gr || s.group.toLowerCase() === gr); });
          // topics: name matches first, then summary, then notes and definitions
          var hits = [[], [], []];
          if (needle) inScope.forEach(function (s) {
            s.topics.forEach(function (t) {
              if (t.name.toLowerCase().indexOf(needle) >= 0) hits[0].push(t);
              else if (t.summaryText.toLowerCase().indexOf(needle) >= 0) hits[1].push(t);
              else if (searchText(t).indexOf(needle) >= 0) hits[2].push(t);
            });
          });
          hits = hits[0].concat(hits[1], hits[2]);
          var shown = inScope.filter(function (s) {
            return !needle || s.name.toLowerCase().indexOf(needle) >= 0 || hits.some(function (t) { return t.subject === s; });
          });
          var out = "";
          if (hits.length) {
            out += '<section style="margin-bottom:3rem"><h2 style="font-size:1.25rem">matching topics</h2><div class="grid">' +
              hits.slice(0, 24).map(function (t) {
                return '<a href="#/subjects/' + t.subject.slug + "/" + t.slug + '" class="card" data-prog="' + t.subject.programme + '"><span class="kicker">' + esc(t.subject.name) + '</span><strong class="study">' + esc(t.name) + "</strong></a>";
              }).join("") + "</div></section>";
          }
          if (hits.length > 24) out = out.replace("</div></section>", '</div><p class="mut small" style="margin-top:1rem">Showing 24 of ' + hits.length + " matching topics. Add another word to narrow it down.</p></section>");
          // one block for each group, in the order of the courses
          var names = [], blocks = {};
          shown.forEach(function (s) {
            var name = (pr === "all" ? s.programme + " · " : "") + s.group.toLowerCase();
            if (!blocks[name]) { blocks[name] = []; names.push(name); }
            blocks[name].push(s);
          });
          out += (shown.length === 0 ? '<p class="mut">Nothing matched. Try a shorter word or another programme.</p>' : "") +
            names.map(function (name) {
              return '<section class="block" aria-label="' + esc(name) + '"><h2 class="h3">' + esc(name) + "</h2>" + blocks[name].map(function (s) {
                return '<a href="#/subjects/' + s.slug + '" class="index-row no-num" data-prog="' + s.programme + '"><span class="name">' + esc(s.name) +
                  '</span><span class="count mut small">' + plural(s.topics.length, "topic") + "</span></a>";
              }).join("") + "</section>";
            }).join("");
          $("#results", root).innerHTML = out;
          // keep the address in step without reloading the page
          var h = href("subjects", { programme: pr, q: qi.value.trim(), group: gr });
          if (location.hash !== h) history.replaceState(null, "", h);
        }
        paint();
        var timer = 0;
        qi.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(paint, 120); });
        onCleanup(function () { clearTimeout(timer); });
        form.addEventListener("change", function (e) {
          if (e.target.name === "programme") {
            var pr = chosen("programme");
            if (pr !== "all") { S.profile.programme = pr; save(); FX.setProgramme(pr); }
            fillGroups(chosen("group")); paint();
          } else if (e.target.name === "group") paint();
        });
        form.addEventListener("submit", function (e) { e.preventDefault(); paint(); });
      },
    };
  }

  // ---------- one subject ----------
  // SL or HL for one DP subject. Maths has a separate course for each, so there the two buttons are links
  function levelSwitch(s, level) {
    if (!L.hasLevels(s.slug)) return "";
    var pair = L.levelPair(s.slug), on = pair ? (pair.SL === s.slug ? "SL" : "HL") : level;
    return '<div class="levels"><div class="lv" role="group" aria-label="your level"' + (on ? ' data-on="' + on + '"' : "") + ">" +
      [["SL", "standard level"], ["HL", "higher level"]].map(function (n) {
        var face = "<b>" + n[0] + "</b><span>" + n[1] + "</span>";
        return pair ? '<a href="#/subjects/' + pair[n[0]] + '"' + (on === n[0] ? ' aria-current="page"' : "") + ">" + face + "</a>"
          : '<button type="button" data-level="' + n[0] + '" aria-pressed="' + (on === n[0]) + '">' + face + "</button>";
      }).join("") + '</div><p class="mut small" role="status">' + L.levelNote(s.slug, s.topics, on) + "</p></div>";
  }
  function viewSubject(s) {
    var level = S.profile.levels[s.slug] || "", topics = L.atLevel(s.slug, s.topics, level);
    var groups = FX.grouped(s.slug, topics);
    var done = topics.filter(function (t) { return topicState(t.key).completed; }).length;
    var pct = topics.length ? Math.round((done / topics.length) * 100) : 0;
    var html =
      '<div class="s-head"><div class="mid"><span class="kicker"><a href="' + href("subjects", { programme: s.programme }) + '">' + s.programme + "</a> · " + esc(s.group.toLowerCase()) + "</span>" +
      "<h1>" + esc(s.name.toLowerCase()) + "</h1>" +
      (s.description ? '<p class="lead study">' + s.description + "</p>" : "") +
      (s.programme !== "pre-dp" ? "" : '<p class="mut small">' + (s.group === "School units" ? "These units follow one school's Pre-DP plan. Your school may order or name them differently." : "Pre-DP is a school-adaptable bridge into the Diploma. Your school may order or name units differently.") + "</p>") +
      "</div>" + FX.motif(s.programme) + "</div>" + levelSwitch(s, level) +
      '<div class="card" style="margin:1.5rem 0 2.5rem"><div class="row between small"><span>' + done + " of " + plural(topics.length, "topic") + " complete</span><span>" + pct + '%</span></div><div style="margin-top:.5rem">' + progressBar(pct, "subject progress") + "</div></div>" +
      (groups.length > 1 ? '<nav class="row years" aria-label="parts of this subject">' + groups.map(function (g, i) {
        return '<button type="button" class="chip" data-year="' + i + '">' + esc(g.heading.toLowerCase()) + "</button>";
      }).join("") + "</nav>" : "") +
      groups.map(function (g, i) {
        return (g.heading ? '<section class="year" id="year-' + i + '" aria-labelledby="year-' + i + '-h"><h2 id="year-' + i + '-h" tabindex="-1">' + esc(g.heading.toLowerCase()) + "</h2>" : '<section aria-label="topics">') +
          g.topics.map(function (x, n) {
            var t = x.t, st = topicState(t.key);
            return '<a href="#/subjects/' + s.slug + "/" + t.slug + '" class="index-row' + (st.completed ? " is-done" : "") + '"><span class="no">' + indexNo(n) + '</span><span><span class="name study" style="text-transform:none">' + esc(L.plainName(x.label)) + (L.isHl(x.label) ? '<span class="hl" title="higher level only">HL</span>' : "") + "</span>" +
              (t.summary ? '<span class="mut small study" style="display:block">' + t.summary + "</span>" : "") +
              '</span><span class="count mut small row" style="gap:.4rem">' + (st.completed ? icon(I.check, 16) + " done" : t.questionCount + " questions · " + t.cards.length + " cards") + "</span></a>";
          }).join("") + "</section>";
      }).join("") +
      (s.officialUrl ? '<p class="mut small" style="margin-top:2rem">Official reference: <a href="' + esc(s.officialUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(s.officialHost) + "</a></p>" : "");
    return {
      title: s.name,
      html: html,
      mount: function (root) {
        $$("[data-level]", root).forEach(function (b) {
          b.addEventListener("click", function () {
            S.profile.levels[s.slug] = b.dataset.level; save();
            var y = scrollY; render(); scrollTo({ top: y, behavior: "instant" });
            $('[data-level="' + b.dataset.level + '"]').focus({ preventScroll: true });
          });
        });
        $$("[data-year]", root).forEach(function (b) {
          b.addEventListener("click", function () {
            $("#year-" + b.dataset.year, root).scrollIntoView({ block: "start" });
            $("#year-" + b.dataset.year + "-h", root).focus({ preventScroll: true });
          });
        });
      },
    };
  }

  // ---------- one topic ----------
  function viewTopic(t) {
    var st = S.topics[t.key] || { opened: 0, completed: false };
    st.opened = Date.now();
    S.topics[t.key] = st;
    studied();
    var base = "#/subjects/" + t.subject.slug + "/" + t.slug;
    var marks = t.totalMarks;
    function progressCard() {
      var pct = topicScore(t) * 25;
      return '<div class="row between small"><span>your progress on this topic</span><span>' + pct + '%</span></div><div style="margin:.5rem 0 1rem">' + progressBar(pct, "topic progress") + "</div>" +
        '<button class="btn sm ' + (st.completed ? "ghost" : "") + '" id="complete">' + (st.completed ? "completed, undo" : "mark as complete") + "</button>";
    }
    var html =
      '<div class="mid"><span class="kicker"><a href="#/subjects/' + t.subject.slug + '">' + esc(t.subject.name.toLowerCase()) + "</a></span>" +
      '<h1 class="study" style="text-transform:none">' + esc(t.name) + "</h1>" +
      (t.summary ? '<p class="lead study">' + t.summary + "</p>" : "") +
      (t.syllabus ? '<p class="small mut study syllabus">' + t.syllabus + "</p>" : "") + "</div>" +
      '<div class="card" style="margin:1rem 0 ' + (t.prereqs.length ? "1rem" : "2rem") + '" id="progress-card">' + progressCard() + "</div>" +
      (t.prereqs.length ? '<div style="margin-bottom:2rem">' + readyCard(t) + "</div>" : "") +
      learnCard(t, base) +
      '<div class="grid3">' +
      '<a href="' + base + '/flashcards" class="card mode">' + icon(I.cards) + '<h2 style="margin:0;font-size:1.25rem">flashcards</h2><p class="mut small" style="margin:0">' + t.cards.length + " cards with spaced repetition.</p></a>" +
      '<a href="' + base + '/quiz" class="card mode">' + icon(I.quiz) + '<h2 style="margin:0;font-size:1.25rem">quiz</h2><p class="mut small" style="margin:0">' + t.questionCount + " questions, one at a time, instant feedback.</p></a>" +
      '<a href="' + base + '/paper" class="card mode">' + icon(I.clock) + '<h2 style="margin:0;font-size:1.25rem">timed paper</h2><p class="mut small" style="margin:0">' + marks + " marks in " + marks + " minutes, marked at the end.</p></a>" +
      "</div>" +
      (t.exam ? '<a href="' + base + '/written" class="card row between w-link"><span><b class="lc" style="display:block">exam-style question</b><span class="study">' + esc(t.exam.title) + '</span></span><span class="small mut">' + FX.writtenTotal(t.exam.parts) + " marks, with a mark scheme</span></a>" : "") +
      '<section><div class="tabs" role="tablist" aria-label="study modes">' +
      ["notes", "lesson", "blurt"].map(function (k, i) {
        return '<button role="tab" id="tab-' + k + '" aria-controls="panel" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '" data-tab="' + k + '">' + k + "</button>";
      }).join("") +
      '</div><div role="tabpanel" id="panel" aria-labelledby="tab-notes" class="study"></div></section><p class="small mut" style="margin-top:1.5rem">Something wrong in these notes? ' + FX.reportButton() + "</p>" + leadsCard(t);

    return {
      title: t.name + " · " + t.subject.name,
      html: html,
      mount: function (root) {
        function bindComplete() {
          $("#complete", root).addEventListener("click", function () {
            st.completed = !st.completed;
            S.topics[t.key] = st;
            if (st.completed) studied(); else save();
            $("#progress-card", root).innerHTML = progressCard();
            bindComplete();
            $("#complete", root).focus();
            toast(st.completed ? "topic marked as complete" : "topic marked as not complete");
          });
        }
        bindComplete();
        var panel = $("#panel", root);
        var tabs = $$("[data-tab]", root);
        function show(k) {
          tabs.forEach(function (b) { var on = b.dataset.tab === k; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
          panel.setAttribute("aria-labelledby", "tab-" + k);
          if (k === "notes") paintNotes(panel, t);
          else if (k === "lesson") paintLesson(panel, t);
          else paintBlurt(panel, t);
        }
        tabs.forEach(function (b, i) {
          b.addEventListener("click", function () { show(b.dataset.tab); });
          b.addEventListener("keydown", function (e) {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            var n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
            n.focus(); show(n.dataset.tab);
          });
        });
        show("notes");
      },
    };
  }
  function paintNotes(panel, t) {
    panel.innerHTML =
      '<div class="grid2" style="align-items:start"><div class="card"><h3 class="lc">summary</h3><ul class="notes">' +
      t.notes.map(function (n) { return "<li>" + n + "</li>"; }).join("") + "</ul></div>" +
      '<div class="stack"><div class="card"><h3 class="lc">key definitions</h3><dl class="defs">' +
      t.defs.map(function (d) { return "<div><dt>" + esc(d[0]) + "</dt><dd>" + d[1] + "</dd></div>"; }).join("") + "</dl></div>" +
      (t.formulas.length ? '<div class="card"><h3 class="lc">formulas</h3>' + t.formulas.map(function (f) { return '<div class="formula">' + f + "</div>"; }).join("") + "</div>" : "") +
      "</div></div>";
  }
  function paintLesson(panel, t) {
    var steps = t.notes.map(function (n) { return ["idea", n]; })
      .concat(t.defs.map(function (d) { return ["key term", esc(d[0]) + ": " + d[1]]; }))
      .concat(t.formulas.map(function (f) { return ["formula", f]; }));
    var i = 0;
    function paint() {
      panel.innerHTML =
        '<div class="card strong" style="min-height:280px;display:flex;flex-direction:column;justify-content:space-between">' +
        '<span class="kicker lc">step ' + (i + 1) + " of " + steps.length + " · " + steps[i][0] + "</span>" +
        '<p style="font-size:clamp(1.2rem,3vw,1.7rem);line-height:1.35;animation:up .5s var(--ease) both" aria-live="polite">' + steps[i][1] + "</p>" +
        '<div class="row between"><button class="btn ghost" id="l-back"' + (i === 0 ? " disabled" : "") + '>back</button><div style="flex:1;max-width:240px">' +
        progressBar(Math.round(((i + 1) / steps.length) * 100), "lesson progress") +
        '</div><button class="btn accent" id="l-next">' + (i === steps.length - 1 ? "finish" : "next") + "</button></div></div>";
      $("#l-back", panel).addEventListener("click", function () { if (i > 0) { i--; paint(); $("#l-back", panel).disabled ? $("#l-next", panel).focus() : $("#l-back", panel).focus(); } });
      $("#l-next", panel).addEventListener("click", function () {
        if (i < steps.length - 1) { i++; paint(); $("#l-next", panel).focus(); }
        else toast("lesson finished. try the blurt tab next");
      });
    }
    paint();
  }
  // A key term counts as recalled when its main words (4+ letters) all appear in what the student wrote.
  function words(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[\p{L}\p{N}]+/gu) || []; }
  function recalled(term, have) {
    var need = words(term).filter(function (w) { return w.length >= 4; });
    var check = need.length ? need : words(term);
    return check.every(function (w) {
      if (have.has(w)) return true;
      var stem = w.slice(0, Math.max(4, w.length - 2));
      var found = false;
      have.forEach(function (h) { if (!found && h.indexOf(stem) === 0) found = true; });
      return found;
    });
  }
  function paintBlurt(panel, t) {
    panel.innerHTML =
      '<div class="card"><p class="mut">Close your notes. Write down everything you remember about this topic, then check which key terms you recalled.</p>' +
      '<label for="blurt" class="sr">your blurt</label><textarea id="blurt" placeholder="Start writing..." style="min-height:220px"></textarea>' +
      '<button class="btn accent" id="b-check" disabled>check</button><div id="b-out" aria-live="polite"></div></div>';
    var ta = $("#blurt", panel), btn = $("#b-check", panel), out = $("#b-out", panel);
    ta.addEventListener("input", function () { btn.disabled = !ta.value.trim(); out.innerHTML = ""; });
    btn.addEventListener("click", function () {
      var have = new Set(words(ta.value));
      var hits = t.keyTerms.filter(function (k) { return recalled(k, have); });
      var pct = t.keyTerms.length ? Math.round((hits.length / t.keyTerms.length) * 100) : 0;
      out.innerHTML =
        '<div style="margin-top:1.5rem"><p style="font-size:2rem;font-weight:650;margin:0" class="pop">' + pct + "%</p>" +
        '<p class="mut small lc">of key terms recalled (' + hits.length + " of " + t.keyTerms.length + ")</p><div class=\"row\">" +
        t.keyTerms.map(function (k) { return hits.indexOf(k) >= 0 ? '<span class="tag hit">✓ ' + esc(k) + "</span>" : '<span class="tag miss"><span class="sr">missed: </span>' + esc(k) + "</span>"; }).join("") +
        "</div></div>";
    });
  }

  // ---------- quiz and paper ----------
  function questionInput(q, value, result, compact, self) {
    var locked = !!result;
    if (q.type === "mcq") {
      return '<div role="radiogroup" aria-label="options">' + q.options.map(function (o, i) {
        var cls = result ? (i === q.answer ? "right pop" : i === value ? "wrong shake" : "") : i === value ? "sel" : "";
        return '<button role="radio" aria-checked="' + (i === value) + '" class="opt ' + cls + '" data-opt="' + i + '"' + (locked ? " disabled" : "") + "><b>" + (compact ? "ABCD"[i] : i + 1) + "</b><span>" + o + "</span></button>";
      }).join("") + "</div>";
    }
    if (q.type === "matching") {
      var cur = Array.isArray(value) ? value : q.left.map(function () { return -1; });
      return '<div class="stack">' + q.left.map(function (l, i) {
        var cls = result ? (cur[i] === q.answer[i] ? "opt right" : "opt wrong") : "";
        var id = q.uid + "-" + i;
        return '<div class="card ' + cls + '" style="padding:.9rem;display:block"><label for="' + id + '" style="text-transform:none">' + esc(l) + "</label>" +
          '<select id="' + id + '" data-match="' + i + '"' + (locked ? " disabled" : "") + ' style="text-transform:none"><option value="-1">Choose a definition</option>' +
          q.right.map(function (r, j) { return '<option value="' + j + '"' + (cur[i] === j ? " selected" : "") + ">" + esc(r) + "</option>"; }).join("") + "</select>" +
          (result && cur[i] !== q.answer[i] ? '<p class="small" style="margin:0">Answer: ' + esc(q.right[q.answer[i]]) + "</p>" : "") + "</div>";
      }).join("") + "</div>";
    }
    return '<label for="a-' + q.uid + '" class="sr">your answer</label><textarea id="a-' + q.uid + '" data-free' + (locked ? " disabled" : "") + ' placeholder="Write your answer in full sentences.">' + esc(value || "") + "</textarea>" +
      (!result ? "" : self ? '<fieldset class="plain points"><legend class="small">Compare your answer with the model answer and tick every point you made. We ticked the ones we found by their key words.</legend>' +
        result.points.map(function (p, i) { return '<label class="check"><input type="checkbox" data-point="' + i + '"' + (p.hit ? " checked" : "") + "><span>" + esc(p.point) + "</span></label>"; }).join("") + "</fieldset>"
        : '<div class="small">' + result.points.map(function (p) { return '<p class="' + (p.hit ? "ok" : "error") + '" style="margin:0">' + (p.hit ? "✓ " : '✗ <span class="sr">missed: </span>') + esc(p.point) + "</p>"; }).join("") + "</div>");
  }
  // Calls set with the new points when the student ticks one.
  function bindPoints(el, r, set) {
    $$("[data-point]", el).forEach(function (c) {
      c.addEventListener("change", function () { set(r.points.map(function (p, i) { return i === +c.dataset.point ? { point: p.point, hit: c.checked } : p; }), "[data-point='" + c.dataset.point + "']"); });
    });
  }
  function bindInput(el, q, get, set) {
    $$("[data-opt]", el).forEach(function (b) { b.addEventListener("click", function () { set(+b.dataset.opt); }); });
    $$("[data-match]", el).forEach(function (sel) {
      sel.addEventListener("change", function () {
        var cur = Array.isArray(get()) ? get().slice() : q.left.map(function () { return -1; });
        cur[+sel.dataset.match] = +sel.value;
        set(cur, true);
      });
    });
    var ta = $("[data-free]", el);
    if (ta) ta.addEventListener("input", function () { set(ta.value, true); });
  }
  // This version can't send anything itself, so a report becomes an email the student sends.
  function plain(html) {
    var d = document.createElement("div");
    d.innerHTML = html;
    $$(".katex", d).forEach(function (k) { var a = $("annotation", k); k.replaceWith(a ? a.textContent : k.textContent); });
    return d.textContent.replace(/\s+/g, " ").trim().slice(0, 300);
  }
  function reportMail(ref, text) {
    var at = ref.slice(2).split("#"), t = ref ? findTopic(at[0]) : null, words = "";
    if (t && ref[0] === "c") words = "Flashcard: " + plain(t.cards[+at[1]][0]);
    else if (t && at[1] === "exam") words = "Exam-style question: " + t.exam.title;
    else if (t) { // the ready check numbers its questions 0, 1, 2 and the quiz m0, m1, m2
      var q = /^\d+$/.test(at[1]) ? { text: t.mcq[+at[1]].q } : questionBy(ref.slice(2));
      if (q) words = "Question: " + plain(q.text);
    }
    var where = t ? t.subject.name + ", " + t.name : document.title;
    return "mailto:" + DATA.email + "?subject=" + encodeURIComponent("Mistake: " + where) + "&body=" + encodeURIComponent(text + "\n\nWhere: " + where + "\nPage: " + (location.hash || "#/") + (words ? "\n" + words : ""));
  }
  function feedback(r, q) {
    var label = r.correct ? "correct" : r.got > 0 ? "partly right: " + r.got + " of " + r.marks : "not quite";
    return '<div class="card strong" style="margin-top:1rem"><strong class="' + (r.correct ? "ok" : "error") + '" style="font-size:1rem">' + label + "</strong>" +
      (r.explanation ? '<p style="margin:.4rem 0 0;white-space:pre-wrap">' + (r.isModel ? "<span class=\"mut\">Model answer:</span> " : "") + r.explanation + "</p>" : "") + FX.reportButton("q:" + (q.key || q.id)) + "</div>";
  }
  function headline(q, i, n) {
    return (n ? "question " + (i + 1) + " of " + n : "question " + (i + 1)) + " · " + plural(q.marks, "mark") + (q.command ? " · " + esc(q.command.toLowerCase()) : "") + (q.show ? ' · <span class="study" style="text-transform:none">' + esc(q.topic.name) + "</span>" : "");
  }
  function breakdownCard(q, i, results, answers, flags, times, self) {
    var r = results[q.id], blank = answers[q.id] === undefined || !isAnswered(q, answers[q.id]);
    return '<div class="card study" data-b="' + i + '"><div class="row between small mut"><span><span class="lc">question ' + (i + 1) + (flags && flags[q.id] ? " · flagged" : "") + "</span>" + (q.show ? " · " + esc(q.topic.name) : "") + "</span><span>" +
      (r ? r.got + "/" + r.marks : "0/" + q.marks) + (times && times[q.id] ? " · " + Math.round(times[q.id] / 1000) + "s" : "") + "</span></div>" +
      '<p style="font-weight:600;white-space:pre-wrap">' + q.text + "</p>" + (blank ? '<p class="mut small">Not answered.</p>' : "") +
      (r ? questionInput(q, answers[q.id], r, true, self && !blank) + feedback(r, q) : "") + "</div>";
  }
  function breakdown(qs, results, answers, flags, times, self) {
    return '<div class="stack" style="margin-top:2rem">' + qs.map(function (q, i) { return breakdownCard(q, i, results, answers, flags, times, self); }).join("") + "</div>";
  }
  // Marks for each topic of a mixed set, weakest first.
  function byTopic(qs, results) {
    if (!qs[0].show) return "";
    var rows = {};
    qs.forEach(function (q) { var t = rows[q.topic.key] = rows[q.topic.key] || { t: q.topic, got: 0, max: 0 }; t.max += q.marks; if (results[q.id]) t.got += results[q.id].got; });
    return '<div class="card strong mid" style="margin:1.5rem 0"><h2 style="font-size:1.25rem">marks by topic</h2><ul class="plist">' +
      Object.keys(rows).map(function (k) { return rows[k]; }).sort(function (a, b) { return a.got / a.max - b.got / b.max; }).map(function (x) {
        return '<li><a class="study" href="' + topicHref(x.t) + '">' + esc(x.t.name) + '</a><span class="small">' + x.got + " / " + x.max + "</span></li>";
      }).join("") + "</ul></div>";
  }
  function scoreBlock(score, max) {
    var pct = max ? Math.round((score / max) * 100) : 0;
    return '<div class="score">' + FX.ringHtml(pct) + '<p class="timer" style="font-size:clamp(3rem,12vw,6rem);margin:0"><span id="count">0</span><span class="mut" style="font-size:.4em"> / ' + max + "</span></p>" +
      '<p class="mut" id="pct">' + pct + "%</p><p class=\"sr\" role=\"status\">You scored " + score + " out of " + max + ".</p></div>";
  }
  function saveAttempt(t, mode, score, max) {
    var a = { k: t.key, mode: mode, score: score, max: max, at: Date.now() };
    S.attempts.push(a);
    if (S.attempts.length > 1000) S.attempts = S.attempts.slice(-1000);
    studied();
    return a;
  }
  function saveSet(s, mode, score, max) {
    var a = { s: s.slug, mode: mode, score: score, max: max, at: Date.now() };
    S.sets.push(a);
    if (S.sets.length > 1000) S.sets = S.sets.slice(-1000);
    studied();
    return a;
  }
  function withMeta(q, r) {
    if (q.type === "free") r.isModel = true;
    return r;
  }

  function viewQuiz(t) {
    return runQuiz({
      title: "Quiz · " + t.name, name: "quiz", h1: "quiz", qs: questionsFor(t), back: topicHref(t), backLabel: "back to topic",
      kicker: '<a href="' + topicHref(t) + '">' + esc(t.name.toLowerCase()) + "</a> · quiz",
      save: function (score, max) { return saveAttempt(t, "quiz", score, max); },
    });
  }
  // One question at a time. o.again makes a new set, without it the same questions start over.
  function runQuiz(o) {
    var qs = o.qs.map(function (q, i) { q.uid = "q-" + i; return q; });
    var html = '<span class="kicker">' + o.kicker + "</span>" + '<h1 style="font-size:clamp(2rem,5vw,3rem)">' + o.h1 + '</h1><div id="quiz"></div>';
    return {
      title: o.title,
      html: html,
      mount: function (root) {
        var box = $("#quiz", root);
        var i = 0, answers = {}, results = {}, times = {}, flags = {}, olds = {}, finished = false;
        var started = Date.now(), elapsedTimer = 0, shownQ = -1;
        function startClock() {
          clearInterval(elapsedTimer);
          var q = qs[i];
          started = Date.now() - (times[q.id] || 0);
          elapsedTimer = every(1000, function () {
            var el = $("#elapsed", box);
            if (el && !results[qs[i].id]) el.textContent = Math.floor((Date.now() - started) / 1000) + "s";
          });
        }
        function paint(focusSel) {
          var q = qs[i], r = results[q.id];
          var pct = ((i + (r ? 1 : 0)) / qs.length) * 100;
          box.innerHTML =
            '<div class="mid"><div class="row between small mut"><span class="lc">' + headline(q, i, qs.length) + '</span><span class="row" style="gap:.5rem">' +
            '<span id="elapsed" aria-label="time on this question">' + (r ? Math.round((times[q.id] || 0) / 1000) : Math.floor((Date.now() - started) / 1000)) + "s</span>" +
            '<button class="iconbtn ' + (flags[q.id] ? "flagged" : "") + '" id="flag" aria-pressed="' + !!flags[q.id] + '" aria-label="flag question">' + icon(I.flag, 16) + "</button></span></div>" +
            '<div class="progress" style="margin:.6rem 0 1.5rem"><span style="width:' + pct + '%"></span></div>' +
            '<div class="study' + (shownQ === i ? "" : " q-enter") + '"><p style="font-size:1.25rem;font-weight:600;white-space:pre-wrap" id="qtext">' + q.text + "</p>" +
            '<div id="input">' + questionInput(q, answers[q.id], r, false, true) + "</div>" + (r ? '<div aria-live="polite">' + feedback(r, q) + "</div>" : '<div aria-live="polite"></div>') + "</div>" +
            '<div class="row between" style="margin-top:1.5rem"><button class="btn ghost" id="back"' + (i === 0 ? " disabled" : "") + ">back</button>" +
            (r ? '<button class="btn accent" id="next">' + (i === qs.length - 1 ? "see score" : "next") + "</button>"
               : '<button class="btn accent" id="check"' + (isAnswered(q, answers[q.id]) ? "" : " disabled") + ">check</button>") +
            '</div><p class="mut small keys" style="margin-top:1.5rem">Keys: 1 to 4 to pick, up and down to move, enter to check or go on, left and right to switch questions. In a text box, press ctrl and enter.</p></div>';
          shownQ = i;
          bindInput($("#input", box), q, function () { return answers[q.id]; }, function (a, quiet) {
            answers[q.id] = a;
            if (quiet) { var c = $("#check", box); if (c) c.disabled = !isAnswered(q, a); }
            else { paint("[data-opt='" + a + "']"); }
          });
          if (r && r.points) bindPoints($("#input", box), r, function (points, focus) { withPoints(r, points); recordQuestion(q, r, olds[q.id]); paint(focus); });
          $("#flag", box).addEventListener("click", function () { flags[q.id] = !flags[q.id]; paint("#flag"); });
          $("#back", box).addEventListener("click", function () { if (i > 0) { i--; startClock(); paint("#qtext"); } });
          var nb = $("#next", box); if (nb) nb.addEventListener("click", next);
          var cb = $("#check", box); if (cb) cb.addEventListener("click", check);
          if (focusSel) { var f = $(focusSel, box); if (f && !f.disabled) f.focus(); else if (focusSel === "#qtext") { /* leave focus */ } }
        }
        function check() {
          var q = qs[i];
          if (results[q.id] || !isAnswered(q, answers[q.id])) return;
          times[q.id] = Date.now() - started;
          results[q.id] = withMeta(q, markOne(q, answers[q.id]));
          olds[q.id] = S.q[q.key];
          recordQuestion(q, results[q.id], olds[q.id]);
          paint(q.type === "free" ? "[data-point]" : "#next");
          if (results[q.id].correct) FX.burst($(".opt.right", box) || $("#input", box));
        }
        function next() {
          if (i < qs.length - 1) { i++; startClock(); paint(qs[i].type === "free" ? "[data-free]" : qs[i].type === "matching" ? "[data-match]" : "#qtext"); }
          else finish();
        }
        function finish() {
          finished = true;
          clearInterval(elapsedTimer);
          // an answer that was picked but never checked counts as blank
          qs.forEach(function (q) { if (!results[q.id]) delete answers[q.id]; });
          var score = 0, max = 0;
          qs.forEach(function (q) { max += q.marks; if (results[q.id]) score += results[q.id].got; });
          o.save(score, max);
          box.innerHTML = '<div><span class="kicker">' + o.name + ' finished</span>' + scoreBlock(score, max) +
            '<p class="mut small">Saved to your dashboard in this browser.</p><div class="row"><button class="btn accent" id="retry">' + (o.again ? "new set" : "retry") + '</button><a href="' + o.back + '" class="btn ghost">' + o.backLabel + "</a></div>" +
            byTopic(qs, results) + breakdown(qs, results, answers, flags, times) + "</div>";
          countUp($("#count", box), score);
          $("#retry", box).addEventListener("click", o.again ? render : function () { i = 0; answers = {}; results = {}; times = {}; flags = {}; finished = false; shownQ = -1; startClock(); paint("#qtext"); });
          window.scrollTo(0, 0);
          $("#retry", box).focus({ preventScroll: true });
          FX.celebrate($(".score", box), score, max);
        }
        listen(document, "keydown", function (e) {
          if (finished) return;
          var q = qs[i], r = results[q.id];
          var tag = e.target && e.target.tagName;
          var typing = tag === "TEXTAREA" || tag === "SELECT";
          if (typing && !(e.key === "Enter" && (e.ctrlKey || e.metaKey))) return;
          if (e.altKey || (e.ctrlKey && e.key !== "Enter") || (e.metaKey && e.key !== "Enter")) return;
          if (q.type === "mcq" && !r && /^[1-4]$/.test(e.key)) { answers[q.id] = +e.key - 1; paint("[data-opt='" + (+e.key - 1) + "']"); }
          else if (q.type === "mcq" && !r && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            var cur = typeof answers[q.id] === "number" ? answers[q.id] : -1, n = q.options.length;
            answers[q.id] = (cur + (e.key === "ArrowDown" ? 1 : n - 1) + (cur < 0 && e.key === "ArrowUp" ? 1 : 0)) % n;
            paint("[data-opt='" + answers[q.id] + "']");
          } else if (e.key === "ArrowRight" && i < qs.length - 1 && !typing) { i++; startClock(); paint("#qtext"); }
          else if (e.key === "ArrowLeft" && i > 0 && !typing) { i--; startClock(); paint("#qtext"); }
          else if (e.key === "Enter") {
            if (!typing && e.target && (e.target.tagName === "BUTTON" || e.target.tagName === "A") && !(e.target.dataset && e.target.dataset.opt !== undefined)) return; // let buttons and links act normally
            e.preventDefault();
            if (r) next(); else check();
          }
        });
        startClock();
        paint();
      },
    };
  }

  function viewPaper(t) {
    return runPaper({
      title: "Timed paper · " + t.name, name: "paper", h1: "timed paper", qs: questionsFor(t), back: topicHref(t), backLabel: "back to topic",
      kicker: '<a href="' + topicHref(t) + '">' + esc(t.name.toLowerCase()) + "</a> · timed paper",
      intro: "One minute per mark. The paper hands itself in when time runs out. The questions are written in exam style.",
      save: function (score, max) { return saveAttempt(t, "paper", score, max); },
    });
  }
  // All the questions on one page, against the clock, marked at the end.
  function runPaper(o) {
    var qs = o.qs.map(function (q, i) { q.uid = "p-" + i; return q; });
    var totalMarks = qs.reduce(function (a, q) { return a + q.marks; }, 0);
    var html =
      '<span class="kicker">' + o.kicker + "</span>" + '<h1 style="font-size:clamp(2rem,5vw,3rem)">' + o.h1 + "</h1>" +
      '<p class="mut mid">' + o.intro + '</p><div id="paper"></div>';
    return {
      title: o.title,
      html: html,
      mount: function (root) {
        var box = $("#paper", root);
        var answers = {}, done = false;
        var endAt = Date.now() + totalMarks * 60000;
        box.innerHTML =
          '<div class="mid"><div class="card strong row between" style="position:sticky;top:76px;z-index:5;margin-bottom:1.5rem"><span class="small">' + plural(totalMarks, "mark") + " · " + plural(totalMarks, "minute") + '</span><span class="timer" id="clock" style="font-size:1.8rem" role="timer" aria-label="time left">' + totalMarks + ":00</span></div>" +
          qs.map(function (q, i) {
            return '<div class="card study" style="margin-bottom:1rem" data-q="' + i + '"><p class="small mut"><span class="lc">' + headline(q, i) + '</span></p><p style="font-weight:600;white-space:pre-wrap">' + q.text + "</p><div data-input>" + questionInput(q, undefined, null, true) + "</div></div>";
          }).join("") +
          '<button class="btn accent" id="handin">hand in ' + o.name + '</button></div>';
        qs.forEach(function (q, i) {
          var el = $('[data-q="' + i + '"] [data-input]', box);
          function bind() {
            bindInput(el, q, function () { return answers[q.id]; }, function (a, quiet) {
              answers[q.id] = a;
              if (!quiet) { el.innerHTML = questionInput(q, a, null, true); bind(); var b = $("[data-opt='" + a + "']", el); if (b) b.focus(); }
            });
          }
          bind();
        });
        function tick() {
          var left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
          var c = $("#clock", box);
          if (c) { c.textContent = Math.floor(left / 60) + ":" + pad2(left % 60); c.classList.toggle("error", left < 60); }
          if (left <= 0) submit(true);
        }
        every(1000, tick);
        function submit(auto) {
          if (done) return;
          done = true;
          var results = {}, olds = {};
          var any = qs.some(function (q) { return isAnswered(q, answers[q.id]); });
          qs.forEach(function (q) {
            results[q.id] = withMeta(q, markOne(q, isAnswered(q, answers[q.id]) ? answers[q.id] : undefined));
            // a blank goes on the mistakes list too, unless the whole paper is empty
            if (any) { olds[q.id] = S.q[q.key]; recordQuestion(q, results[q.id], olds[q.id]); }
          });
          function total() { return qs.reduce(function (a, q) { return a + results[q.id].got; }, 0); }
          var score = total(), saved = o.save(score, totalMarks);
          box.innerHTML = '<div><span class="kicker">' + (auto ? "time is up. " : "") + o.name + " marked</span>" + scoreBlock(score, totalMarks) +
            '<p class="mut small">Saved to your dashboard in this browser.</p><a href="' + o.back + '" class="btn ghost" id="backlink">' + o.backLabel + '</a><div id="bytopic">' + byTopic(qs, results) + "</div>" +
            breakdown(qs, results, answers, null, null, true) + "</div>";
          // the student compares a written answer with the mark scheme and corrects the marks
          qs.forEach(function (q, i) {
            function bind() {
              var el = $('[data-b="' + i + '"]', box);
              bindPoints(el, results[q.id], function (points, focus) {
                withPoints(results[q.id], points);
                recordQuestion(q, results[q.id], olds[q.id]);
                saved.score = total(); save();
                var tmp = document.createElement("div");
                tmp.innerHTML = breakdownCard(q, i, results, answers, null, null, true);
                el.replaceWith(tmp.firstChild);
                bind();
                $('[data-b="' + i + '"] ' + focus, box).focus();
                var pct = Math.round((saved.score / totalMarks) * 100);
                stopCount();
                $("#count", box).textContent = saved.score; $("#pct", box).textContent = pct + "%"; $(".ring", box).style.setProperty("--pct", pct);
                $("#bytopic", box).innerHTML = byTopic(qs, results);
              });
            }
            bind();
          });
          countUp($("#count", box), score);
          window.scrollTo(0, 0);
          $("#backlink", box).focus({ preventScroll: true });
          FX.celebrate($(".score", box), score, totalMarks);
        }
        $("#handin", box).addEventListener("click", function () { submit(false); });
      },
    };
  }

  // ---------- ready check ----------
  function subjectLabel(s) { var n = s.name.toLowerCase(); return n.indexOf(s.programme + " ") === 0 ? n : s.programme + " " + n; }
  function topicHref(t, tail) { return "#/subjects/" + t.subject.slug + "/" + t.slug + (tail || ""); }
  function readyCard(t) {
    if (!t.prereqs.length) return "";
    var last = S.ready[t.key];
    return '<section class="card ready" aria-labelledby="ready-h"><div class="row between"><h2 id="ready-h" style="margin:0 0 .5rem;font-size:1.25rem">ready check</h2>' +
      (last ? '<span class="small mut">last time ' + last.got + "/" + last.max + " · " + dayKey(new Date(last.at)) + "</span>" : "") + "</div>" +
      '<p class="mut small">This topic assumes you already know the topics below. ' + readyCount(t) + " questions on them show whether anything needs fixing before you start.</p>" +
      '<ul class="plist">' + t.prereqs.map(function (p) {
        return '<li><a href="' + topicHref(p.t) + '"><span class="study">' + esc(p.t.name) + '</span> <span class="mut small">' + esc(subjectLabel(p.t.subject)) + "</span></a>" + statusTag(prereqStatus(p.t.key)) + "</li>";
      }).join("") + "</ul>" +
      '<a class="btn accent sm" href="' + topicHref(t, "/ready") + '">' + (last ? "check again" : "take the ready check") + "</a></section>";
  }
  function leadsCard(t) {
    var to = LEADS[t.key];
    if (!to || !to.length) return "";
    var bySubject = [];
    to.forEach(function (x) {
      var g = bySubject.filter(function (b) { return b.s === x.subject; })[0];
      if (!g) bySubject.push(g = { s: x.subject, ts: [] });
      g.ts.push(x);
    });
    return '<section class="card" aria-labelledby="leads-h" style="margin-top:2rem"><h2 id="leads-h" style="font-size:1.25rem">where this leads</h2>' +
      '<p class="mut small">' + (t.subject.programme === "dp" ? "Later topics in this course build on this one." : "These DP topics build on this one, so a gap here shows up there.") + "</p>" +
      '<div class="leads">' + bySubject.map(function (g) {
        return '<div><p class="small" style="margin:.8rem 0 .3rem"><a href="#/subjects/' + g.s.slug + '">' + esc(subjectLabel(g.s)) + "</a></p>" +
          '<div class="row" style="gap:.4rem">' + g.ts.map(function (x) { return '<a class="tag study" style="text-transform:none" href="' + topicHref(x) + '">' + esc(x.name) + "</a>"; }).join("") + "</div></div>";
      }).join("") + "</div></section>";
  }
  function readyQuestions(t) {
    var each = perPrereq(t.prereqs.length), qs = [];
    t.prereqs.forEach(function (p) {
      var pool = prereqPool(p).slice();
      for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = pool[i]; pool[i] = pool[j]; pool[j] = x; }
      pool.slice(0, each).forEach(function (i) {
        var m = p.t.mcq[i];
        qs.push({ id: p.t.key + "#" + i, from: p.t, type: "mcq", text: m.q, options: m.options, answer: m.answer, marks: 1, command: "", explanation: m.explanation });
      });
    });
    return qs;
  }
  function viewReady(t) {
    if (!t.prereqs.length) return null;
    var back = topicHref(t);
    var qs = readyQuestions(t);
    var html =
      '<span class="kicker"><a href="' + back + '">' + esc(t.name.toLowerCase()) + "</a> · ready check</span>" +
      '<h1 style="font-size:clamp(2rem,5vw,3rem)">ready check</h1>' +
      '<p class="mut mid">' + plural(qs.length, "question") + " on what <span class=\"study\">" + esc(t.name) + "</span> builds on. Answer them all, then mark. Each one tells you which earlier topic it tests.</p><div id=\"ready\"></div>";
    return {
      title: "Ready check · " + t.name,
      html: html,
      mount: function (root) {
        var box = $("#ready", root), answers = {}, done = false;
        box.innerHTML = '<div class="mid">' + qs.map(function (q, i) {
          return '<div class="card study" style="margin-bottom:1rem" data-q="' + i + '"><p class="small mut lc">question ' + (i + 1) + " of " + qs.length + " · from " + esc(q.from.name.toLowerCase()) + '</p><p style="font-weight:600;white-space:pre-wrap">' + q.text + "</p><div data-input>" + questionInput(q, undefined, null, true) + "</div></div>";
        }).join("") + '<div class="row"><button class="btn accent" id="mark" disabled>mark my answers</button><span class="small mut" id="left" aria-live="polite">' + "0 of " + qs.length + " answered</span></div></div>";
        function count() {
          var n = qs.filter(function (q) { return answers[q.id] !== undefined; }).length;
          $("#left", box).textContent = n + " of " + qs.length + " answered";
          $("#mark", box).disabled = n < qs.length;
        }
        qs.forEach(function (q, i) {
          var el = $('[data-q="' + i + '"] [data-input]', box);
          function bind() {
            bindInput(el, q, function () { return answers[q.id]; }, function (a) {
              answers[q.id] = a;
              el.innerHTML = questionInput(q, a, null, true); bind();
              var b = $("[data-opt='" + a + "']", el); if (b) b.focus();
              count();
            });
          }
          bind();
        });
        $("#mark", box).addEventListener("click", function () {
          if (done) return;
          done = true;
          var results = {}, got = 0, per = {};
          qs.forEach(function (q) {
            var r = markOne(q, answers[q.id]);
            results[q.id] = r; got += r.got;
            var k = q.from.key;
            per[k] = per[k] || [0, 0];
            per[k][0] += r.got; per[k][1] += 1;
          });
          S.ready[t.key] = { at: Date.now(), got: got, max: qs.length, per: per };
          studied();
          var gaps = t.prereqs.filter(function (p) { return per[p.t.key] && per[p.t.key][0] < per[p.t.key][1]; });
          box.innerHTML = '<div><span class="kicker">ready check marked</span>' + scoreBlock(got, qs.length) +
            '<div class="card strong mid" style="margin:1.5rem 0"><h2 style="font-size:1.25rem">' + (gaps.length ? "fix these first" : "you are ready for this topic") + "</h2>" +
            '<ul class="plist">' + t.prereqs.map(function (p) {
              var v = per[p.t.key];
              return '<li><a href="' + topicHref(p.t) + '"><span class="study">' + esc(p.t.name) + '</span> <span class="mut small">' + v[0] + " of " + v[1] + " right</span></a>" + statusTag({ ok: v[0] === v[1] }) + "</li>";
            }).join("") + "</ul>" +
            '<p class="small mut" style="margin:1rem 0 0">' + (gaps.length ? "Read the notes for " + (gaps.length === 1 ? "that topic" : "those topics") + ", take its quiz, then come back and check again." : "Nothing earlier is holding you back. Go straight to the notes.") + "</p></div>" +
            '<div class="row"><a href="' + back + '" class="btn" id="backlink">back to topic</a><a href="#/bridge" class="btn ghost">your bridge plan</a></div>' +
            breakdown(qs, results, answers) + "</div>";
          countUp($("#count", box), got);
          window.scrollTo(0, 0);
          $("#backlink", box).focus({ preventScroll: true });
          FX.celebrate($(".score", box), got, qs.length);
        });
      },
    };
  }

  // ---------- bridge plan: every earlier topic your DP subjects build on, gaps first ----------
  function viewBridge() {
    var dpSubjects = SUBJECTS.filter(function (s) { return s.programme === "dp"; });
    var html =
      '<h1>bridge to dp</h1>' +
      '<p class="lead mid">Pick the DP subjects you are taking. This page lists the Pre-DP and MYP topics those courses take for granted, shows which ones you have proved you know, and puts the gaps at the top.</p>' +
      '<section class="card" style="margin:1.5rem 0 2.5rem" aria-labelledby="pick-h"><h2 id="pick-h" style="font-size:1.25rem">your dp subjects</h2><div id="pick">' +
      dpSubjects.map(function (s) { return s.group; }).filter(function (g, i, a) { return a.indexOf(g) === i; }).map(function (g) {
        return '<div class="pickgroup" role="group" aria-label="' + esc(g) + '"><span class="mut small">' + esc(g.toLowerCase()) + '</span><div class="row">' +
          dpSubjects.filter(function (s) { return s.group === g; }).map(function (s) { return '<button type="button" class="chip" data-s="' + s.slug + '" aria-pressed="false">' + esc(s.name.toLowerCase()) + "</button>"; }).join("") + "</div></div>";
      }).join("") +
      '</div></section><div id="plan" aria-live="polite"></div>';
    return {
      title: "Bridge to DP",
      html: html,
      mount: function (root) {
        function readyLists(s) {
          function list(topics) {
            return '<ul class="plist">' + topics.map(function (t) {
              var r = S.ready[t.key];
              var right = !t.prereqs.length ? '<span class="small mut">starting point</span>'
                : (r ? '<span class="small mut">' + r.got + "/" + r.max + "</span>" + statusTag({ ok: r.got === r.max }) : '<span class="tag">not taken</span>') +
                  '<a class="btn sm ghost" href="' + topicHref(t, "/ready") + '">' + (r ? "again" : "check") + "</a>";
              return '<li><a href="' + topicHref(t) + '" class="study">' + esc(t.name) + '</a><span class="row" style="gap:.5rem">' + right + "</span></li>";
            }).join("") + "</ul>";
          }
          var groups = FX.grouped(s.slug, s.topics);
          if (groups.length < 2) return list(s.topics);
          return '<div class="faq units">' + groups.map(function (g) {
            var taken = g.topics.filter(function (x) { return S.ready[x.t.key]; }).length;
            return "<details><summary><span>" + esc(g.heading.toLowerCase()) + ' <span class="small mut">' + taken + " of " + g.topics.length + " taken</span></span></summary>" +
              list(g.topics.map(function (x) { return x.t; })) + "</details>";
          }).join("") + "</div>";
        }
        function paint() {
          $$("[data-s]", root).forEach(function (b) { b.setAttribute("aria-pressed", String(S.profile.dp.indexOf(b.dataset.s) >= 0)); });
          var chosen = S.profile.dp.map(function (k) { return BY_SLUG[k]; }).filter(Boolean);
          var out = $("#plan", root);
          if (!chosen.length) { out.innerHTML = '<p class="mut">Pick at least one subject to see your plan.</p>'; return; }
          // earlier topics outside the DP, with the DP topics that use them
          var rows = [], byKey = {};
          chosen.forEach(function (s) {
            s.topics.forEach(function (t) {
              t.prereqs.forEach(function (p) {
                if (p.t.subject.programme === "dp") return;
                var r = byKey[p.t.key];
                if (!r) { r = byKey[p.t.key] = { t: p.t, uses: [] }; rows.push(r); }
                if (r.uses.indexOf(t) < 0) r.uses.push(t);
              });
            });
          });
          rows.forEach(function (r) { r.st = prereqStatus(r.t.key); r.rank = !r.st ? 1 : r.st.ok ? 2 : 0; });
          rows.sort(function (a, b) { return a.rank - b.rank || b.uses.length - a.uses.length || a.t.name.localeCompare(b.t.name); });
          var gaps = rows.filter(function (r) { return r.rank === 0; }).length, secure = rows.filter(function (r) { return r.rank === 2; }).length;
          out.innerHTML =
            '<div class="stats" style="margin-bottom:2.5rem"><div><b>' + rows.length + '</b><span class="mut">earlier topics</span></div><div><b>' + gaps + '</b><span class="mut">need work</span></div>' +
            "<div><b>" + (rows.length - gaps - secure) + '</b><span class="mut">not checked yet</span></div><div><b>' + secure + '</b><span class="mut">secure</span></div></div>' +
            '<section class="section" aria-labelledby="plan-h"><h2 id="plan-h">your plan, in order</h2><p class="mut small mid">Gaps first, then what you have not checked, starting with the topics the most DP topics depend on. A topic counts as secure when its last quiz or paper was 75% or more, or when you got every question on it right in a ready check.</p>' +
            (rows.length ? rows.map(function (r, i) {
              return '<div class="index-row bridge-row"><span class="no">' + indexNo(i) + '</span><span><a class="name study" style="text-transform:none" href="' + topicHref(r.t) + '">' + esc(r.t.name) + "</a>" +
                '<span class="mut small" style="display:block">' + esc(subjectLabel(r.t.subject)) + " · used by " + plural(r.uses.length, "dp topic") + ": " +
                r.uses.slice(0, 3).map(function (u) { return esc(u.name); }).join(", ") + (r.uses.length > 3 ? " and " + (r.uses.length - 3) + " more" : "") + "</span></span>" +
                '<span class="row" style="gap:.5rem;justify-content:flex-end">' + statusTag(r.st) + '<a class="btn sm ghost" href="' + topicHref(r.t, "/quiz") + '">quiz</a></span></div>';
            }).join("") : '<p class="mut">These subjects build only on topics inside the DP course itself. Use the ready check on each topic below.</p>') + "</section>" +
            '<section class="section" aria-labelledby="checks-h"><h2 id="checks-h">ready checks by topic</h2>' +
            chosen.map(function (s) {
              return '<div class="card" style="margin-bottom:1rem"><h3><a href="#/subjects/' + s.slug + '">' + esc(s.name.toLowerCase()) + "</a></h3>" +
                readyLists(s) + "</div>";
            }).join("") + "</section>";
        }
        $$("[data-s]", root).forEach(function (b) {
          b.addEventListener("click", function () {
            var k = b.dataset.s, at = S.profile.dp.indexOf(k);
            if (at >= 0) S.profile.dp.splice(at, 1); else S.profile.dp.push(k);
            save(); paint();
          });
        });
        paint();
      },
    };
  }

  // ---------- practice sets and mock exams ----------
  function allQuestions(s, slugs) {
    var out = [];
    s.topics.forEach(function (t) {
      if (!slugs.length || slugs.indexOf(t.slug) >= 0) questionsFor(t).forEach(function (q) { q.id = q.key; q.show = true; out.push(q); });
    });
    return out;
  }
  function subjectOptions(current) {
    return PROGRAMMES.map(function (p) {
      return '<optgroup label="' + p + '">' + SUBJECTS.filter(function (s) { return s.programme === p; }).map(function (s) {
        return '<option value="' + s.slug + '"' + (s.slug === current ? " selected" : "") + ">" + esc(subjectLabel(s)) + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
  }
  function choice(name, legend, options, value) {
    return '<fieldset class="plain"><legend class="label">' + legend + '</legend><div class="row" style="gap:.5rem">' + options.map(function (o) {
      return '<label class="chip check"><input type="radio" name="' + name + '" value="' + o[0] + '"' + (o[0] === value ? " checked" : "") + ">" + o[1] + "</label>";
    }).join("") + "</div></fieldset>";
  }
  function mistakeKeys() { return Object.keys(S.q).filter(function (k) { return P.isMistake(S.q[k]) && findTopic(k.split("#")[0]); }).sort(function (a, b) { return S.q[a].at - S.q[b].at; }); }
  function firstSubject() {
    return S.profile.dp.filter(function (k) { return programme() === "dp" && BY_SLUG[k]; })[0] || SUBJECTS.filter(function (s) { return s.programme === programme(); })[0].slug;
  }
  function viewPractice(query) {
    var s = BY_SLUG[query.s] || BY_SLUG[firstSubject()];
    var on = (query.t || "").split(",").filter(function (x) { return s.bySlug[x]; });
    // a topic asked for by name stays, also when it is an HL one
    var level = on.some(function (x) { return L.isHl(s.bySlug[x].name); }) ? "HL" : L.asLevel(query.level) || S.profile.levels[s.slug] || "HL";
    var pick = L.hasLevels(s.slug) && !L.levelPair(s.slug) && s.topics.some(function (t) { return L.isHl(t.name); });
    var topics = L.atLevel(s.slug, s.topics, level), groups = FX.grouped(s.slug, topics), many = mistakeKeys().length;
    var set = { mode: query.mode === "mock" ? "mock" : "practice", kind: "both", which: "any", size: { practice: 20, mock: 40 } };
    var html =
      "<h1>practice</h1>" +
      '<p class="lead mid">Mix questions from as many topics as you like. Take them one at a time with the answer after each, or sit them as a timed mock exam.</p>' +
      '<p class="small mut"><a href="#/mistakes">Your mistakes list</a> has ' + plural(many, "question") + ' on it. For long answers, try the <a href="#/written">exam-style questions</a>.</p>' +
      '<form class="setup" id="setup"><div class="card"><label for="subject">subject</label><select id="subject">' + subjectOptions(s.slug) + "</select>" +
      (pick ? '<div class="caps-row" style="margin-top:1rem">' + choice("level", "your level", [["SL", "SL"], ["HL", "HL"]], level) + "</div>" : "") +
      '<fieldset class="plain" style="margin-top:1rem"><legend class="label">topics</legend><p class="mut small"><span id="picked"></span> <button type="button" class="linkbtn" id="clear">clear</button></p>' +
      groups.map(function (g, i) {
        return '<div style="margin-bottom:1rem">' + (g.heading ? '<p class="row" style="gap:.7rem;margin:0 0 .5rem"><strong class="lc">' + esc(g.heading) + '</strong><button type="button" class="linkbtn small" data-group="' + i + '"></button></p>' : "") +
          '<div class="row" style="gap:.5rem">' + g.topics.map(function (x) {
            return '<label class="chip check study"><input type="checkbox" name="t" value="' + x.t.slug + '"' + (on.indexOf(x.t.slug) >= 0 ? " checked" : "") + ">" + esc(x.label) + "</label>";
          }).join("") + "</div></div>";
      }).join("") + '</fieldset></div><div class="card" id="options"></div></form>';
    return {
      title: "Practice",
      html: html,
      mount: function (root) {
        var form = $("#setup", root), opts = $("#options", root), pool = allQuestions(s, topics.map(function (t) { return t.slug; }));
        function chosen() { return $$("[name=t]:checked", form).map(function (c) { return c.value; }); }
        function paintOptions() {
          var mock = set.mode === "mock";
          opts.innerHTML = choice("mode", "how", [["practice", "one at a time"], ["mock", "timed mock exam"]], set.mode) +
            choice("kind", "kind of question", P.KINDS, set.kind) + (mock ? "" : choice("which", "which ones", P.WHICH, set.which)) +
            choice("marks", "length", (mock ? P.MOCK_LENGTHS : P.LENGTHS).map(function (n) { return [n, n + (mock ? " minutes" : " marks")]; }), set.size[set.mode]) +
            '<p class="mut small" role="status" id="fits"></p><button class="btn accent" id="go">' + (mock ? "start the mock exam" : "start practising") + "</button>";
          count();
        }
        function count() {
          var slugs = chosen(), marks = 0;
          var fit = pool.filter(function (q) { return (!slugs.length || slugs.indexOf(q.topic.slug) >= 0) && P.ofKind(q.type, set.kind) && (set.mode === "mock" || P.ofWhich(S.q[q.key], set.which)); });
          fit.forEach(function (q) { marks += q.marks; });
          $("#fits", opts).textContent = !fit.length ? "No questions fit these choices." : marks < set.size[set.mode] ? "Only " + marks + " marks fit these choices, so the set will be shorter." : fit.length + " questions fit. You get a fresh mix each time.";
          $("#go", opts).disabled = !fit.length;
          $("#picked", form).textContent = slugs.length ? slugs.length + " picked." : "Pick some, or leave them all empty to use every topic.";
          $("#clear", form).hidden = !slugs.length;
          $$("[data-group]", form).forEach(function (b) {
            var g = groups[+b.dataset.group], all = g.topics.every(function (x) { return slugs.indexOf(x.t.slug) >= 0; });
            b.textContent = (all ? "clear" : "pick") + " all of " + g.heading.toLowerCase();
            b.dataset.all = all ? "1" : "";
          });
        }
        $("#subject", form).addEventListener("change", function () { go("practice", { s: this.value, mode: set.mode === "mock" ? "mock" : "" }); });
        $("#clear", form).addEventListener("click", function () { $$("[name=t]", form).forEach(function (c) { c.checked = false; }); count(); $("[name=t]", form).focus(); });
        $$("[data-group]", form).forEach(function (b) {
          b.addEventListener("click", function () {
            groups[+b.dataset.group].topics.forEach(function (x) { $('[name=t][value="' + x.t.slug + '"]', form).checked = !b.dataset.all; });
            count();
          });
        });
        form.addEventListener("change", function (e) {
          var n = e.target.name, v = e.target.value;
          if (n === "level") return go("practice", { s: s.slug, level: v, t: chosen().filter(function (x) { return v === "HL" || !L.isHl(s.bySlug[x].name); }).join(","), mode: set.mode === "mock" ? "mock" : "" });
          if (n === "t") return count();
          if (n === "marks") set.size[set.mode] = +v;
          else if (n === "mode" || n === "kind" || n === "which") set[n] = v;
          else return;
          if (n === "mode") { paintOptions(); $('[name=mode][value="' + v + '"]', opts).focus(); } else count();
        });
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          go("practice/run", { s: s.slug, level: pick ? level : "", t: chosen().join(","), mode: set.mode, kind: set.kind, which: set.which, marks: set.size[set.mode] });
        });
        paintOptions();
      },
    };
  }
  function viewRun(query) {
    var s = BY_SLUG[query.s];
    if (!s) return null;
    var slugs = (query.t || "").split(",").filter(function (x) { return s.bySlug[x]; });
    var mock = query.mode === "mock", sizes = mock ? P.MOCK_LENGTHS : P.LENGTHS;
    function known(list, v, other) { return list.some(function (x) { return x[0] === v; }) ? v : other; }
    var kind = known(P.KINDS, query.kind, "both"), which = mock ? "any" : known(P.WHICH, query.which, "any");
    var marks = sizes.indexOf(+query.marks) >= 0 ? +query.marks : mock ? 40 : 20;
    var stats = {};
    var level = L.asLevel(query.level), pool = allQuestions(s, slugs).filter(function (q) { stats[q.id] = S.q[q.key]; return L.atLevel(s.slug, [q.topic], level).length && P.ofKind(q.type, kind) && P.ofWhich(S.q[q.key], which); });
    var qs = P.pickQuestions(pool.map(function (q) { return { id: q.id, topic: q.topic.key, type: q.type, marks: q.marks, q: q }; }), stats, marks).map(function (x) { return x.q; });
    var back = href("practice", { s: s.slug, level: L.asLevel(query.level), t: slugs.join(","), mode: mock ? "mock" : "" });
    var kicker = '<a href="' + esc(back) + '">practice</a> · ' + esc(subjectLabel(s));
    if (!qs.length) return { title: "Practice", html: '<span class="kicker">' + kicker + '</span><h1>practice</h1><p class="mut">No questions fit those choices. <a href="' + esc(back) + '">Change the set</a>.</p>' };
    var total = qs.reduce(function (a, q) { return a + q.marks; }, 0);
    var o = { title: mock ? "Mock exam" : "Practice", name: mock ? "mock exam" : "practice", h1: mock ? "mock exam" : "practice", qs: qs, back: esc(back), backLabel: "change the set", kicker: kicker, again: true,
      intro: total + " marks in " + total + " minutes. It hands itself in when time runs out. The questions were written for this site and are not from a real paper.",
      save: function (score, max) { return saveSet(s, mock ? "mock" : "practice", score, max); } };
    return mock ? runPaper(o) : runQuiz(o);
  }

  // ---------- mistakes ----------
  var ROUND = 15; // questions in one go, the rest wait for the next round
  function viewMistakes(query) {
    var groups = [];
    mistakeKeys().forEach(function (k) {
      var at = k.split("#"), t = findTopic(at[0]), q = questionsFor(t).filter(function (x) { return x.id === at[1]; })[0];
      if (!q) return;
      q.id = q.key; q.show = true;
      var g = groups.filter(function (x) { return x.s === t.subject; })[0];
      if (!g) groups.push(g = { s: t.subject, qs: [] });
      g.qs.push(q);
    });
    var run = groups.filter(function (g) { return g.s.slug === query.s; })[0];
    if (run) return runQuiz({
      title: "Your mistakes", name: "practice", h1: "try them again", qs: run.qs.slice(0, ROUND), back: "#/mistakes", backLabel: "your mistakes", again: true,
      kicker: '<a href="#/mistakes">your mistakes</a> · ' + esc(subjectLabel(run.s)),
      save: function (score, max) { return saveSet(run.s, "mistakes", score, max); },
    });
    return {
      title: "Your mistakes",
      html: '<h1>your mistakes</h1><p class="lead mid">Every question you lose marks on lands here. It leaves the list once you get full marks on it twice in a row.</p>' +
        (groups.length ? "" : '<p class="mut">' + (query.s ? "Nothing left in that subject." : "The list is empty.") + ' Take a quiz or a practice set, and anything you miss shows up here.</p><a class="btn accent" href="#/practice">practise</a>') +
        groups.map(function (g) {
          var n = g.qs.length;
          return '<section class="card" style="margin-bottom:1.5rem" aria-labelledby="m-' + g.s.slug + '"><div class="row between"><h2 id="m-' + g.s.slug + '" style="margin:0;font-size:1.25rem">' + esc(subjectLabel(g.s)) + ": " + n + "</h2>" +
            '<a class="btn accent sm" href="#/mistakes?s=' + g.s.slug + '">try ' + (n > ROUND ? ROUND + " of them" : n === 1 ? "it" : "them") + ' again</a></div><ul class="plist">' + g.qs.map(function (q) {
              var x = S.q[q.key];
              return '<li><span class="study" style="flex:1 1 18rem;min-width:0">' + q.text + '<a class="mut small" style="display:block" href="' + topicHref(q.topic) + '">' + esc(q.topic.name) + '</a></span><span class="tag">' +
                (x.streak ? "right once, " + (P.RIGHT_TWICE - x.streak) + " to go" : x.got + " of " + x.max) + "</span></li>";
            }).join("") + "</ul></section>";
        }).join(""),
    };
  }

  // ---------- today's revision, the learning loop and exam-style questions ----------
  // The pages themselves are shared, see src/lib/session-ui.ts and written-ui.ts. Here they get their questions and save to S.
  var NOT_KEPT = "This browser is blocking saved data, so this result is not kept.";
  function levelOf(s) { return L.asLevel(S.profile.levels[s.slug]); }
  function seenOf(t) {
    var out = {};
    questionsFor(t).forEach(function (q) { if (S.q[q.key]) out[q.key] = S.q[q.key]; });
    return out;
  }
  // The notes and questions of a topic for one level, each question with the note it belongs to.
  function lesson(t) {
    var level = levelOf(t.subject), at = [], notes = [];
    t.notes.forEach(function (n, i) { at[i] = T.forLevel(n, level) ? notes.push(n) - 1 : -1; });
    var qs = questionsFor(t).filter(function (q) { return T.forLevel(q.text, level); });
    qs.forEach(function (q) {
      var from = q.id[0] === "f" ? t.free[+q.id.slice(1)] : t.mcq[+q.id.slice(1)], n = q.type !== "matching" && from ? from.note : -1;
      q.note = n >= 0 ? at[n] : -1;
    });
    return { notes: notes, qs: qs };
  }
  function sessionItem(q, notes, step) {
    return { kind: "q", step: step, topic: q.topic.name, href: topicHref(q.topic), id: q.key, type: q.type, text: q.text, marks: q.marks, command: q.command,
      options: q.type === "matching" ? { left: q.left, right: q.right } : q.options || [], note: notes[q.note] };
  }
  function readItem(t, notes, step) { return { kind: "read", step: step, topic: t.name, href: topicHref(t), notes: notes }; }
  function partsOf(x) { return T.lessonParts(x.notes, x.qs.map(function (q) { return { id: q.key, type: q.type, text: "", note: q.note }; })); }
  function byKey(qs, k) { return qs.filter(function (q) { return q.key === k; })[0]; }
  function questionBy(key) { return byKey(questionsFor(findTopic(key.split("#")[0])), key); }

  function startSession(root, items, o, finish) {
    var before = {}; // what was saved before this session, so correcting the marks doesn't count twice
    function mark(sent) {
      var q = questionBy(sent.id), r = withMeta(q, markOne(q, sent.answer));
      if (q.type !== "free") r.answer = q.answer;
      if (sent.self && r.points) withPoints(r, r.points.map(function (p, i) { return { point: p.point, hit: sent.self.indexOf(i) >= 0 }; }));
      return r;
    }
    onCleanup(FX.mountSession($("#session", root), {
      items: items, again: o.again, back: o.back, more: o.more, saves: storageOk, notSaved: NOT_KEPT,
    }, {
      mark: function (sent, how) {
        var q = questionBy(sent.id), r = mark(sent);
        if (!how || !how.dry) {
          if (!how || !how.redo) before[q.key] = S.q[q.key];
          recordQuestion(q, r, before[q.key]);
          studied();
          if (storageOk) r.days = T.gapDays(S.q[q.key].streak);
        }
        return Promise.resolve(r);
      },
      rate: function (key, rating) {
        var nx = sm2(S.cards[key] || { ef: 2.5, iv: 0, rep: 0 }, RATING_QUALITY[rating]);
        nx.next = Date.now() + nx.iv * DAY_MS;
        S.cards[key] = nx;
        studied();
        return Promise.resolve(nx.iv);
      },
      finish: function (sent) {
        finish(sent.map(function (x) { return { q: questionBy(x.id), r: mark(x) }; }));
        return Promise.resolve(storageOk);
      },
      again: render,
    }));
  }
  function sums(list) { return list.reduce(function (a, x) { return [a[0] + x.r.got, a[1] + x.r.marks]; }, [0, 0]); }

  // Your subjects: the ones you picked, then the ones in your plan, then the ones you have practised.
  function ownSubjects() {
    if (programme() === "sat") return SUBJECTS.filter(function (s) { return s.programme === "sat"; }).map(function (s) { return s.slug; });
    if (programme() === "dp" && S.profile.dp.length) return S.profile.dp;
    if (S.plan) return S.plan.subjects;
    var out = [];
    Object.keys(S.q).forEach(function (k) { var s = k.split("/")[0]; if (BY_SLUG[s] && out.indexOf(s) < 0) out.push(s); });
    return out;
  }
  function doneToday() { return S.sets.some(function (a) { return a.mode === "daily" && dayKey(new Date(a.at)) === dayKey(); }); }
  function todayCard() {
    var over = doneToday();
    return '<section class="card strong today-card" aria-labelledby="today-h"><div><h2 id="today-h">' + (over ? "today\u2019s set is done" : "today\u2019s revision") + '</h2><p class="mut" style="margin:0">' +
      (over ? "Come back tomorrow, or do another set now." : "20 minutes, picked for you: flashcards that are due, questions you missed, weak topics and a little something new.") +
      '</p></div><a class="btn ' + (over ? "ghost" : "accent big") + '" href="#/today">' + (over ? "do another set" : "start today\u2019s revision") + "</a></section>";
  }
  function todayItems(slugs) {
    var now = Date.now(), today = dayKey(), seen = {}, questions = [], left = {}, plan = {};
    slugs.forEach(function (k) {
      var days = S.plan && S.plan.subjects.indexOf(k) >= 0 ? P.daysBetween(today, S.plan.exam) : -1;
      left[k] = days >= 0 ? days : null;
      BY_SLUG[k].topics.forEach(function (t) {
        lesson(t).qs.forEach(function (q) { questions.push({ id: q.key, topic: t.key, type: q.type, marks: q.marks }); if (S.q[q.key]) seen[q.key] = S.q[q.key]; });
      });
    });
    var cards = Object.keys(S.cards).filter(function (k) { var t = findTopic(k.split("#")[0]); return S.cards[k].next <= now && t && slugs.indexOf(t.subject.slug) >= 0 && t.cards[+k.split("#")[1]]; })
      .sort(function (a, b) { return S.cards[a].next - S.cards[b].next; });
    var set = T.buildToday({ cards: cards, questions: questions, seen: seen, topics: planTopics(slugs), daysLeft: left, now: now, day: P.daysBetween("2020-01-01", today) });
    var items = set.cards.map(function (k) {
      var p = k.split("#"), t = findTopic(p[0]), c = t.cards[+p[1]];
      return { kind: "card", step: "flashcards", topic: t.name, href: topicHref(t), id: k, front: c[0], back: c[1] };
    });
    [[set.back, "back again"], [set.weak, "weak topics"]].forEach(function (g) {
      g[0].forEach(function (k) { var x = lesson(findTopic(k.split("#")[0])); items.push(sessionItem(byKey(x.qs, k), x.notes, g[1])); });
    });
    if (set.fresh) {
      var t = findTopic(set.fresh), x = lesson(t), part = T.nextPart(partsOf(x).parts, seen);
      if (part) {
        items.push(readItem(t, part.notes.map(function (i) { return x.notes[i]; }), "something new"));
        part.questions.filter(function (k) { return !seen[k]; }).slice(0, 4).forEach(function (k) { items.push(sessionItem(byKey(x.qs, k), x.notes, "something new")); });
      }
    }
    return { items: items, minutes: set.minutes };
  }
  function examTopics(s) { return L.atLevel(s.slug, s.topics, S.profile.levels[s.slug]).filter(function (t) { return t.exam; }); }
  function viewToday(query) {
    var slugs = BY_SLUG[query.s] ? [query.s] : ownSubjects();
    if (!slugs.length) return {
      title: "Today\u2019s revision",
      html: '<h1>today\u2019s revision</h1><p class="lead mid">Tell us your subjects and you get a mix from all of them. Or start with one now.</p><a class="btn accent" href="#/' + (programme() === "dp" ? 'profile">add my subjects' : 'planner">make a study plan') + '</a><div style="margin-top:2rem">' +
        SUBJECTS.filter(function (s) { return s.programme === programme(); }).map(function (s) { return '<a href="#/today?s=' + s.slug + '" class="index-row compact"><span>' + esc(subjectLabel(s)) + '</span><span class="small mut">start</span></a>'; }).join("") + "</div>",
    };
    var x = todayItems(slugs), exams = [];
    slugs.forEach(function (k) { exams = exams.concat(examTopics(BY_SLUG[k])); });
    var open = exams.filter(function (t) { return !S.q[t.key + "#exam"]; });
    if (open.length) exams = open;
    var idea = exams[Math.floor(Math.random() * exams.length)];
    if (!x.items.length) return {
      title: "Today\u2019s revision",
      html: '<h1>today\u2019s revision</h1><p class="lead mid">Nothing is due today, and you have been through the questions on every topic. Try a mock exam or write a full answer.</p><div class="row"><a class="btn accent" href="#/practice?mode=mock">mock exam</a><a class="btn ghost" href="#/written">exam-style questions</a></div>',
    };
    return {
      title: "Today\u2019s revision",
      html: '<h1 class="s-h1">today\u2019s revision</h1><p class="mut">About ' + x.minutes + ' minutes, picked for you. Every answer is saved as you go, so you can stop at any time.</p><div id="session" class="session-box"></div>',
      mount: function (root) {
        startSession(root, x.items, {
          again: "another set", back: { name: "to my dashboard", href: "#/dashboard" },
          more: idea ? '<div class="card" style="margin-top:1.5rem"><h3 class="h3">got more time?</h3><p>Write one full answer: <a class="study" href="' + topicHref(idea, "/written") + '">' + esc(idea.exam.title) + "</a>, " + FX.writtenTotal(idea.exam.parts) + " marks.</p></div>" : "",
        }, function (list) {
          slugs.forEach(function (k) {
            var mine = list.filter(function (r) { return r.q.topic.subject.slug === k; }), n = sums(mine);
            if (mine.length) saveSet(BY_SLUG[k], "daily", n[0], n[1]);
          });
        });
      },
    };
  }

  function dueIn(t) {
    var seen = seenOf(t), now = Date.now(), keys = Object.keys(seen), later = keys.filter(function (k) { return !T.isDue(seen[k], now); }).map(function (k) { return T.comesBack(seen[k]); });
    return {
      due: keys.filter(function (k) { return T.isDue(seen[k], now); }).sort(function (a, b) { return T.comesBack(seen[a]) - T.comesBack(seen[b]); }),
      tried: keys.length, next: later.length ? dayKey(new Date(Math.min.apply(null, later))) : "",
    };
  }
  function learnCard(t, base) {
    var b = dueIn(t), n = b.due.length;
    return '<section class="card strong learn" aria-labelledby="learn-h"><div><h2 id="learn-h">learn it so it stays</h2><ol class="loop">' +
      T.LOOP.map(function (x) { return "<li><b>" + x[0] + '</b><span class="mut small">' + x[1] + "</span></li>"; }).join("") + "</ol>" +
      (b.next && !n ? '<p class="small mut" style="margin:1rem 0 0">Next questions come back on ' + P.dayName(b.next) + ".</p>" : "") + '</div><div class="row">' +
      (n ? '<a class="btn accent" href="' + base + '/learn?due=1">answer the ' + (n === 1 ? "one that is" : n + " that are") + " back</a>" : "") +
      '<a class="btn ' + (n ? "ghost" : "accent") + '" href="' + base + '/learn">' + (b.tried ? "go through it again" : "start learning") + "</a></div></section>";
  }
  var FREE_IN_LESSON = 2;
  function viewLearn(t, due) {
    var x = lesson(t), items = [], back = topicHref(t);
    function add(k, step) { var q = byKey(x.qs, k); if (q) items.push(sessionItem(q, x.notes, step)); }
    if (due) dueIn(t).due.forEach(function (k) { add(k, "back again"); });
    else {
      var l = partsOf(x);
      l.parts.forEach(function (p, i) {
        var step = l.parts.length > 1 ? "part " + (i + 1) : "read and answer";
        items.push(readItem(t, p.notes.map(function (n) { return x.notes[n]; }), step));
        p.questions.forEach(function (k) { add(k, step); });
      });
      l.last.filter(function (k) { return /#match$/.test(k); }).concat(l.last.filter(function (k) { return /#f\d+$/.test(k); }).slice(0, FREE_IN_LESSON)).forEach(function (k) { add(k, "in your own words"); });
    }
    var head = '<span class="kicker"><a href="' + back + '">' + esc(t.name.toLowerCase()) + '</a></span><h1 class="s-h1">' + (due ? "back again" : "learn it") + "</h1>";
    if (!items.length) return { title: "Learn", html: head + '<p class="mut">Nothing on this topic is due right now. <a href="' + back + '">Back to the topic</a>.</p>' };
    return {
      title: "Learn", html: head + '<div id="session" class="session-box"></div>',
      mount: function (root) {
        startSession(root, items, { again: due ? "check for more" : "go through it again", back: { name: "back to topic", href: back } }, function (list) { var n = sums(list); saveAttempt(t, "learn", n[0], n[1]); });
      },
    };
  }

  function viewWritten(t) {
    var q = t.exam, key = t.key + "#exam", back = topicHref(t), total = FX.writtenTotal(q.parts), last = S.q[key];
    return {
      title: "Exam-style question",
      html: '<span class="kicker"><a href="' + href("written", { subject: t.subject.slug }) + '">exam-style questions</a> · <a href="' + back + '">' + esc(t.name.toLowerCase()) + '</a></span><h1 class="s-h1 study">' + esc(q.title) + "</h1>" +
        '<p class="mut mid">' + total + " marks, about " + FX.writtenMinutes(total) + " minutes. We wrote this question, it is not from a real paper." + (last ? " Last time you gave yourself " + last.got + " of " + last.max + "." : "") + '</p><div id="session" class="session-box"></div>',
      mount: function (root) {
        var set = null;
        onCleanup(FX.mountWritten($("#session", root), { key: key, question: FX.drawnWritten(q), back: { name: "back to topic", href: back }, saves: storageOk, notSaved: NOT_KEPT }, {
          save: function (ticks, redo) {
            var got = FX.writtenMarks(q.parts, ticks).reduce(function (a, b) { return a + b; }, 0), old = S.q[key], again = redo && set;
            // long answers rarely get every mark, so they stay off the mistakes list
            S.q[key] = { got: got, max: total, tries: (old ? old.tries : 0) + (again ? 0 : 1), streak: got === total ? 1 : 0, missed: false, at: Date.now() };
            if (again) { set.score = got; save(); } else set = saveSet(t.subject, "written", got, total);
            return Promise.resolve(storageOk);
          },
        }));
      },
    };
  }
  // First the subjects, then the questions of the one that was picked. All of them on one page would be hundreds of rows.
  function viewWrittenList(picked) {
    var intro = '<p class="lead mid">Write a full answer, then go through the mark scheme point by point and see what an examiner would have looked for. We wrote every question ourselves. None are from real papers.</p>';
    var s = picked && BY_SLUG[picked];
    if (picked) {
      if (!s || !examTopics(s).length) return null;
      return {
        title: "Exam-style questions",
        html: '<span class="kicker"><a href="#/written">exam-style questions</a></span><h1>' + esc(subjectLabel(s)) + "</h1>" + intro +
          '<section class="year" aria-label="questions">' + examTopics(s).map(function (t) {
            var r = S.q[t.key + "#exam"], total = FX.writtenTotal(t.exam.parts);
            return '<a href="' + topicHref(t, "/written") + '" class="index-row compact"><span><span class="study">' + esc(t.exam.title) + '</span><span class="small mut study" style="display:block">' + esc(L.plainName(t.name)) + (L.isHl(t.name) ? '<span class="hl" title="higher level only">HL</span>' : "") + '</span></span><span class="small mut">' + (r ? r.got + " of " + total : total + " marks") + "</span></a>";
          }).join("") + "</section>",
      };
    }
    var own = ownSubjects(), groups = SUBJECTS.map(function (x) { return { s: x, list: examTopics(x) }; }).filter(function (g) { return g.list.length; });
    var mine = groups.filter(function (g) { return own.indexOf(g.s.slug) >= 0; }), rest = groups.filter(function (g) { return own.indexOf(g.s.slug) < 0; });
    return {
      title: "Exam-style questions",
      html: "<h1>exam-style questions</h1>" + intro +
        [["w-own", "your subjects", mine], ["w-rest", mine.length ? "other subjects" : "pick a subject", rest]].filter(function (x) { return x[2].length; }).map(function (x) {
          return '<section class="year" aria-labelledby="' + x[0] + '"><h2 id="' + x[0] + '">' + x[1] + "</h2>" + x[2].map(function (g) {
            var done = g.list.filter(function (t) { return S.q[t.key + "#exam"]; }).length;
            return '<a href="' + href("written", { subject: g.s.slug }) + '" class="index-row compact"><span>' + esc(subjectLabel(g.s)) + '</span><span class="small mut">' + g.list.length + " questions" + (done ? ", " + done + " done" : "") + "</span></a>";
          }).join("") + "</section>";
        }).join(""),
    };
  }

  // ---------- study planner ----------
  // Every topic of the chosen subjects with the latest percentage and when it was last practised.
  function planTopics(slugs) {
    var sums = {};
    Object.keys(S.q).forEach(function (k) {
      if (/#exam$/.test(k)) return; // you mark those yourself, so they don’t count here
      var v = S.q[k], tk = k.split("#")[0], x = sums[tk] = sums[tk] || { got: 0, max: 0, at: 0 };
      x.got += v.got; x.max += v.max; x.at = Math.max(x.at, v.at);
    });
    // scores from before single questions were saved
    S.attempts.forEach(function (a) { var x = sums[a.k]; if (!x || x.old) sums[a.k] = { got: a.score, max: a.max, at: a.at, old: true }; });
    var today = dayKey(), out = [];
    slugs.forEach(function (k) {
      L.atLevel(k, BY_SLUG[k].topics, S.profile.levels[k]).forEach(function (t) {
        var x = sums[t.key];
        out.push({ key: t.key, subject: k, last: x ? P.topicPercent(x.got, x.max) : null, today: !!x && dayKey(new Date(x.at)) === today });
      });
    });
    return out;
  }
  function viewPlanner() {
    var html = '<h1>study planner</h1><p class="lead mid">Say when your exams are and how long you can study. You get a plan for every day that starts with your weak topics, brings each topic back for review and leaves room for mock exams.</p>' +
      '<div id="plan"></div><div id="planform"></div>';
    function taskRow(t) {
      var topic = t.topic && findTopic(t.topic), size = t.minutes >= 60 ? 60 : 20;
      var to = t.kind === "mock" ? href("practice/run", { s: t.subject, mode: "mock", marks: size }) : t.kind === "learn" ? topicHref(topic) : href("practice/run", { s: t.subject, t: topic.slug, marks: 20 });
      return '<li><a href="' + esc(to) + '"><span class="study">' + (topic ? esc(topic.name) : size + " minute paper") + '</span><span class="mut small" style="display:block">' + esc(subjectLabel(BY_SLUG[t.subject])) + '</span></a><span class="tag">' + P.TASK_LABEL[t.kind] + " · " + t.minutes + " min</span></li>";
    }
    function dayCard(d) {
      return '<section class="card" aria-labelledby="d-' + d.date + '"><h3 id="d-' + d.date + '">' + P.dayName(d.date) + "</h3>" + (d.tasks.length ? '<ul class="plist">' + d.tasks.map(taskRow).join("") + "</ul>" : '<p class="mut small">Nothing planned.</p>') + "</section>";
    }
    function planHtml(plan) {
      var today = dayKey(), topics = planTopics(plan.subjects), p = P.buildPlan(topics, today, plan.exam, plan.minutes, plan.off);
      if (today >= plan.exam) return "<p>Your exam date has come. Good luck. Pick a new date below to plan again.</p>";
      var first = p.days[0] && p.days[0].date === today ? p.days[0] : null, next = p.days.slice(first ? 1 : 0);
      var done = topics.filter(function (t) { return t.today; }).map(function (t) { return esc(findTopic(t.key).name); });
      return '<div class="mid">' + P.planSummary(p, plan.exam, today).map(function (x) { return '<p class="mut" style="margin:0 0 .3rem">' + x + "</p>"; }).join("") + "</div>" +
        '<section class="card strong" style="margin:1.5rem 0" aria-labelledby="today-h"><h2 id="today-h">today</h2>' +
        (first && first.tasks.length ? '<ul class="plist">' + first.tasks.map(taskRow).join("") + "</ul>" : '<p class="mut">' + (first ? "Nothing left for today." : "A day off.") + "</p>") +
        (done.length ? '<p class="mut small">Practised today: ' + done.slice(0, 5).join(", ") + (done.length > 5 ? " and " + (done.length - 5) + " more" : "") + ".</p>" : "") + "</section>" +
        (next.length ? "<h2>next days</h2>" : "") + '<div class="grid2" style="align-items:start">' + next.slice(0, 6).map(dayCard).join("") + "</div>" +
        (next.length > 6 ? '<details style="margin:1.5rem 0"><summary>the rest of the plan, ' + plural(next.length - 6, "more day") + '</summary><div class="grid2" style="align-items:start;margin-top:1rem">' + next.slice(6).map(dayCard).join("") + "</div></details>" : "") +
        '<p class="mut small mid">The plan is worked out again from your latest results every time you open this page, so a missed day never piles up. A topic is weak below 60% and secure from 80%.</p>';
    }
    function formHtml(plan) {
      var chosen = plan ? plan.subjects : programme() === "dp" ? S.profile.dp : [], off = plan ? plan.off : [], today = dayKey();
      return '<section class="card" style="margin-top:2rem" aria-labelledby="plan-form-h"><h2 id="plan-form-h">' + (plan ? "change your plan" : "make your plan") + '</h2><form id="pf"><div class="two"><div><label for="examDate">first exam</label>' +
        '<input id="examDate" type="date" required min="' + addDaysKey(today, 1) + '" max="' + addDaysKey(today, P.PLAN_LIMIT_DAYS) + '" value="' + (plan ? plan.exam : "") + '"></div>' +
        '<div><label for="minutes">time each day</label><select id="minutes">' + P.MINUTES.map(function (m) { return '<option value="' + m + '"' + (m === (plan ? plan.minutes : 60) ? " selected" : "") + ">" + m + " min</option>"; }).join("") + "</select></div></div>" +
        '<fieldset class="plain"><legend class="label">days off</legend><div class="row" style="gap:.5rem">' + P.WEEKDAYS.map(function (d) { return '<label class="chip check"><input type="checkbox" name="off" value="' + d[0] + '"' + (off.indexOf(d[0]) >= 0 ? " checked" : "") + ">" + d[1] + "</label>"; }).join("") + "</div></fieldset>" +
        '<fieldset class="plain"><legend class="label">subjects</legend>' + PROGRAMMES.map(function (p) {
          var list = SUBJECTS.filter(function (s) { return s.programme === p; }), open = p === programme() || list.some(function (s) { return chosen.indexOf(s.slug) >= 0; });
          return '<details style="margin-bottom:.6rem"' + (open ? " open" : "") + "><summary>" + p + '</summary><div class="row" style="gap:.5rem;margin-top:.5rem">' + list.map(function (s) {
            return '<label class="chip check"><input type="checkbox" name="subjects" value="' + s.slug + '"' + (chosen.indexOf(s.slug) >= 0 ? " checked" : "") + ">" + esc(s.name.toLowerCase()) + "</label>";
          }).join("") + "</div></details>";
        }).join("") + '</fieldset><p class="error" role="alert" id="perr" hidden></p><button class="btn accent">' + (plan ? "update the plan" : "make the plan") + "</button></form>" +
        (plan ? '<p style="margin:.8rem 0 0"><button class="linkbtn small" id="pdel">delete the plan</button></p>' : "") + "</section>";
    }
    return {
      title: "Study planner",
      html: html,
      mount: function (root) {
        function paint() {
          $("#plan", root).innerHTML = S.plan ? planHtml(S.plan) : "";
          $("#planform", root).innerHTML = formHtml(S.plan);
          var form = $("#pf", root), err = $("#perr", root);
          function values(n) { return $$("[name=" + n + "]:checked", form).map(function (c) { return c.value; }); }
          form.addEventListener("submit", function (e) {
            e.preventDefault();
            var exam = $("#examDate", form).value, today = dayKey(), off = values("off").map(Number), subjects = values("subjects");
            var problem = !P.validDate(exam) || exam <= today || P.daysBetween(today, exam) > P.PLAN_LIMIT_DAYS ? "Pick an exam date in the next three years."
              : off.length === 7 ? "Keep at least one day a week for studying." : !subjects.length ? "Pick at least one subject." : "";
            err.hidden = !problem; err.textContent = problem;
            if (problem) return;
            S.plan = { exam: exam, minutes: +$("#minutes", form).value, off: off, subjects: subjects };
            save(); paint(); FX.scan(root); window.scrollTo(0, 0); toast("your plan is ready");
          });
          if ($("#pdel", root)) $("#pdel", root).addEventListener("click", function () { S.plan = null; save(); paint(); $("#examDate", root).focus(); });
        }
        paint();
      },
    };
  }

  // ---------- flashcards ----------
  var RATINGS = ["again", "hard", "good", "easy"];
  var MASTERED = 21; // a card counts as mastered once its review gap reaches three weeks

  function viewCards(t) {
    var back = "#/subjects/" + t.subject.slug + "/" + t.slug;
    var html =
      '<span class="kicker"><a href="' + back + '">' + esc(t.name.toLowerCase()) + "</a> · flashcards</span>" +
      '<h1 style="font-size:clamp(2rem,5vw,3rem)">flashcards</h1><div class="mid" id="cards"></div>';
    return {
      title: "Flashcards · " + t.name,
      html: html,
      mount: function (root) {
        var box = $("#cards", root);
        var deck = dueCards(t);
        var flipped = false;
        function mastered() { return t.cards.filter(function (_, i) { var c = S.cards[t.key + "#" + i]; return c && c.iv >= MASTERED; }).length; }
        function paint(focusSel) {
          var m = mastered(), n = t.cards.length;
          var head = '<div class="card row between small" style="margin-bottom:1.5rem"><span>' + deck.length + " due now · " + n + ' in this topic</span><span>mastered ' + m + " of " + n + '</span><div style="flex-basis:100%">' + progressBar(n ? Math.round((m / n) * 100) : 0, "cards mastered") + "</div></div>";
          if (!deck.length) {
            box.innerHTML = head + '<div class="card"><h2 style="font-size:1.25rem">all done for now.</h2><p class="mut">No cards are due. They will come back when it is time to review them.</p><div class="row"><button class="btn ghost" id="all">practise all anyway</button><a href="' + back + '" class="btn">back to topic</a></div></div>';
            $("#all", box).addEventListener("click", function () { deck = t.cards.map(function (_, i) { return i; }); flipped = false; paint("#flipbtn"); });
            if (focusSel) { var f = $(focusSel, box) || $("#all", box); if (f) f.focus(); }
            return;
          }
          var c = t.cards[deck[0]];
          box.innerHTML = head +
            '<div class="flip ' + (flipped ? "on" : "") + '" id="flip" aria-hidden="true"><div class="flip-inner"><div class="face card strong study">' + c[0] + '</div><div class="face back card strong study">' + c[1] + "</div></div></div>" +
            '<p class="sr" aria-live="polite" id="sr-card"></p>' +
            '<button class="btn ghost" id="flipbtn" style="width:100%;margin-top:1rem">' + (flipped ? "show the question" : "show the answer") + "</button>" +
            '<div class="rates">' +
            RATINGS.map(function (r, i) { return '<button class="btn ' + (i === 2 ? "accent" : "ghost") + '" data-rate="' + (i + 1) + '"' + (flipped ? "" : " disabled") + ">" + (i + 1) + " " + r + "</button>"; }).join("") +
            '</div><p class="mut small" style="margin-top:1rem"><span class="keys">Space flips the card. Keys 1 to 4 rate it once it is flipped. </span>Your schedule is saved in this browser.</p>' + FX.reportButton("c:" + t.key + "#" + deck[0]);
          $("#sr-card", box).innerHTML = (flipped ? "answer: " : "card: ") + c[flipped ? 1 : 0];
          $("#flip", box).addEventListener("click", flip);
          $("#flipbtn", box).addEventListener("click", flip);
          $$("[data-rate]", box).forEach(function (b) { b.addEventListener("click", function () { rate(+b.dataset.rate); }); });
          if (focusSel) { var el = $(focusSel, box); if (el) el.focus(); }
        }
        function flip() {
          if (!deck.length) return;
          flipped = !flipped;
          $("#flip", box).classList.toggle("on", flipped);
          $("#flipbtn", box).textContent = flipped ? "show the question" : "show the answer";
          $$("[data-rate]", box).forEach(function (b) { b.disabled = !flipped; });
          var c = t.cards[deck[0]];
          $("#sr-card", box).innerHTML = (flipped ? "answer: " : "card: ") + c[flipped ? 1 : 0];
        }
        function rate(rating) {
          if (!deck.length || !flipped) return;
          var key = t.key + "#" + deck[0];
          var prev = S.cards[key] || { ef: 2.5, iv: 0, rep: 0 };
          var nx = sm2(prev, RATING_QUALITY[rating]);
          nx.next = Date.now() + nx.iv * DAY_MS;
          S.cards[key] = nx;
          studied();
          toast("next review in " + plural(nx.iv, "day"));
          flipped = false;
          // "again" puts the card back at the end of today's deck
          deck = rating === 1 ? deck.slice(1).concat(deck[0]) : deck.slice(1);
          paint("#flipbtn");
        }
        listen(document, "keydown", function (e) {
          var tag = e.target && e.target.tagName;
          if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT" || e.ctrlKey || e.metaKey || e.altKey) return;
          if (e.key === " " && deck.length) {
            if (tag === "BUTTON" && e.target.id !== "flipbtn") return; // space on a rating button presses it
            e.preventDefault(); flip();
          } else if (/^[1-4]$/.test(e.key)) rate(+e.key);
        });
        paint();
      },
    };
  }

  // ---------- coursework graders (the page and its behaviour are shared, see src/lib/graders.ts) ----------
  function viewGrader(slug) {
    var g = FX.GRADERS.find(function (x) { return x.slug === slug; });
    return g ? { title: g.name, html: FX.graderHtml(g, function (x) { return "#" + x; }) } : null;
  }

  // ---------- guides ----------
  function viewGuides(slug) {
    var html =
      '<h1>guides</h1>' +
      '<nav class="row" aria-label="guides" style="margin-bottom:2.5rem">' +
      DATA.guides.map(function (g) { return '<a href="#/guides/' + g.slug + '" class="chip">' + esc(g.title.toLowerCase()) + "</a>"; }).join("") + "</nav>" +
      '<div class="stack">' + DATA.guides.map(function (g) {
        return '<section id="guide-' + g.slug + '" class="card prose" style="scroll-margin-top:90px" tabindex="-1"><h2>' + esc(g.title.toLowerCase()) + '</h2><p class="mut">' + esc(g.intro) + '</p><div class="grid2" style="align-items:start">' +
          g.sections.map(function (s) { return "<div><h3>" + esc(s.heading.toLowerCase()) + '</h3><ul class="study">' + s.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul></div>"; }).join("") +
          "</div>" + (g.link ? '<p class="small mut">Official page: <a href="' + esc(g.link) + '" target="_blank" rel="noopener noreferrer">' + esc(g.linkHost) + "</a></p>" : "") + "</section>";
      }).join("") + "</div>";
    var known = DATA.guides.some(function (g) { return g.slug === slug; });
    return {
      title: "Guides",
      html: html,
      keepScroll: known,
      mount: function () {
        if (known) {
          var el = document.getElementById("guide-" + slug);
          requestAnimationFrame(function () { el.scrollIntoView({ block: "start" }); el.focus({ preventScroll: true }); });
        }
      },
    };
  }

  // ---------- calculator ----------
  function viewCalculator() {
    var html =
      '<h1>dp points calculator</h1>' +
      '<p class="mut mid">Six subjects graded 1 to 7, plus up to 3 points from TOK and the extended essay. The maximum is 45.</p>' +
      '<div class="grid2" style="align-items:start;margin-top:2rem"><div class="card">' +
      [0, 1, 2, 3, 4, 5].map(function (i) { return '<label for="s' + i + '">subject ' + (i + 1) + ': <span data-v="' + i + '">4</span></label><input id="s' + i + '" type="range" min="1" max="7" value="4" data-g="' + i + '">'; }).join("") +
      '<label for="bonus">tok and ee bonus: <span id="bv">0</span></label><input id="bonus" type="range" min="0" max="3" value="0"></div>' +
      '<div class="card strong"><p class="timer" style="font-size:clamp(4rem,14vw,7rem)" aria-live="polite"><span id="total">24</span><span class="mut" style="font-size:.35em"> / 45</span></p>' +
      '<div class="pips" aria-hidden="true">' + Array.from({ length: 45 }, function (_, i) { return '<i style="--i:' + i + '"></i>'; }).join("") + '</div><p id="verdict"></p>' +
      '<p class="mut small">The 24 points are only part of the rules. You also need, for example, at least 12 points from higher level subjects, at least 9 from standard level, no grade 1, completed CAS and no grade E in TOK or the extended essay. Check the current rules with your DP coordinator.</p></div></div>';
    return {
      title: "DP points calculator",
      html: html,
      mount: function (root) {
        function upd() {
          var total = 0;
          $$("[data-g]", root).forEach(function (r) { total += +r.value; $('[data-v="' + r.dataset.g + '"]', root).textContent = r.value; });
          total += +$("#bonus", root).value;
          $("#bv", root).textContent = $("#bonus", root).value;
          $("#total", root).textContent = String(total);
          $$(".pips i", root).forEach(function (p, i) { p.classList.toggle("on", i < total); });
          var v = $("#verdict", root);
          v.className = total >= 24 ? "ok" : "error";
          v.textContent = total >= 24 ? "At or above the 24-point minimum." : "Below the 24-point minimum.";
        }
        $$("input[type=range]", root).forEach(function (r) { r.addEventListener("input", upd); });
        upd();
      },
    };
  }

  // ---------- focus timer ----------
  var WORK = 25 * 60, BREAK = 5 * 60;
  function viewFocus() {
    var html =
      '<h1>focus timer</h1>' +
      '<div class="card strong" style="text-align:center;margin-top:2rem"><div class="dial" id="dial">' + FX.ringHtml(100) + '<span class="kicker" id="mode">focus</span><p class="timer" role="timer" aria-label="time left" id="time">25:00</p></div>' +
      '<div class="row" style="justify-content:center;margin-top:1.5rem"><button class="btn accent" id="start">start</button><button class="btn ghost" id="reset">reset</button><button class="btn ghost" id="switch">take a 5-minute break</button></div></div>';
    return {
      title: "Focus timer",
      html: html,
      mount: function (root) {
        var onBreak = false, running = false, left = WORK, endAt = 0;
        function fmt(s) { return Math.floor(s / 60) + ":" + pad2(s % 60); }
        function paint() {
          $("#time", root).textContent = fmt(left);
          $("#dial", root).classList.toggle("running", running);
          $(".ring", root).style.setProperty("--pct", ((left / (onBreak ? BREAK : WORK)) * 100).toFixed(2));
          $("#mode", root).textContent = onBreak ? "break" : "focus";
          $("#start", root).textContent = running ? "pause" : "start";
          $("#switch", root).textContent = onBreak ? "skip break" : "take a 5-minute break";
          document.title = running ? fmt(left) + " · focus" : "Focus timer · ReviseMaxx";
        }
        every(250, function () {
          if (!running) return;
          var l = Math.max(0, Math.round((endAt - Date.now()) / 1000));
          if (l !== left) { left = l; paint(); }
          if (left <= 0) {
            running = false;
            toast(onBreak ? "break over. ready for another round?" : "time is up. take a 5-minute break");
            onBreak = !onBreak;
            left = onBreak ? BREAK : WORK;
            paint();
          }
        });
        $("#start", root).addEventListener("click", function () { running = !running; if (running) endAt = Date.now() + left * 1000; paint(); });
        $("#reset", root).addEventListener("click", function () { running = false; left = onBreak ? BREAK : WORK; paint(); });
        $("#switch", root).addEventListener("click", function () { running = false; onBreak = !onBreak; left = onBreak ? BREAK : WORK; paint(); });
        paint();
      },
    };
  }

  // ---------- dashboard ----------
  function scoreChart(points) {
    if (points.length < 2) return '<p class="mut small">Take two or more quizzes to see your scores over time.</p>';
    var w = 600, h = 180, p = 10;
    var xy = points.map(function (v, i) { return [p + (i * (w - 2 * p)) / (points.length - 1), h - p - (v / 100) * (h - 2 * p)]; });
    return '<svg viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="quiz scores over time, latest ' + points[points.length - 1] + '%" style="width:100%;height:auto">' +
      [0, 50, 100].map(function (g) { var y = h - p - (g / 100) * (h - 2 * p); return '<line x1="' + p + '" x2="' + (w - p) + '" y1="' + y + '" y2="' + y + '" stroke="var(--track)"/>'; }).join("") +
      '<polyline class="chart-line" pathLength="1" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" points="' + xy.map(function (q) { return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join(" ") + '"/>' +
      xy.map(function (q) { return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="3.5" fill="var(--ink)"/>'; }).join("") + "</svg>";
  }
  function topicLink(t, extra) {
    return '<a href="#/subjects/' + t.subject.slug + "/" + t.slug + (extra || "") + '" class="index-row compact" data-prog="' + t.subject.programme + '">';
  }
  function viewDashboard() {
    var keys = Object.keys(S.topics);
    var done = keys.filter(function (k) { return S.topics[k].completed && findTopic(k); }).length;
    var attempts = S.attempts.filter(function (a) { return findTopic(a.k); });
    // quizzes on one topic and practice sets in one subject, in one list
    var scores = attempts.map(function (a) { var t = findTopic(a.k); return { name: t.name, href: topicHref(t), mode: a.mode, score: a.score, max: a.max, at: a.at }; })
      .concat(S.sets.map(function (a) { var s = BY_SLUG[a.s]; return { name: s.name, href: "#/practice?s=" + s.slug, mode: a.mode, score: a.score, max: a.max, at: a.at }; }))
      .sort(function (a, b) { return a.at - b.at; });
    var mistakes = mistakeKeys().length;
    var pcts = scores.map(function (a) { return a.max ? Math.round((a.score / a.max) * 100) : 0; });
    var avg = pcts.length ? Math.round(pcts.reduce(function (a, b) { return a + b; }, 0) / pcts.length) : 0;
    // a quiz opened from a link never opens the topic page, so the newest quiz counts too
    var lastQuiz = attempts.slice().sort(function (a, b) { return b.at - a.at; })[0];
    var recent = keys.filter(function (k) { return findTopic(k) && S.topics[k].opened; }).sort(function (a, b) { return S.topics[b].opened - S.topics[a].opened; })[0];
    if (lastQuiz && (!recent || lastQuiz.at > S.topics[recent].opened)) recent = lastQuiz.k;
    var dueMap = reviewedDue(Date.now());
    var dueTotal = Object.keys(dueMap).reduce(function (a, k) { return a + dueMap[k]; }, 0);
    // recommended: weak quiz scores first, then topics in your programme you have not finished
    var rec = [];
    attempts.slice().reverse().forEach(function (a) {
      if (a.max && a.score / a.max < 0.6 && !(S.topics[a.k] && S.topics[a.k].completed) && rec.indexOf(a.k) < 0) rec.push(a.k);
    });
    // first the next open topic of each of your DP subjects, then everything else in order
    if (programme() === "dp") S.profile.dp.forEach(function (k) {
      var t = L.atLevel(k, BY_SLUG[k].topics, S.profile.levels[k]).filter(function (x) { return !(S.topics[x.key] && S.topics[x.key].completed); })[0];
      if (t && rec.indexOf(t.key) < 0) rec.push(t.key);
    });
    SUBJECTS.forEach(function (s) {
      if (s.programme !== programme()) return;
      L.atLevel(s.slug, s.topics, S.profile.levels[s.slug]).forEach(function (t) { if (!(S.topics[t.key] && S.topics[t.key].completed) && rec.indexOf(t.key) < 0) rec.push(t.key); });
    });
    rec = rec.slice(0, 4);
    var streak = currentStreak();
    var quizzes = attempts.length;
    var badges = [
      ["completed 10 quizzes", quizzes >= 10, Math.min(quizzes, 10) + "/10"],
      ["7-day streak", streak >= 7, Math.min(streak, 7) + "/7"],
      ["5 topics mastered", done >= 5, Math.min(done, 5) + "/5"],
    ];
    var name = S.profile.name.trim();
    var html =
      '<h1>' + (name ? esc(name.toLowerCase()) + "\u2019s dashboard" : "dashboard") + "</h1>" +
      (storageOk ? "" : '<div class="card notice" style="margin-bottom:2rem"><p style="margin:0">This browser is blocking saved data, so progress will be lost when you close the page. Try opening the file in Chrome, Edge or Firefox with normal settings.</p></div>') +
      todayCard() +
      '<div class="stats" style="margin-bottom:3rem">' +
      "<div><b>" + done + '</b><span class="mut">topics done</span></div>' +
      "<div><b>" + scores.length + '</b><span class="mut">quizzes and papers</span></div>' +
      "<div><b>" + avg + '%</b><span class="mut">average score</span></div>' +
      "<div><b>" + streak + '</b><span class="mut">day streak</span></div></div>' +
      '<div class="grid2" style="align-items:start"><div class="stack">' +
      '<div class="card"><h2 style="font-size:1.25rem">continue where you left off</h2>' +
      (recent ? (function () { var t = findTopic(recent); return '<a class="btn accent" href="#/subjects/' + t.subject.slug + "/" + t.slug + '"><span class="study">' + esc(t.name) + "</span> · " + esc(t.subject.name.toLowerCase()) + "</a>"; })()
        : '<a class="btn accent" href="#/subjects">pick your first topic</a>') + "</div>" +
      '<div class="card"><h2 style="font-size:1.25rem">practice</h2>' +
      '<a href="#/planner" class="index-row compact"><span>' + (S.plan ? "today\u2019s plan" : "make a study plan") + '</span><span class="small mut">' + (S.plan ? "first exam " + P.dayName(S.plan.exam) : "a plan for every day until your exams") + "</span></a>" +
      '<a href="#/mistakes" class="index-row compact"><span>your mistakes</span><span class="small mut">' + (mistakes ? mistakes + " to try again" : "nothing on the list") + "</span></a>" +
      '<a href="#/written" class="index-row compact"><span>exam-style questions</span><span class="small mut">write it, then mark it</span></a>' +
      '<a href="#/practice?mode=mock" class="index-row compact"><span>timed mock exam</span><span class="small mut">20 to 90 minutes</span></a></div>' +
      '<div class="card"><h2 style="font-size:1.25rem">scores over time</h2>' + scoreChart(pcts.slice(-20)) + "</div>" +
      '<div class="card"><h2 style="font-size:1.25rem">recent quizzes</h2>' +
      (scores.length === 0 ? '<p class="mut small">No quizzes yet.</p>' :
        '<div style="overflow-x:auto"><table><thead><tr><th>topic or subject</th><th>mode</th><th>score</th><th>date</th></tr></thead><tbody>' +
        scores.slice(-8).reverse().map(function (a) {
          return '<tr><td class="study"><a href="' + a.href + '">' + esc(a.name) + "</a></td><td>" + (T.MODE_NAME[a.mode] || a.mode) + "</td><td>" + a.score + "/" + a.max + '</td><td style="white-space:nowrap">' + new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }).toLowerCase() + "</td></tr>";
        }).join("") + "</tbody></table></div>") + "</div></div>" +
      '<div class="stack"><div class="card"><h2 style="font-size:1.25rem">flashcards due: ' + dueTotal + "</h2>" +
      (dueTotal === 0 ? '<p class="mut small">Nothing due. Cards you review will come back here on time.</p>' :
        Object.keys(dueMap).map(function (k) { var t = findTopic(k); return topicLink(t, "/flashcards") + '<span class="study">' + esc(t.name) + '</span><span class="small mut">' + dueMap[k] + " due</span></a>"; }).join("")) + "</div>" +
      '<div class="card"><h2 style="font-size:1.25rem">recommended</h2>' +
      (rec.length === 0 ? '<p class="mut small">You have completed every topic in your programme.</p>' :
        rec.map(function (k) { var t = findTopic(k); return topicLink(t) + '<span class="study">' + esc(t.name) + '</span><span class="small mut">' + esc(t.subject.name.toLowerCase()) + "</span></a>"; }).join("")) + "</div>" +
      '<div class="card"><h2 style="font-size:1.25rem">badges</h2>' +
      badges.map(function (b) { return '<div class="row between" style="padding:.4rem 0"><span class="row' + (b[1] ? "" : " mut") + '" style="gap:.4rem">' + (b[1] ? icon(I.check, 16) : "") + b[0] + (b[1] ? '<span class="sr"> (earned)</span>' : "") + '</span><span class="small mut">' + b[2] + "</span></div>"; }).join("") +
      "</div></div></div>" +
      '<p class="mut small" style="margin-top:2rem">Everything here is saved in this browser only. To keep a copy or move to another computer, use the <a href="#/profile">profile page</a>.</p>';
    return { title: "Dashboard", html: html };
  }

  // ---------- profile ----------
  function viewProfile() {
    var html =
      '<h1>profile</h1>' +
      '<div class="grid2" style="align-items:start"><form class="card" id="pform"><h2 style="font-size:1.25rem">about you</h2>' +
      '<label for="pname">first name or nickname (optional)</label><input id="pname" maxlength="40" autocomplete="given-name" value="' + esc(S.profile.name) + '">' +
      '<span class="label" aria-hidden="true">programme</span>' + FX.segHtml("pprog", programme(), false) +
      '<button class="btn accent">save</button></form>' +
      '<div class="card"><h2 style="font-size:1.25rem">your saved progress</h2><p class="mut small">Progress lives in this browser on this device. We never see it. Download a copy to keep it safe or to load it on another computer.</p>' +
      '<div class="row"><button class="btn" id="export">download progress</button><label class="btn ghost" for="import" style="margin:0">load progress file</label></div>' +
      '<input id="import" type="file" accept=".json,application/json" class="sr">' +
      '<p id="pmsg" class="small" role="status" style="margin-top:1rem"></p>' +
      '<h3 style="margin-top:2.5rem">delete everything</h3><p class="mut small">This removes your name, your subjects, your study plan and every score, streak and flashcard schedule from this browser.</p>' +
      '<div class="row" id="resetrow"><button class="btn danger" id="reset">delete everything</button></div></div></div>';
    return {
      title: "Profile",
      html: html,
      mount: function (root) {
        var msg = $("#pmsg", root);
        function say(text, ok) { msg.textContent = text; msg.className = "small " + (ok ? "ok" : "error"); }
        $("#pform", root).addEventListener("submit", function (e) {
          e.preventDefault();
          S.profile.name = $("#pname", root).value.trim().slice(0, 40);
          S.profile.programme = $("input[name=pprog]:checked", root).value;
          save();
          FX.setProgramme(programme());
          toast("profile saved");
        });
        $("#export", root).addEventListener("click", function () {
          var blob = new Blob([JSON.stringify(S, null, 2)], { type: "application/json" });
          var a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "revisemaxx-progress-" + dayKey() + ".json";
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
          say("Downloaded. Keep the file somewhere safe.", true);
        });
        $("#import", root).addEventListener("change", function () {
          var f = this.files && this.files[0];
          if (!f) return;
          var reader = new FileReader();
          reader.onload = function () {
            try {
              var x = JSON.parse(String(reader.result));
              if (!validState(x)) throw new Error("bad");
              S = clean(x); save();
              $("#pname", root).value = S.profile.name;
              $('input[name=pprog][value="' + programme() + '"]', root).checked = true;
              FX.setProgramme(programme());
              say("Progress loaded from " + f.name + ".", true);
            } catch (e) { say("That file is not a ReviseMaxx progress file.", false); }
          };
          reader.readAsText(f);
          this.value = "";
        });
        function bindReset() {
          $("#reset", root).addEventListener("click", function () {
            $("#resetrow", root).innerHTML = '<span class="small">Are you sure?</span><button class="btn danger" id="yes">yes, delete it</button><button class="btn ghost" id="no">keep my progress</button>';
            $("#no", root).focus();
            $("#no", root).addEventListener("click", function () { $("#resetrow", root).innerHTML = '<button class="btn danger" id="reset">delete everything</button>'; bindReset(); $("#reset", root).focus(); });
            $("#yes", root).addEventListener("click", function () {
              S = blank();
              try { localStorage.removeItem(STORE_KEY); localStorage.removeItem("theme"); localStorage.removeItem(FX.GRADER_KEY); } catch (e) { /* nothing was saved */ }
              $("#pname", root).value = "";
              $('input[name=pprog][value="' + programme() + '"]', root).checked = true;
              FX.setProgramme(programme());
              $("#resetrow", root).innerHTML = '<button class="btn danger" id="reset">delete everything</button>'; bindReset();
              say("Everything was removed from this browser.", true);
            });
          });
        }
        bindReset();
      },
    };
  }

  // ---------- 404 (the contact and legal pages come ready-made in DATA.legal) ----------
  function viewNotFound() {
    return {
      title: "Page not found",
      html: '<div class="mid" style="padding:4rem 0"><span class="kicker">404</span><h1>this page isn\u2019t here</h1><p class="mut">The link may be old or mistyped.</p><a href="#/subjects" class="btn accent">browse subjects</a></div>',
    };
  }

  // ---------- start ----------
  try {
    setupShell();
    addEventListener("hashchange", render);
    render();
  } catch (e) {
    app.innerHTML = '<main class="wrap"><h1>something went wrong</h1><p>Please reload the page.</p></main>';
    throw e;
  }
})();
