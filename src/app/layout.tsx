import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Serif } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import "./motion.css";
import { cookies, headers } from "next/headers";
import { Footer, Nav } from "@/components/nav";
import { PageSkeleton } from "@/components/page-skeleton";
import { Reports } from "@/components/report";
import { CursorLight } from "@/components/client-bits";
import { getUser } from "@/lib/session";
import { isProgramme } from "@/lib/worlds";
import { SITE } from "@/lib/site";
import { appUrl } from "@/lib/settings";

const sans = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-sans" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", variable: "--font-serif" });

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "ReviseMaxx: free IB and SAT revision", template: "%s · ReviseMaxx" },
  description: "Free notes, quizzes, flashcards and timed papers for Pre-DP, MYP, DP and the Digital SAT.",
  openGraph: { siteName: "ReviseMaxx", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1eee6" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1612" },
  ],
};

const themeScript = `try{var t=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t}catch(e){}try{var m=location.pathname.match(/^\\/subjects\\/(pre-dp|myp|dp|sat)-/)||(location.pathname=='/subjects'&&location.search.match(/[?&]programme=(pre-dp|myp|dp|sat)(&|$)/));if(m)document.documentElement.dataset.prog=m[1]}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const saved = (await cookies()).get("programme")?.value ?? (await getUser())?.programme;
  const programme = isProgramme(saved) ? saved : "pre-dp";
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" data-prog={programme} data-saved={programme} className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="skip">skip to content</a>
        <CursorLight />
        <Nav />
        <PageSkeleton>{children}</PageSkeleton>
        <Footer />
        <Reports email={SITE.email} />
      </body>
    </html>
  );
}
