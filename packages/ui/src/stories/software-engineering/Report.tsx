import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "../../components/badge";

/** Shared story framing. All report data is illustrative. */
export function Report({ icon: Icon, title, subtitle, children }: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-2xl overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <header className="flex flex-wrap items-center gap-3 border-b border-border p-5">
        <span className="rounded-lg bg-[var(--primary-soft)] p-2 text-[var(--primary-emphasis)]">
          <Icon aria-hidden size={20} />
        </span>
        <div className="min-w-0 grow">
          <h1 className="font-display text-xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <Badge>Sample data</Badge>
      </header>
      <div className="grid gap-5 p-5">{children}</div>
    </section>
  );
}
