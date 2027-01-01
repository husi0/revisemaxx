import { PageFx } from "@/components/fx";

// Re-mounts on every navigation, so each page plays its entrance.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" tabIndex={-1} className="wrap page">
      {children}
      <PageFx />
    </main>
  );
}
