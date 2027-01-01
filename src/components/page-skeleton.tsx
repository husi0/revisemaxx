"use client";
// Opens the next page the moment a link is pressed: the old page goes away and grey lines hold the place of the
// text until it arrives. It works from the click itself, so it is just as quick when the server is slow.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

/** A page that arrives sooner than this just appears, so grey lines never flash by. */
const WAIT = 90;
const GIVE_UP = 12_000;
const EVENT = "rm:leaving";
/** For pages that change address from code instead of a link. */
export const leaving = (href: string) => dispatchEvent(new CustomEvent(EVENT, { detail: href }));

function Watch({ onKey }: { onKey: (key: string) => void }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  const key = query ? `${path}?${query}` : path;
  useEffect(() => onKey(key), [key, onKey]);
  return null;
}

const Line = ({ w, h = "1rem" }: { w: string; h?: string }) => <span className="sk" style={{ width: w, height: h }} />;

function Skeleton({ to }: { to: string }) {
  const list = /^\/(subjects(\/[^/]+)?|guides|mistakes)\/?$/.test(to);
  return (
    <div className="wrap page skeleton" aria-busy="true">
      <p className="sr" role="status">Loading the page.</p>
      <div aria-hidden="true">
        <Line w="9rem" h=".9rem" />
        <Line w="min(26rem, 80%)" h="3rem" />
        <Line w="min(38rem, 100%)" />
        <Line w="min(31rem, 85%)" />
        {list ? (
          <div className="sk-rows">{[62, 48, 70, 55, 66, 44].map((w) => <div key={w}><Line w={`${w}%`} h="1.5rem" /><Line w={`${w - 14}%`} h=".8rem" /></div>)}</div>
        ) : (
          <>
            <div className="grid3" style={{ margin: "2rem 0" }}>{[1, 2, 3].map((n) => <div key={n} className="card"><Line w="60%" h="1.3rem" /><Line w="90%" h=".8rem" /><Line w="70%" h=".8rem" /></div>)}</div>
            {[96, 88, 93, 71].map((w) => <Line key={w} w={`${w}%`} />)}
          </>
        )}
      </div>
    </div>
  );
}

export function PageSkeleton({ children }: { children: React.ReactNode }) {
  const [here, setHere] = useState("");
  // where the student is going, and the page they pressed the link on
  const [trip, setTrip] = useState<{ to: string; from: string } | null>(null);
  const away = !!trip && trip.from === here;
  const router = useRouter();

  useEffect(() => {
    let show: ReturnType<typeof setTimeout>, giveUp: ReturnType<typeof setTimeout>;
    const stop = () => { clearTimeout(show); clearTimeout(giveUp); };
    const leave = (href: string) => {
      const to = new URL(href, location.href);
      const from = location.pathname + location.search;
      if (to.origin !== location.origin || to.pathname + to.search === from) return;
      stop();
      show = setTimeout(() => {
        setTrip({ to: to.pathname, from: here });
        scrollTo({ top: 0, behavior: "instant" });
      }, WAIT);
      // if the page never comes, for example with no connection, give the old one back
      giveUp = setTimeout(() => setTrip(null), GIVE_UP);
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download") || a.pathname.startsWith("/api/")) return;
      leave(a.href);
    };
    const onCode = (e: Event) => leave((e as CustomEvent<string>).detail);
    // forms that only ask for a page move without a full reload too
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if (e.defaultPrevented || form.method !== "get" || !/^https?:/.test(form.action)) return;
      const to = new URL(form.action);
      if (to.origin !== location.origin) return;
      e.preventDefault();
      to.search = new URLSearchParams(new FormData(form) as unknown as Record<string, string>).toString();
      router.push(to.pathname + to.search);
      leave(to.href);
    };
    const onBack = () => { stop(); setTrip(null); };
    addEventListener("click", onClick);
    addEventListener(EVENT, onCode);
    addEventListener("submit", onSubmit);
    addEventListener("popstate", onBack);
    addEventListener("pageshow", onBack);
    return () => {
      stop();
      removeEventListener("click", onClick);
      removeEventListener(EVENT, onCode);
      removeEventListener("submit", onSubmit);
      removeEventListener("popstate", onBack);
      removeEventListener("pageshow", onBack);
    };
  }, [here, router]);

  return (
    <>
      <Suspense><Watch onKey={setHere} /></Suspense>
      {away && <Skeleton to={trip.to} />}
      <div hidden={away} className="page-slot">{children}</div>
    </>
  );
}
