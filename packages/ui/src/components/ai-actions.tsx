import { aiActionsClasses as css } from "../lib/styles/ai-actions";
import * as React from "react";
import { Check, ExternalLink, Sparkles } from "../lib/icons";
import { cn } from "../lib/utils";
import { useMessages } from "../i18n/context";
import { useClipboardFeedback } from "../lib/use-clipboard-feedback";
import { ClaudeIcon, MarkdownIcon, OpenAIIcon } from "./ai-icons";

/**
 * AiActions — the "Use with AI" panel in the docs right rail: copy the page as
 * Markdown, or hand it off to an assistant (Open in Claude/ChatGPT, view as
 * plain text). Actions are data-driven so callers own the destinations.
 */
export interface AiActionItem {
  label: string;
  href?: string;
  /** Show the assistant's mark before the label. */
  assistant?: "claude" | "chatgpt";
  /** Leading mark for other actions (e.g. `MarkdownIcon`); takes precedence over `assistant`'s. */
  mark?: React.ReactNode;
  /** Trailing icon (replaces the external-link glyph). */
  icon?: React.ReactNode;
  /** Opens `href` in a new tab and shows an external-link glyph. */
  external?: boolean;
  onClick?: () => void;
}

export interface AiActionsProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title?: React.ReactNode;
  /** When given, renders a "Copy as Markdown" button that writes this to the clipboard. */
  markdown?: string;
  actions?: AiActionItem[];
}

const itemClass =
  css.itemClass;

export function AiActions({
  title,
  markdown,
  actions = [],
  className,
  ...props
}: AiActionsProps) {
  const m = useMessages();
  const { copied, copy } = useClipboardFeedback();

  return (
    <div
      className={cn(css.layout, className)}
      {...props}
    >
      <div className={css.layoutMb05Flex}>
        <Sparkles aria-hidden className={css.sparkles} />
        {title ?? m.aiActions.title}
      </div>

      {markdown ? (
        <button
          type="button"
          onClick={() => void copy(markdown)}
          className={itemClass}
        >
          {copied ? (
            <Check aria-hidden className={css.check} />
          ) : (
            <MarkdownIcon className={css.check} />
          )}
          {copied ? m.aiActions.copied : m.aiActions.copyAsMarkdown}
        </button>
      ) : null}

      {actions.map((action) => {
        const Mark = action.assistant === "claude" ? ClaudeIcon : action.assistant === "chatgpt" ? OpenAIIcon : undefined;
        const content = (
          <>
            {action.mark ??
              (Mark ? (
                <Mark data-assistant={action.assistant} className={css.mark} />
              ) : null)}
            <span className={css.flex1}>{action.label}</span>
            {action.icon ??
              (action.external ? (
                <ExternalLink aria-hidden className={css.externalLink} />
              ) : null)}
          </>
        );
        return action.href ? (
          <a
            key={action.label}
            href={action.href}
            onClick={action.onClick}
            className={cn(itemClass, css.justifyBetween)}
            {...(action.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {content}
          </a>
        ) : (
          <button
            key={action.label}
            type="button"
            onClick={action.onClick}
            className={cn(itemClass, css.justifyBetween)}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
