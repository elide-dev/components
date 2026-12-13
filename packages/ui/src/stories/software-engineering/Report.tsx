import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Shared story framing. All report data is illustrative. */
export function Report({ icon: Icon, title, subtitle, children }: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-2xl overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-3 sm:px-5">
        <Icon aria-hidden size={18} className="text-muted-foreground" />
        <h1 className="font-display text-lg font-semibold tracking-tight">{title}</h1>
        <span className="ms-auto text-xs text-muted-foreground">Sample data</span>
        <p className="w-full text-xs text-muted-foreground">{subtitle}</p>
      </header>
      <div className="grid min-w-0 grid-cols-1 gap-5 p-4 sm:p-5">{children}</div>
    </section>
  );
}
