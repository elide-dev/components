import { CODE_GROUP_TABS, CodeCopyReportContext, CodeGroupTabsContext, CodePanelActive, type CodeGroupTabs } from "../lib/code-panel";
import type { CopyAction } from "./copy-button";
import { IslandContext } from "./island-context";
import * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

export interface CodeGroupProps {
  children: React.ReactNode;
  /**
   * Groups sharing a key stay in sync across the page (picking `pnpm` in one
   * install snippet picks it everywhere) and remember the choice.
   */
  syncKey?: string | undefined;
  /** Tab labels; default to each child's `filename`, `title` or `lang`. */
  labels?: string[];
  /** Initially selected label (default: the first). */
  defaultValue?: string;
  /**
   * Called when a reader copies from any surface in the group, with the label of the choice shown:
   * `"attempt"` on the click, then `"success"`, `"denied"` or `"unavailable"`. Hook analytics here.
   */
  onCopyAction?: ((action: CopyAction, button: HTMLButtonElement, label: string) => void) | undefined;
  className?: string;
}

const EVENT = "elide:code-group";
const storageKey = (key: string) => `elide:code-group:${key}`;
const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

function childLabel(child: React.ReactElement, index: number): string {
  const props = child.props as { filename?: unknown; title?: unknown; lang?: unknown };
  for (const value of [props.filename, props.title, props.lang]) if (typeof value === "string" && value) return value;
  return String(index + 1);
}

function readStored(key: string): string | undefined {
  try {
    return localStorage.getItem(storageKey(key)) ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * CodeGroup — one code surface at a time behind tabs: package managers,
 * languages, platforms. When every child is a CodeBlock or Terminal the tabs
 * sit in the window's title bar; other children get a tab row above them. Server-renders the default tab; a remembered choice
 * applies before paint, so readers never see a flash of the wrong variant.
 */
/** Reports a copy from one tab with that tab's label, keeping the reporter stable between renders. */
function CopyReport({ label, onCopyAction, children }: {
  label: string; onCopyAction: NonNullable<CodeGroupProps["onCopyAction"]>; children: React.ReactNode;
}) {
  const report = React.useCallback((action: CopyAction, button: HTMLButtonElement) => onCopyAction(action, button, label), [onCopyAction, label]);
  return <CodeCopyReportContext.Provider value={report}>{children}</CodeCopyReportContext.Provider>;
}

export function CodeGroup({ children, syncKey, labels: labelsProp, defaultValue, onCopyAction, className }: CodeGroupProps) {
  const island = React.useContext(IslandContext);
  const visible = React.useContext(CodePanelActive);
  const items = React.Children.toArray(children).filter(React.isValidElement);
  const labels = items.map((child, i) => labelsProp?.[i] ?? childLabel(child, i));
  const labelKey = labels.join("\u0000");
  const [value, setValue] = React.useState(defaultValue && labels.includes(defaultValue) ? defaultValue : labels[0]);

  useIsomorphicLayoutEffect(() => {
    if (!syncKey) return;
    const options = labelKey.split("\u0000");
    const stored = island ? undefined : readStored(syncKey);
    if (stored && options.includes(stored)) setValue(stored);
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ key: string; value: string }>).detail;
      if (detail?.key === syncKey && options.includes(detail.value)) setValue(detail.value);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey(syncKey) && event.newValue && options.includes(event.newValue)) setValue(event.newValue);
    };
    const target = island?.surface ?? window;
    target.addEventListener(EVENT, onChange);
    if (!island) window.addEventListener("storage", onStorage);
    return () => {
      target.removeEventListener(EVENT, onChange);
      if (!island) window.removeEventListener("storage", onStorage);
    };
  }, [syncKey, labelKey, island]);

  function select(next: string) {
    setValue(next);
    if (!syncKey) return;
    try {
      if (!island) localStorage.setItem(storageKey(syncKey), next);
    } catch {
      // Storage may be unavailable (private mode); syncing within the page still works.
    }
    (island?.surface ?? window).dispatchEvent(new CustomEvent(EVENT, { detail: { key: syncKey, value: next } }));
  }

  // Focus follows the choice into the newly shown surface, whose title bar now holds the tabs.
  const id = React.useId();
  const refocus = React.useRef(false);
  const index = Math.max(0, labels.indexOf(value ?? ""));
  React.useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    document.getElementById(`${id}-tab-${index}`)?.focus();
  }, [id, index]);

  const report = (child: React.ReactNode, i: number) => onCopyAction
    ? <CopyReport label={labels[i] ?? ""} onCopyAction={onCopyAction}>{child}</CopyReport>
    : child;

  // Every child draws a title bar: the tabs go in it, and the window is the whole control.
  if (items.length && items.every((child) => (child.type as { [CODE_GROUP_TABS]?: boolean })[CODE_GROUP_TABS])) {
    const tabs = (active: boolean): CodeGroupTabs | null => active ? {
      id, labels, index,
      select: (next) => {
        refocus.current = !!document.activeElement?.closest('[role="tablist"]');
        select(labels[next]!);
      },
    } : null;
    return (
      <div data-slot="code-group" className={className}>
        {items.map((child, i) => (
          // Mounted panels keep every variant in the document for readers without script.
          <div key={labels[i]} id={`${id}-panel-${i}`} hidden={i !== index}
            {...(items.length < 2 ? {} : { role: "tabpanel", ...(i === index ? { "aria-labelledby": `${id}-tab-${i}` } : { "aria-label": labels[i] }) })}>
            <CodeGroupTabsContext.Provider value={tabs(i === index)}>
              <CodePanelActive.Provider value={visible && i === index}>{report(child, i)}</CodePanelActive.Provider>
            </CodeGroupTabsContext.Provider>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div data-slot="code-group" className={className}>
      <Tabs value={value} onValueChange={(next) => select(String(next))}>
        <TabsList variant="line">
          {labels.map((label) => (
            <TabsTrigger key={label} value={label}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {items.map((child, i) => (
          // Mounted panels keep every variant in the document for readers without script.
          <TabsContent key={labels[i]} value={labels[i]} keepMounted>
            <CodePanelActive.Provider value={visible && labels[i] === value}>{report(child, i)}</CodePanelActive.Provider>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
