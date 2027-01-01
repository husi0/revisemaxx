// Everything on the site that moves in answer to a person. No dependencies, shared by the
// Next.js site and the single-file site. Behaviour is attached once to the document, and
// scan() is called after each page is drawn. All of it stands down for reduced motion.
import { mountGrader } from "./graders";
import { isProgramme, type Programme } from "./worlds";

type PickHandler = (p: Programme, link: { href: string; event: MouseEvent } | null) => void;
let onPick: PickHandler = () => {};
let started = false;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const $$ = <T extends Element>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));

/** Colours the whole site for a programme and shows it on the button in the nav. */
export function setProgramme(p: string) {
  if (!isProgramme(p)) return;
  document.documentElement.dataset.prog = p;
  $$<HTMLElement>("[data-now]").forEach((e) => (e.hidden = e.dataset.now !== p));
  $$<HTMLElement>("[data-pick]").forEach((e) => (e.dataset.pick === p ? e.setAttribute("aria-current", "true") : e.removeAttribute("aria-current")));
}

function toggleSwitcher(open: boolean) {
  const sw = document.querySelector("[data-sw]");
  if (!sw) return;
  sw.classList.toggle("open", open);
  sw.querySelector(".sw-btn")!.setAttribute("aria-expanded", String(open));
  (sw.querySelector(".sw-panel") as HTMLElement).inert = !open;
}

function openWorld(p: Programme) {
  $$<HTMLElement>(".world").forEach((w) => {
    const on = w.dataset.prog === p;
    w.classList.toggle("on", on);
    w.querySelector("[data-world]")!.setAttribute("aria-expanded", String(on));
    (w.querySelector(".world-body") as HTMLElement).inert = !on;
  });
}

/** Pages where the button could cover an answer or be pressed by accident. */
const NO_TOP = /\/(quiz|flashcards|paper|ready|practice|mistakes|focus|calculator)\b/;

/** A "back to top" button on long pages, there after about two screens of scrolling. */
function toTop() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "to-top";
  b.setAttribute("aria-label", "back to top");
  b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>';
  b.hidden = true;
  (document.querySelector("footer") ?? document.body).append(b);
  let waiting = false;
  const look = () => {
    waiting = false;
    const answering = $$(".q-enter, .flip").some((e) => e.getClientRects().length > 0);
    b.hidden = scrollY < innerHeight * 2 || answering || NO_TOP.test(location.pathname + location.hash);
  };
  const later = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(look);
  };
  addEventListener("scroll", later, { passive: true });
  addEventListener("resize", later);
  b.addEventListener("click", () => {
    scrollTo({ top: 0, behavior: calm() ? "instant" : "smooth" });
    // the button is about to go, so keyboard users carry on from the top of the page
    const main = document.querySelector("main");
    main?.setAttribute("tabindex", "-1");
    main?.focus({ preventScroll: true });
  });
}

export function start(handler: PickHandler) {
  onPick = handler;
  if (started) return;
  started = true;

  document.addEventListener("click", (event) => {
    const t = event.target as Element;
    if (!t.closest) return;
    if (t.closest(".sw-btn")) return toggleSwitcher(!document.querySelector("[data-sw]")!.classList.contains("open"));
    if (!t.closest("[data-sw]")) toggleSwitcher(false);
    const pick = t.closest<HTMLAnchorElement>("[data-pick]");
    if (pick && isProgramme(pick.dataset.pick)) {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return; // opening in a new tab
      setProgramme(pick.dataset.pick);
      toggleSwitcher(false);
      return onPick(pick.dataset.pick, { href: pick.getAttribute("href")!, event });
    }
    const world = t.closest<HTMLElement>(".world");
    if (world && !world.classList.contains("on") && isProgramme(world.dataset.prog)) {
      const p = world.dataset.prog;
      openWorld(p); setProgramme(p);
      onPick(p, null);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !document.querySelector("[data-sw].open")) return;
    toggleSwitcher(false);
    (document.querySelector(".sw-btn") as HTMLElement).focus();
  });
  addEventListener("resize", () => $$<HTMLElement>(".tabs").forEach(inkTabs));
  toTop();

  if (matchMedia("(hover: hover)").matches) {
    document.addEventListener("pointermove", (e) => {
      const card = (e.target as Element).closest?.<HTMLElement>("[data-tilt]");
      if (tilted && tilted !== card) { tilted.style.transform = ""; tilted = null; }
      if (!card || calm()) return;
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg)`;
      tilted = card;
    });
  }
}
let tilted: HTMLElement | null = null;

/** Run after a page is drawn. Safe to call more than once on the same page. */
export function scan(root: ParentNode = document) {
  $$<HTMLElement>(".tabs", root).forEach((tabs) => {
    if (tabs.dataset.fx) return;
    tabs.dataset.fx = "1";
    inkTabs(tabs);
    new MutationObserver(() => inkTabs(tabs)).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
  });
  $$<HTMLElement>("[data-map]", root).forEach((m) => { if (!m.dataset.fx) { m.dataset.fx = "1"; mountMap(m); } });
  $$<HTMLElement>("[data-grader]", root).forEach((g) => { if (!g.dataset.fx) { g.dataset.fx = "1"; mountGrader(g, burst); } });
  $$<HTMLElement>(".wordmark").forEach((w) => { if (!w.dataset.fx) { w.dataset.fx = "1"; raiseName(w); } });
  $$<HTMLElement>("[data-count]", root).forEach((el) => { if (!el.dataset.fx) { el.dataset.fx = "1"; countWhenSeen(el); } });
}

// the line under the open tab slides to the next one
function inkTabs(tabs: HTMLElement) {
  const on = tabs.querySelector<HTMLElement>('[aria-selected="true"]');
  if (!on) return;
  tabs.style.setProperty("--ink-x", `${on.offsetLeft}px`);
  tabs.style.setProperty("--ink-w", `${on.offsetWidth}px`);
}

function whenSeen(el: Element, run: () => void) {
  if (!("IntersectionObserver" in window)) return run();
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); run(); } }, { threshold: 0.15 });
  io.observe(el);
}

/** The big name in the footer waits below its line while out of view, then comes up. Without this it is simply there. */
function raiseName(el: HTMLElement) {
  if (calm() || !("IntersectionObserver" in window)) return;
  new IntersectionObserver((es) => {
    const e = es[es.length - 1];
    if (!e.isIntersecting) el.classList.add("down");
    else if (e.intersectionRatio >= 0.3) el.classList.remove("down");
  }, { threshold: [0, 0.3] }).observe(el);
}

function countWhenSeen(el: HTMLElement) {
  const to = Number(el.dataset.count);
  if (calm() || !to) return;
  whenSeen(el, () => {
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 1100);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 4))).toLocaleString("en-GB");
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// ---------- the thread map ----------
function mountMap(map: HTMLElement) {
  const svg = map.querySelector("svg")!, out = map.nextElementSibling as HTMLElement;
  const from = $$<HTMLButtonElement>("[data-from]", map), to = $$<HTMLButtonElement>("[data-to]", map);
  const links = map.dataset.links!.split(" ").map((l) => l.split("-").map(Number) as [number, number]);
  const NS = "http://www.w3.org/2000/svg";
  const paths = links.map(() => { const p = document.createElementNS(NS, "path"); p.setAttribute("pathLength", "1"); svg.appendChild(p); return p; });

  const draw = () => {
    const box = svg.getBoundingClientRect(), w = box.width, h = box.height;
    if (!w) return;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const mid = (b: HTMLElement) => { const r = b.getBoundingClientRect(); return r.top - box.top + r.height / 2; };
    const fy = from.map(mid), ty = to.map(mid);
    links.forEach(([a, b], i) => paths[i].setAttribute("d", `M0 ${fy[a].toFixed(1)}C${(w * 0.45).toFixed(1)} ${fy[a].toFixed(1)} ${(w * 0.55).toFixed(1)} ${ty[b].toFixed(1)} ${w.toFixed(1)} ${ty[b].toFixed(1)}`));
  };

  const show = (side: "from" | "to", at: number) => {
    const own = side === "to" ? to : from, other = side === "to" ? from : to;
    const near: number[] = [];
    let n = 0;
    links.forEach(([a, b], i) => {
      const hit = (side === "to" ? b : a) === at;
      paths[i].classList.remove("on");
      if (!hit) return;
      near.push(side === "to" ? a : b);
      paths[i].getBoundingClientRect(); // restarts the drawing when the same thread stays lit
      paths[i].style.setProperty("--i", String(n++));
      paths[i].dataset.prog = from[a].closest("li")!.dataset.prog!;
      paths[i].classList.add("on");
      svg.appendChild(paths[i]); // lit threads sit on top
    });
    own.forEach((b, i) => { b.setAttribute("aria-pressed", String(i === at)); b.classList.remove("near"); });
    other.forEach((b, i) => { b.setAttribute("aria-pressed", "false"); b.classList.toggle("near", near.includes(i)); });
    map.classList.add("lit");
    out.replaceChildren();
    const link = (b: HTMLElement) => { const a = document.createElement("a"); a.href = b.dataset.href!; a.textContent = b.textContent; return a; };
    const word = side === "to" ? "earlier topic" : "DP subject";
    out.append(link(own[at]), side === "to" ? ` builds on ${near.length} ${word}${near.length === 1 ? "" : "s"}: ` : ` is used by ${near.length} ${word}${near.length === 1 ? "" : "s"}: `);
    near.sort((x, y) => x - y).forEach((i, k) => out.append(k ? (k === near.length - 1 ? " and " : ", ") : "", link(other[i])));
    out.append(".");
  };

  map.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-from],[data-to]");
    if (b) show(b.dataset.to !== undefined ? "to" : "from", Number(b.dataset.to ?? b.dataset.from));
  });
  draw();
  new ResizeObserver(draw).observe(map);
  document.fonts?.ready.then(draw);
  whenSeen(map, () => { if (!map.classList.contains("lit")) show("to", Number(map.dataset.start)); });
}

// ---------- celebrations ----------
const COLOURS = ["#ff5a1f", "#12a594", "#2f5bff", "#e5a50a"];
function scatter(x: number, y: number, n: number, reach: number, fall: number) {
  if (calm() || !document.body.animate) return;
  const layer = document.createElement("div");
  layer.className = "bits";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);
  let longest = 0;
  for (let i = 0; i < n; i++) {
    const b = document.createElement("i"), a = (i / n) * Math.PI * 2 + Math.random() * 0.6, d = reach * (0.45 + Math.random() * 0.55), ms = 650 + Math.random() * 500 + fall;
    b.style.cssText = `left:${x}px;top:${y}px;background:${COLOURS[i % 4]};width:${5 + Math.random() * 6}px;height:${4 + Math.random() * 9}px`;
    layer.appendChild(b);
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d, spin = Math.random() * 540 - 270;
    b.animate(
      [
        { transform: "translate(0,0) rotate(0)", opacity: 1, easing: "cubic-bezier(.1,.8,.3,1)" },
        { transform: `translate(${dx}px,${dy}px) rotate(${spin}deg)`, opacity: 1, offset: 0.45, easing: "cubic-bezier(.5,0,.9,.6)" },
        { transform: `translate(${dx * 1.1}px,${dy + 40 + fall / 4}px) rotate(${spin * 1.6}deg)`, opacity: 0 },
      ],
      { duration: ms, fill: "forwards" },
    );
    longest = Math.max(longest, ms);
  }
  setTimeout(() => layer.remove(), longest + 50);
}
/** Small scatter around an element: a right answer. */
export function burst(el: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  scatter(r.left + 30, r.top + r.height / 2, 16, 80, 0);
}
/** Paper confetti over a finished quiz, only for 80% or more. */
export function celebrate(el: Element | null, got: number, max: number) {
  if (!el || !max || got / max < 0.8) return;
  const r = el.getBoundingClientRect();
  scatter(r.left + Math.min(r.width, 200) / 2, Math.max(80, r.top + r.height / 2), 64, 320, 900);
}

/** Swaps light and dark with a circle that opens from the button. */
export function swapTheme(from: Element, apply: () => void) {
  const doc = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void> } };
  if (!doc.startViewTransition || calm()) return apply();
  const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  doc.startViewTransition(apply).ready.then(
    () => document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] }, { duration: 520, easing: "cubic-bezier(.22,1,.36,1)", pseudoElement: "::view-transition-new(root)" }),
    () => {},
  );
}
