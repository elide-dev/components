import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
import { Playground } from "storybook-addon-code-editor";
import { Badge } from "../../../packages/ui/src/components/badge";
import { Button } from "../../../packages/ui/src/components/button";
import { Callout } from "../../../packages/ui/src/components/callout";
import { Switch } from "../../../packages/ui/src/components/switch";
import "./style.css";
import source from "./Example.tsx?raw";

function Layout({ editor, preview }: { editor: ReactNode; preview: ReactNode }) {
  return (
    <main>
      <section aria-label="Live preview" className="grid min-h-36 place-items-center overflow-auto bg-card p-5">
        {preview}
      </section>
      <h2 className="border-y border-border px-4 py-2 font-mono text-xs text-muted-foreground">Example.tsx</h2>
      <div className="h-96">{editor}</div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <Playground
    Container={Layout}
    code={source}
    modifyEditor={monaco => monaco.editor.setTheme(document.documentElement.classList.contains("dark") ? "vs-dark" : "vs")}
    availableImports={{ "@elide-dev/components": { Badge, Button, Callout, Switch } }}
    defaultEditorOptions={{
      ariaLabel: "Edit the Elide example",
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      wordWrap: "on",
      fontSize: 14,
      padding: { top: 12 },
    }}
  />,
);
