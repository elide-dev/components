import { isLanguage, languages } from "@elide-dev/code-core/languages";
import { languageMarkClasses as css } from "../lib/styles/language-mark";
import { cn } from "../lib/utils";

export interface LanguageMarkProps {
  /** A language as Elide names it, such as `kotlin` or `ts`; any other name is drawn as plain text. */
  language: string;
  className?: string | undefined;
}

/**
 * A source language as a square the size of an outcome mark, with a one- or two-letter monogram, outlined and in the
 * tertiary ink: it carries no status, so no fill or signal colour can read as one. Its name is its accessible name
 * and hint.
 */
export function LanguageMark({ language, className }: LanguageMarkProps) {
  if (!isLanguage(language)) return <span className={cn(css.plain, className)}>{language}</span>;
  const { name, mark } = languages[language];
  return <span role="img" aria-label={name} title={name} data-language={language} className={cn(css.mark, className)}>{mark}</span>;
}
