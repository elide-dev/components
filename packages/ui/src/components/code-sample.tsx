import { codeSampleClasses as css } from "../lib/styles/code-sample";
import * as React from "react";
import { cn, keyed } from "../lib/utils";
import { formatMessage } from "../i18n/format";
import { useCodeMessages } from "../i18n/context";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

export interface CodeSampleProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * - `below` (default): stacked, in order.
   * - `beside`: side by side when the sample's container is at least 48rem wide,
   *   stacked otherwise.
   * - `tabs`: one tab per child.
   */
  layout?: "below" | "beside" | "tabs" | undefined;
  /** Tab labels; default to each child's `filename`/`title`, else "Code", "Output", "Panel 3", …. */
  labels?: string[] | undefined;
}

function childLabel(child: React.ReactElement, index: number, m: { code: string; output: string; panel: string }): string {
  const props = child.props as { filename?: unknown; title?: unknown };
  if (typeof props.filename === "string" && props.filename) return props.filename;
  if (typeof props.title === "string" && props.title) return props.title;
  if (index === 0) return m.code;
  return index === 1 ? m.output : formatMessage(m.panel, { n: index + 1 });
}

/**
 * CodeSample — pairs a `CodeBlock` with the `Terminal` that runs it (or any
 * set of code surfaces), below, beside, or as tabs.
 */
export function CodeSample({ layout = "below", labels, children, className, ...props }: CodeSampleProps) {
  const m = useCodeMessages().codeSample;
  const items = React.Children.toArray(children).filter(React.isValidElement);

  if (layout === "tabs") {
    const tabs = keyed(
      items.map((child, i) => ({ child, label: labels?.[i] ?? childLabel(child, i, m) })),
      (tab) => tab.label,
    );
    return (
      <div data-slot="code-sample" data-layout="tabs" className={className} {...props}>
        <Tabs defaultValue={tabs[0]?.key}>
          <TabsList variant="line">
            {tabs.map(({ item, key }) => (
              <TabsTrigger key={key} value={key}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {tabs.map(({ item, key }) => (
            // Keep panels mounted so a recording keeps its position across tab switches.
            <TabsContent key={key} value={key} keepMounted>
              {item.child}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    );
  }

  return (
    <div data-slot="code-sample" data-layout={layout} className={cn(css.codeSample, className)} {...props}>
      <div className={css.codeSampleGrid}>{items}</div>
    </div>
  );
}
