import Link from "next/link";
import { cookies } from "next/headers";
import { getUser } from "@/lib/session";
import { logout } from "@/app/actions/auth";
import { IconOut } from "./icons";
import { isProgramme, switcherHtml, wordmarkHtml } from "@/lib/worlds";
import { MenuToggle, NavLink, ThemeToggle } from "./client-bits";

export async function Nav() {
  const user = await getUser();
  const saved = (await cookies()).get("programme")?.value ?? user?.programme;
  const programme = isProgramme(saved) ? saved : "pre-dp";
  return (
    <header className="nav">
      <div className={user ? "wrap full" : "wrap"}>
        <Link href="/" className="logo" aria-label="revisemaxx home">
          revisemaxx<span>.</span>
        </Link>
        <nav id="navlinks" className="navlinks" aria-label="main">
          <NavLink href="/subjects">subjects</NavLink>
          <NavLink href="/practice">practice</NavLink>
          <NavLink href="/planner">planner</NavLink>
          <NavLink href="/bridge">bridge</NavLink>
          <NavLink href="/graders">graders</NavLink>
          <NavLink href="/guides">guides</NavLink>
          <NavLink href="/calculator">calculator</NavLink>
          <NavLink href="/focus">focus</NavLink>
          {user && <NavLink href="/dashboard">dashboard</NavLink>}
          {user && ["admin", "moderator"].includes(user.role) && <NavLink href="/admin">admin</NavLink>}
          <NavLink href={user ? "/profile" : "/login"} className="show-sm">{user ? "profile" : "log in"}</NavLink>
          {user ? (
            <form action={logout} className="show-xs menu-out"><button className="btn"><IconOut size={18} /> log out</button></form>
          ) : (
            <NavLink href="/signup" className="show-xs">sign up</NavLink>
          )}
        </nav>
        <div className="navright">
          <div dangerouslySetInnerHTML={{ __html: switcherHtml(programme, (p) => `/subjects?programme=${p}`) }} />
          <ThemeToggle />
          {user ? (
            <>
              <NavLink href="/profile" className="btn ghost sm hide-sm">profile</NavLink>
              <form action={logout} className="hide-xs">
                <button className="btn sm">log out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="btn ghost sm hide-sm">log in</Link>
              <Link href="/signup" className="btn accent sm hide-xs">sign up</Link>
            </>
          )}
          <MenuToggle />
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="cols">
          <div>
            <Link href="/" className="logo" style={{ display: "inline" }}>
              revisemaxx<span>.</span>
            </Link>
            <p className="mut small" style={{ marginTop: ".8rem", maxWidth: 320 }}>
              free revision for pre-dp, myp, dp and the digital sat. not affiliated with the ib or the college board.
            </p>
          </div>
          <div>
            <p className="fh">study</p>
            <Link href="/subjects">subjects</Link>
            <Link href="/practice">practice and mock exams</Link>
            <Link href="/written">exam-style questions</Link>
            <Link href="/mistakes">your mistakes</Link>
            <Link href="/planner">study planner</Link>
            <Link href="/bridge">bridge to dp</Link>
            <Link href="/graders">coursework graders</Link>
            <Link href="/guides">guides</Link>
            <Link href="/calculator">calculator</Link>
            <Link href="/focus">focus</Link>
          </div>
          <div>
            <p className="fh">site</p>
            <Link href="/dashboard">dashboard</Link>
            <Link href="/about">about</Link>
            <Link href="/contact">contact</Link>
            <Link href="/contact" data-report="">report a mistake</Link>
            <Link href="/terms">terms</Link>
            <Link href="/privacy">privacy</Link>
            <Link href="/cookies">cookies</Link>
          </div>
        </div>
        <div dangerouslySetInnerHTML={{ __html: wordmarkHtml() }} />
        <p className="mut small" style={{ marginTop: "1rem" }}>© {new Date().getFullYear()} revisemaxx</p>
      </div>
    </footer>
  );
}
