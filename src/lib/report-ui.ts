// "Report a mistake": a button that can sit anywhere, and the small form it opens.
// Both versions of the site use this file. The accounts site saves the report, the one-file site opens an email.

/** What a button is about: q:<question id>, c:<flashcard id>, or empty for the page itself. */
export const reportButton = (ref = "") => `<button type="button" class="linkbtn small report" data-report="${ref.replace(/[&"<>]/g, "")}">report a mistake</button>`;

export const REPORT_MIN = 5;
export const REPORT_MAX = 1000;
export type ReportOutcome = "sent" | "email" | "limit" | "failed";
export type ReportHooks = {
  send(ref: string, text: string): Promise<ReportOutcome>;
  /** the one-file site writes an email instead of sending */
  email?: boolean;
  /** shown when sending doesn't work, html */
  instead?: string;
};

const SAY: Record<ReportOutcome, string> = {
  sent: "Thank you. Your report is in, and we will check it.",
  email: "Your email app should be open now. Press send there and it reaches us.",
  limit: "There have been a lot of reports from here today, so we couldn’t take this one.",
  failed: "That didn’t send. Check your connection and try again. Your text is still here.",
};

/** Listens for every report button on the page. Gives back a function that stops it. */
export function mountReports(hooks: ReportHooks): () => void {
  const box = document.createElement("dialog");
  box.className = "report-box";
  box.tabIndex = -1;
  box.setAttribute("aria-labelledby", "report-h");
  let ref = "", busy = false;
  const drafts = new Map<string, string>(); // closing by accident doesn't lose what was typed
  const $ = <T extends HTMLElement>(s: string) => box.querySelector<T>(s)!;

  function draw() {
    box.innerHTML =
      `<form><h2 id="report-h" class="h3 lc">report a mistake</h2>` +
      `<label for="report-text">what is wrong${ref ? "" : " on this page"}?</label>` +
      `<textarea id="report-text" rows="5" maxlength="${REPORT_MAX}" aria-describedby="report-note" placeholder="For example: the answer should be B, because..."></textarea>` +
      `<p class="small mut" id="report-note">${ref ? "We can see which one you mean. " : "We can see which page you are on. "}Please leave out names and anything private.${hooks.email ? " This opens your email app, so we will see your email address." : ""}</p>` +
      `<p class="error" id="report-out" role="alert"></p>` +
      `<div class="row"><button class="btn accent" id="report-send">${hooks.email ? "write the email" : "send"}</button><button type="button" class="btn ghost" id="report-close">cancel</button></div></form>`;
    const t = $<HTMLTextAreaElement>("#report-text"), b = $<HTMLButtonElement>("#report-send");
    const ready = () => { b.disabled = busy || t.value.trim().length < REPORT_MIN; };
    t.value = drafts.get(ref) ?? "";
    t.addEventListener("input", () => { drafts.set(ref, t.value); ready(); });
    t.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !b.disabled) $<HTMLFormElement>("form").requestSubmit(); });
    $("#report-close").addEventListener("click", () => box.close());
    $("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy || t.value.trim().length < REPORT_MIN) return;
      const about = ref;
      busy = true; ready();
      const out = await hooks.send(about, t.value.trim()).catch(() => "failed" as const);
      busy = false;
      if (out === "sent") drafts.delete(about);
      if (!box.open || ref !== about) return;
      if (out === "limit" || out === "failed") { $("#report-out").innerHTML = SAY[out] + (hooks.instead ? ` ${hooks.instead}` : ""); ready(); return; }
      box.innerHTML = `<h2 id="report-h" class="h3 lc" tabindex="-1">${out === "sent" ? "thank you" : "one more step"}</h2><p>${SAY[out]}</p><button type="button" class="btn" id="report-close">close</button>`;
      $("#report-close").addEventListener("click", () => box.close());
      $("#report-h").focus();
    });
    ready();
  }

  const open = (e: Event) => {
    const b = (e.target as Element | null)?.closest?.<HTMLElement>("[data-report]");
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    if (box.open) return;
    ref = b.dataset.report ?? "";
    if (!box.isConnected) document.body.append(box);
    draw();
    box.showModal();
    $("#report-text").focus();
  };
  const shut = () => box.close();
  // the page behind has keys of its own (1 to 4, space, enter), and they must not hear what is typed here
  box.addEventListener("keydown", (e) => e.stopPropagation());
  box.addEventListener("click", (e) => { e.stopPropagation(); if (e.target === box) box.close(); });
  document.addEventListener("click", open, true);
  addEventListener("popstate", shut);
  return () => { document.removeEventListener("click", open, true); removeEventListener("popstate", shut); box.remove(); };
}
