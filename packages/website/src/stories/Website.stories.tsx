import { useState } from "react";
import { Button } from "@elide-dev/components/components/button";
import { releaseFocus } from "../../../ui/src/stories/fixtures/focus";
import { I18nProvider } from "@elide-dev/components/i18n";
import ar from "@elide-dev/components/locales/ar";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { BenchmarkRace } from "@elide-dev/components/components/benchmark-race";
import { SessionReplay } from "@elide-dev/components/components/session-replay";
import { TraceWaterfall } from "@elide-dev/components/components/trace-waterfall";
import { CodeScene } from "@elide-dev/components/components/code-scene";
import { TableOfContents } from "@elide-dev/components/components/table-of-contents";
import { MarketingNav, MarketingHero, MarketingFooter, FeatureSection, IntegrationGrid, Faq } from "../components/website-layout";
import { DemoDeck, InstallChooser } from "../components/website-demos";
import { BenchmarkStripPlot, EvidencePanel, PassRateMeter } from "../components/website-evidence";
import { NewsletterSignup, Field, Input, Textarea, Checkbox, RadioGroup, FormStatus } from "../components/website-forms";
import { request, serving } from "../../../ui/src/stories/fixtures/engineering";
import { session } from "../../../ui/src/stories/fixtures/operations";
import { polyglotDebugScene } from "../../../ui/src/stories/fixtures/scenes";
import { nav, hero, demos, methods, languages, footer, evidence, startup, questions } from "./fixtures/website";

export default { title: "Website/Pages", parameters: { layout: "fullscreen" } } satisfies Meta;

export const Home: StoryObj = {
  render: () => (
    <>
      <MarketingNav {...nav} />
      <main>
        <MarketingHero {...hero}><DemoDeck label="Try Elide" items={demos} /></MarketingHero>
        <FeatureSection split id="startup" eyebrow="Performance" heading="Milliseconds from command to done."
          description="Elide starts as a native executable, then GraalVM specializes your code as it runs.">
          <EvidencePanel {...evidence}><BenchmarkStripPlot {...startup} /></EvidencePanel>
        </FeatureSection>
        <FeatureSection id="integrations" heading="Languages that work together.">
          <IntegrationGrid label="Languages" items={languages} />
        </FeatureSection>
        <FeatureSection id="install" heading="Install Elide." split>
          <InstallChooser label="Install method" methods={methods} />
        </FeatureSection>
        <FeatureSection split id="faq" heading="Common questions"><Faq items={questions} /></FeatureSection>
        <FeatureSection split id="newsletter" heading="Release notes by email">
          <NewsletterSignup label="Email address" submit="Subscribe" placeholder="you@example.com" />
        </FeatureSection>
      </main>
      <MarketingFooter {...footer} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("tab", { name: "Docker" }));
    // The command is highlighted token by token, so match the line as a whole.
    const command = "docker run --rm -it elide.dev/elide";
    await expect(canvas.getAllByText((_, element) => element?.textContent === command && ![...element.children].some(child => child.textContent === command))[0]).toBeVisible();
    await userEvent.click(canvas.getByText("Can I run TypeScript directly?"));
    await expect(canvas.getByText("Can I run TypeScript directly?").parentElement).toHaveAttribute("open");
    await userEvent.click(canvas.getByText("Can I run TypeScript directly?"));
    await userEvent.click(canvas.getByRole("tab", { name: "Agent" }));
    releaseFocus();
  },
};

const tour = [
  { id: "serving", label: "HTTP serving", content: <BenchmarkRace {...serving} /> },
  { id: "trace", label: "OpenTelemetry", content: <TraceWaterfall {...request} /> },
  { id: "session", label: "Session replay", content: <SessionReplay {...session} /> },
  { id: "debugging", label: "Polyglot debugging", content: <CodeScene scene={polyglotDebugScene} /> },
];

export const FeatureTour: StoryObj = {
  render: () => (
    <div className="mx-auto grid max-w-6xl gap-4 px-4 md:grid-cols-[12rem_minmax(0,1fr)]">
      <aside><TableOfContents className="sticky top-8" variant="tour" title="Tour" items={tour} /></aside>
      <main>{tour.map(item => (
        <FeatureSection id={item.id} key={item.id} heading={item.label}>{item.content}</FeatureSection>
      ))}</main>
    </div>
  ),
};

function ContactForm() {
  const [sent, setSent] = useState(false);
  return (
    <FeatureSection split id="contact" heading="Talk to the team" description="Tell us how you plan to use Elide.">
      <form className="grid gap-5" onSubmit={event => { event.preventDefault(); setSent(true); }}>
        <Field id="contact-email" label="Work email">
          <Input id="contact-email" name="email" type="email" autoComplete="email" required />
        </Field>
        <RadioGroup label="What do you need?" name="interest" options={[
          { value: "support", label: "Support" }, { value: "deployment", label: "Deployment" },
        ]} />
        <Field id="contact-message" label="Project details" description="Include any languages you use.">
          <Textarea id="contact-message" name="message" aria-describedby="contact-message-description" required />
        </Field>
        <label className="flex items-center gap-2"><Checkbox name="updates" /> Send me product updates</label>
        <Button type="submit">Get in touch</Button>
        <FormStatus>{sent && "Demo complete. No message was sent."}</FormStatus>
      </form>
    </FeatureSection>
  );
}

export const Enterprise: StoryObj = {
  render: () => <ContactForm />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText("Work email"), "test@example.com");
    await userEvent.type(canvas.getByLabelText("Project details"), "Python and Java");
    await userEvent.click(canvas.getByRole("button"));
    await expect(canvas.getByRole("status")).toHaveTextContent("Demo complete");
    releaseFocus();
  },
};

export const RightToLeft: StoryObj = {
  render: () => (
    <I18nProvider locale="ar" messages={ar}>
      <MarketingNav brand={nav.brand} label="التنقل" links={<a href="#setup">التثبيت</a>} menu="القائمة" />
      <FeatureSection split id="setup" heading="تثبيت إيلايد" description="اختر طريقة التثبيت المناسبة.">
        <InstallChooser label="طريقة التثبيت" methods={[
          { ...methods[1], label: "الطرفية" }, { ...methods[2], label: "دوكر" },
        ]} />
      </FeatureSection>
      <FeatureSection id="tests" heading="نتائج الاختبارات">
        <PassRateMeter label="نسبة الاختبارات الناجحة" percent={97.5} />
      </FeatureSection>
    </I18nProvider>
  ),
};

export const CompactDebugger: StoryObj = {
  render: () => (
    <div style={{ maxWidth: 340 }} data-testid="compact">
      <FeatureSection id="compact-debugger" heading="Debugging">
        <CodeScene scene={polyglotDebugScene} />
      </FeatureSection>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const compact = within(canvasElement).getByTestId("compact");
    await expect(compact.scrollWidth).toBeLessThanOrEqual(compact.clientWidth);
  },
};
