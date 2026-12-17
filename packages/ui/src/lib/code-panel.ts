import { createContext } from "react";

/** A group can keep every source in the document without highlighting hidden examples. */
export const CodePanelActive = createContext(true);

/** Tabs a CodeGroup hands to the surface it shows, which draws them in its title bar. */
export interface CodeGroupTabs {
  id: string;
  labels: readonly string[];
  index: number;
  select: (index: number) => void;
}

export const CodeGroupTabsContext = createContext<CodeGroupTabs | null>(null);

/**
 * Marks a component that draws a title bar, so a CodeGroup can put its tabs there. A group whose children are
 * not all marked keeps its tabs in a row of their own.
 */
/**
 * A group's copy reporter. Every copy button under it reports there as well as to its own callback, so a group
 * can say which of its choices was copied.
 */
export const CodeCopyReportContext = createContext<((action: "attempt" | "success" | "denied" | "unavailable", button: HTMLButtonElement) => void) | undefined>(undefined);

export const CODE_GROUP_TABS = "codeGroupTabs";
