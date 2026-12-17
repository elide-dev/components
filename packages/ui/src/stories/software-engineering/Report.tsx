import type { ReactNode } from "react";
import type { IconComponent } from "../../lib/icons";

/** Shared story framing: one short title and the scope it applies to. All report data is illustrative. */
export function Report({ title, subtitle, children }: {
  icon?: IconComponent;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-2xl rounded-sm border border-border bg-card px-3 py-2.5">
      <header className="flex items-baseline justify-between gap-2 select-none">
        <h1 className="truncate text-title font-semibold">{title}</h1>
        <p className="truncate text-detail text-subtle-foreground">{subtitle}</p>
      </header>
      <div className="mt-2 grid min-w-0 grid-cols-1 gap-2.5">{children}</div>
    </section>
  );
}
