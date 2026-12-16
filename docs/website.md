# Website

Open **Website → Pages** in Storybook to try the [composed examples](../packages/website/src/stories/Website.stories.tsx).
Each component also has an individual story and a [portable contract](../proto/elide/website/v1/website.proto).
The [inventory](../COMPONENTS.md#tier-3--website) lists the private entry points.
Use the [private Website package](../packages/website/README.md) with its
[Brand dependency](../packages/brand/README.md). Other surfaces can install Brand alone.

## Rendering a section

Follow the [stylesheet and Preact setup](integration.md). Use the same locale,
theme and initial selection on the server and client.

```tsx
import "@elide-dev/components/styles.css";
import "@elide-dev/website/styles.css";
import { FeatureSection } from "@elide-dev/website/layout";
import { InstallChooser } from "@elide-dev/website/demos";

export function Setup() {
  return (
    <FeatureSection id="install" heading="Install Elide" split>
      <InstallChooser label="Install method" methods={[
        { id: "agent", label: "Agent", prompt: "", command: "robot, install elide.dev" },
        { id: "docker", label: "Docker", command: "docker run --rm -it elide.dev/elide" },
      ]} />
    </FeatureSection>
  );
}
```

Render layout, editorial and evidence components as static HTML. The compact
navigation and FAQ use native disclosures. Supply ordinary links without
explicit IDs to MarketingNav because its desktop and compact layouts render
separate copies. Supply localized labels and application links from the host.

Hydrate interactive controls such as InstallChooser, DemoDeck, MediaDialog
and StatCarousel. Mount the smallest tree that owns the interaction. The
[Preact consumer](../apps/preact/src/consumer.tsx) exercises the built packages
with server rendering, hydration and client rendering.

## Behavior

- Give each deck panel and install method a unique stable ID. Use `value` and
  `onValueChange` together for controlled selection. Hidden panels stay mounted
  to preserve state and reserve height. Only attach recording playback to the
  active panel. See [RecordedSequence](../packages/website/src/stories/DemoDeck.stories.tsx)
  for advancing on `Terminal` recording completion via `onEnded`.
- Select the initial install method in the host. An empty prompt works for
  agent instructions and workflow YAML. The copy callback receives the
  method ID, action and button. Track conversions on `success` if the event
  means a completed copy.
- Leave `intervalMs` unset in static views. Timed stats pause offscreen, on
  hover and in hidden documents. Keyboard interaction stops rotation.
- Use the tour variant of TableOfContents with section IDs. The release
  variant accepts the same IDs as ReleaseTimeline. Provide ISO dates alongside
  localized date strings.
- Supply release data, traces, session records and measured values in the host.
  BenchmarkStripPlot accepts means and nonnegative standard deviations in
  the same unit. PassRateMeter takes percentages from 0 to 100. Give each
  row a distinct label and include methodology and source links in EvidencePanel.
- Give Field and its input the same ID. Reference `<id>-description` and
  `<id>-error` with `aria-describedby` when present. NewsletterSignup accepts
  a native POST action or an email callback. The host handles requests and
  supplies pending, error and status updates.
