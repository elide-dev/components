import { memo } from "react";
import { Ban, Check, CircleDashed, CircleSlash, Clock, Cpu, Layers, Zap, type IconComponent } from "../lib/icons";
import { Badge, type BadgeProps } from "./badge";
import { useMessages } from "../i18n/context";

/**
 * StatusBadge — thin wrapper over `Badge`'s status tones. Maps an API-support
 * status (as used across the compatibility reference pages) to a tone, a mark
 * and a default (localized) label.
 *
 * How an API is provided is part of the answer: `intrinsic` is built into the
 * runtime, `native` is implemented in native code, `compat` comes from a
 * compatibility layer, and `supported` / `implemented` say only that it works.
 * `partial` needs a look. `planned` and `missing` are not there yet,
 * `unsupported` is not there, and `never` cannot or will not be.
 */
export type ApiStatus =
  | "intrinsic" | "native" | "compat" | "implemented" | "supported"
  | "partial" | "planned" | "missing" | "unsupported" | "never";

// Color says how it stands (works, needs a look, absent). The mark says which kind, so no state rests on color alone.
const STATUS: Record<ApiStatus, { variant: NonNullable<BadgeProps["variant"]>; icon: IconComponent }> = {
  intrinsic: { variant: "supported", icon: Cpu },
  native: { variant: "supported", icon: Zap },
  compat: { variant: "supported", icon: Layers },
  implemented: { variant: "supported", icon: Check },
  supported: { variant: "supported", icon: Check },
  partial: { variant: "partial", icon: CircleDashed },
  planned: { variant: "missing", icon: Clock },
  missing: { variant: "missing", icon: CircleSlash },
  unsupported: { variant: "missing", icon: CircleSlash },
  never: { variant: "neutral", icon: Ban },
};

export interface StatusBadgeProps extends Omit<BadgeProps, "variant" | "dot"> {
  status: ApiStatus;
  /** Override the default per-status label. */
  label?: string;
}

export const StatusBadge = memo(function StatusBadge({ status, label, children, ...props }: StatusBadgeProps) {
  const m = useMessages();
  const { variant, icon: Icon } = STATUS[status];
  return (
    <Badge variant={variant} data-status={status} {...props}>
      <Icon aria-hidden size={11} strokeWidth={2.25} />
      {children ?? label ?? m.statusBadge[status]}
    </Badge>
  );
});
