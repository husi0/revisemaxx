import Link from "next/link";

/** A page with nothing else on it: the menu and the footer step aside (see [data-solo] in motion.css). */
export function Solo({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div data-solo>
      <div className="solo-top">
        <Link href="/" className="logo" aria-label="revisemaxx home">revisemaxx<span>.</span></Link>
        {right}
      </div>
      {children}
    </div>
  );
}
