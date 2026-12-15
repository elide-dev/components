import { calloutClasses as css } from "../lib/styles/callout";
import { useMessages } from "../i18n/context";
import * as React from "react";
import { Info, Lightbulb, MessageSquareWarning, TriangleAlert, OctagonAlert } from "lucide-react";
import { cn } from "../lib/utils";

/**
 * Callout — composite. GitHub-style admonition (Note / Tip / Important /
 * Warning / Caution): a plain left rule in the tone's base hue, with the icon +
 * label line in its text-safe emphasis color, no surface fill or outer border.
 * Body accepts arbitrary rich content and renders in the regular foreground
 * color.
 */
type CalloutTone = "note" | "tip" | "important" | "warning" | "caution";

const TONES: Record<
  CalloutTone,
  {
    rule: string;
    color: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  }
> = {
  note: { rule: "var(--eld-info)", color: "var(--info-emphasis)", icon: Info },
  tip: { rule: "var(--eld-success)", color: "var(--success-emphasis)", icon: Lightbulb },
  important: {
    rule: "var(--primary-emphasis)",
    color: "var(--primary-emphasis)",
    icon: MessageSquareWarning,
  },
  warning: { rule: "var(--eld-warning)", color: "var(--warning-emphasis)", icon: TriangleAlert },
  caution: { rule: "var(--eld-danger)", color: "var(--danger-emphasis)", icon: OctagonAlert },
};

export interface CalloutProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  tone?: CalloutTone;
  /** Override the default tone label (e.g. a custom heading). */
  title?: React.ReactNode;
}

export function Callout({ tone = "note", title, className, children, ...props }: CalloutProps) {
  const m = useMessages();
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div
      role="note"
      className={cn(css.root, className)}
      style={{ borderInlineStart: `3px solid ${t.rule}` }}
      {...props}
    >
      <div
        className={css.header}
        style={{ color: t.color }}
      >
        <Icon className={css.icon} />
        {title ?? m.callout[tone]}
      </div>
      <div className={css.content}>
        {children}
      </div>
    </div>
  );
}
