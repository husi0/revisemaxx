"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { swapTheme } from "@/lib/fx";
import { IconMoon, IconSun } from "./icons";

export function CursorLight() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const touch = window.matchMedia("(hover: none)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (touch || reduced || !ref.current) return;
    const el = ref.current;
    let tx = innerWidth / 2, ty = innerHeight / 3, x = tx, y = ty, raf = 0;
    const move = (e: PointerEvent) => { tx = e.clientX; ty = e.clientY; };
    const tick = () => {
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      el.style.setProperty("--x", `${x}px`);
      el.style.setProperty("--y", `${y}px`);
      raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", move);
    raf = requestAnimationFrame(tick);
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);
  return <div ref={ref} className="cursor-light" aria-hidden="true" />;
}

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const toggle = (e: React.MouseEvent) => {
    const next = !dark;
    setDark(next);
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* storage is off, the change still works on this page */ }
    swapTheme(e.currentTarget, () => { document.documentElement.dataset.theme = next ? "dark" : "light"; });
  };
  return (
    <button className="iconbtn" onClick={toggle} aria-label={dark ? "switch to light mode" : "switch to dark mode"}>
      {dark ? <IconSun size={18} /> : <IconMoon size={18} />}
    </button>
  );
}

export function MenuToggle() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const links = document.getElementById("navlinks");
    links?.classList.toggle("open", open);
    if (!open) return;
    // a tap on a link or anywhere outside closes the menu, and so does Escape
    const tap = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (button.current?.contains(t)) return;
      if (!links?.contains(t) || t.closest("a")) setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("click", tap);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("click", tap); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <button ref={button} className="iconbtn menu-toggle" aria-label="menu" aria-controls="navlinks" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span className="bars" aria-hidden="true"><i /><i /><i /></span>
    </button>
  );
}

/** A link in the main menu. It is marked while you are on that page or one below it. */
export function NavLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const path = usePathname();
  return <Link href={href} className={className} aria-current={path === href || path.startsWith(`${href}/`) ? "page" : undefined}>{children}</Link>;
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? <div className="toast" role="status">{msg}</div> : null;
  return [node, setMsg] as const;
}
