import { InstallChooser } from "@elide-dev/components/components/website-demos";
import { FeatureSection } from "@elide-dev/components/components/website-layout";
import { I18nProvider } from "@elide-dev/components/i18n";
import he from "@elide-dev/components/locales/he";
import { DataTable } from "@elide-dev/components/components/data-table";
import { FilterBar } from "@elide-dev/components/components/filter-bar";
import { Breadcrumbs } from "@elide-dev/components/components/breadcrumbs";
import { Dialog, DialogTrigger, DialogContent, DialogTitle } from "@elide-dev/components/components/dialog";
import { useRef, useState } from "preact/hooks";
import { Button } from "@elide-dev/components/components/button";
import { buttonVariants } from "@elide-dev/components/components/button-variants";
import { Switch } from "@elide-dev/components/components/switch";
import { Terminal } from "@elide-dev/components/components/terminal";
import { ElideLogo } from "@elide-dev/components/elements/logo";
import { App } from "../../benchmark/src/App";
import { PlatformApp } from "../../benchmark/src/PlatformApp";

function Inventory() {
  const [query, setQuery] = useState("");
  const rows = ["Runtime", "Compiler"].filter(name => name.includes(query));
  return (
    <section aria-label="Patch inventory">
      <FilterBar label="Find repository" query={query} onQueryChange={setQuery} />
      <DataTable caption="Repositories" columns={[{ id: "name", label: "Name" }]}
        rows={rows.map(name => ({ id: name, cells: { name } }))}
        disclosure={{ limit: 1, more: "All repositories", less: "Fewer repositories" }}
        empty="No matching repositories" />
    </section>
  );
}

// Exercise native Preact hooks, JSX, refs and callback types alongside the same
// production examples used by the React consumer. These imports use public UI
// entry points and its emitted declarations, never library source aliases.
export function Consumer({ platform }: { platform: boolean }) {
  const [checked, setChecked] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return <>
    {platform ? <PlatformApp /> : <App />}
    <section id="preact-integration" aria-label="Preact integration">
      <ElideLogo title="Preact element logo" height={checked ? 48 : 24} data-testid="preact-element-logo" />
      <Switch aria-label="Preact state" checked={checked} onCheckedChange={next => setChecked(next)} />
      <Button ref={ref} onClick={event => { event.currentTarget.focus(); ref.current?.setAttribute("data-ref-checked", "true"); }}>
        {checked ? "Preact enabled" : "Preact disabled"}
      </Button>
      <a href="#preact-integration" className={buttonVariants()}>Back to content</a>
    </section>
    <Inventory />
    <FeatureSection id="setup" heading="Install the CLI" split>
      <InstallChooser label="Installation methods" methods={[
        { id: "agent", label: "Agent", prompt: "", command: "robot, install elide.dev" },
        { id: "docker", label: "Docker", command: "docker run --rm -it elide.dev/elide" },
      ]} />
    </FeatureSection>
    <Terminal
      code={"$ elide run app.ts\nHello from Elide!"}
      recording={{ synthesize: { seed: 1 } }}
      data-testid="preact-terminal"
    />
    <I18nProvider locale="he" messages={he} data-testid="preact-i18n">
      <Breadcrumbs segments={[{ label: "Elide" }]} />
      <Dialog><DialogTrigger render={<Button data-testid="preact-i18n-dialog" />}>{he.mobileNav.dialogLabel}</DialogTrigger>
        <DialogContent><DialogTitle>{he.mobileNav.dialogLabel}</DialogTitle></DialogContent></Dialog>
    </I18nProvider>
  </>;
}
