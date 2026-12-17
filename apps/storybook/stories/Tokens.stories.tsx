import { useResolvedTheme } from "../../../packages/ui/src/stories/fixtures/theme";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { tokens } from "@elide-dev/tokens";
import { CopyButton } from "../../../packages/ui/src/components/copy-button";
import { Button } from "../../../packages/ui/src/components/button";
import { releaseFocus } from "../../../packages/ui/src/stories/fixtures/focus";

const meta = { title: "Foundations/Design tokens" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Sheet({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto grid max-w-4xl gap-7">
      <header className="border-b border-border pb-5">
        <div className="mb-2 flex items-center gap-2 font-mono text-xs text-primary-emphasis">
          <span className="size-3 rounded-sm [background:var(--eld-gradient-brand)]" />
          @elide-dev/tokens
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
      </header>
      {children}
    </main>
  );
}

function Reference({ css, ts }: { css: string; ts?: string }) {
  return (
    <div className="grid min-w-0 gap-1">
      {[`var(${css})`, ts].map(value => value && (
        <div className="flex items-center justify-between gap-2 text-xs" key={value}>
          <code className="break-all">{value}</code>
          <CopyButton value={value} copyLabel={`Copy ${value}`} className="shrink-0 bg-code" />
        </div>
      ))}
    </div>
  );
}

const palettes = ["purple", "magenta", "neutral"] as const;
type Palette = typeof palettes[number];

function PaletteExplorer() {
  const [active, setActive] = useState<{ family: Palette; step: string }>({ family: "purple", step: "700" });
  const { family, step } = active;
  const css = `--eld-${family}-${step}`;
  const scale: Record<string, string> = tokens[family];
  return (
    <Sheet title="Color scales">
      <section className="grid overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-2">
        <div className="min-h-20" style={{ background: `var(${css})` }} />
        <div className="grid gap-3 p-5">
          <h2 aria-live="polite" className="flex flex-wrap items-center justify-between gap-2 font-semibold capitalize">
            {family} {step}
            <code className="text-sm font-normal uppercase text-muted-foreground">{scale[step]}</code>
          </h2>
          <Reference css={css} ts={`tokens.${family}[${step}]`} />
        </div>
      </section>
      {palettes.map(name => (
        <section key={name}>
          <h2 className="mb-3 text-sm font-semibold capitalize">{name}</h2>
          <div className={`grid grid-cols-5 gap-2 ${name === "purple" ? "sm:grid-cols-11" : "sm:grid-cols-12"}`}>
            {Object.entries(tokens[name]).map(([key, hex]) => (
              <button
                key={key}
                aria-label={`${name} ${key}`}
                aria-pressed={family === name && step === key}
                onClick={() => setActive({ family: name, step: key })}
                className="group cursor-pointer rounded-md font-mono text-xs text-muted-foreground aria-pressed:text-primary-emphasis focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="mb-2 block h-14 rounded-md border border-border group-hover:scale-105 group-aria-pressed:ring-2 group-aria-pressed:ring-ring group-aria-pressed:ring-offset-2 group-aria-pressed:ring-offset-background" style={{ backgroundColor: hex }} />
                {key}
              </button>
            ))}
          </div>
        </section>
      ))}
    </Sheet>
  );
}

export const Colors: Story = {
  render: () => <PaletteExplorer />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "magenta 750" }));
    await expect(canvas.getByText("tokens.magenta[750]")).toBeVisible();
    await expect(canvas.getByText("var(--eld-magenta-750)")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "purple 700" }));
    releaseFocus();
  },
};

// The pairs below use opaque sRGB colors. Read the rendered pair so light-dark()
// and the active Storybook theme are both resolved by the browser.
function luminance(rgb: string) {
  const [r = 0, g = 0, b = 0] = rgb.match(/\d+/g)!.map(channel => {
    const x = Number(channel) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function Role({ name, background, theme }: {
  name: keyof typeof tokens.cssVar;
  background: keyof typeof tokens.cssVar;
  theme: string;
}) {
  const sample = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState<number>();
  const css = tokens.cssVar[name];
  const surface = tokens.cssVar[background];
  useEffect(() => {
    const style = getComputedStyle(sample.current!);
    const a = luminance(style.color);
    const b = luminance(style.backgroundColor);
    setRatio((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
  }, [theme, css, surface]);
  return (
    <section className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-4">
      <div ref={sample} className="flex items-center justify-between rounded-md p-4" style={{ color: `var(${css})`, backgroundColor: `var(${surface})` }}>
        <span className="font-display text-3xl font-semibold">Aa</span>
        <span className="font-mono text-sm">{ratio && `${ratio.toFixed(2)}:1 · ${ratio >= 4.5 ? "AA" : "Below AA"}`}</span>
      </div>
      <h2 className="text-sm font-medium">{css} on {surface}</h2>
      <Reference css={css} ts={`tokens.cssVar.${name}`} />
    </section>
  );
}

export const SemanticColors: Story = {
  render: function Roles(_, { globals }) {
    const theme = useResolvedTheme(globals["theme"]);
    return (
      <Sheet title="Text contrast">
        <p className="text-sm text-muted-foreground">Switch the toolbar theme to check each pair. WCAG AA for normal text starts at 4.5:1.</p>
        <div className="grid gap-3 md:grid-cols-2">
          <Role name="primaryForeground" background="primary" theme={theme} />
          {(["foreground", "mutedForeground", "primaryEmphasis", "infoEmphasis", "successEmphasis", "warningEmphasis", "dangerEmphasis"] as const).map(name =>
            <Role key={name} name={name} background="background" theme={theme} />)}
        </div>
      </Sheet>
    );
  },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findAllByText(/:1 · AA$/)).toHaveLength(8);
  },
};

export const Typography: Story = {
  render: () => (
    <Sheet title="Typography">
      {Object.entries(tokens.font).map(([key, family]) => (
        <section key={key} className="grid items-center gap-5 rounded-xl border border-border bg-card p-5 md:grid-cols-2">
          <div>
            <h2 className="text-sm text-muted-foreground">{(family.split(", ").find((name, _index, all) => all.length === 1 || name !== tokens.font.symbol) ?? family).replaceAll('"', "")}</h2>
            <p className="mt-2 text-2xl" style={{ fontFamily: family }}>Build 0123 → Ready.</p>
          </div>
          <Reference css={`--eld-font-${key.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase())}`} ts={`tokens.font.${key}`} />
        </section>
      ))}
    </Sheet>
  ),
};

export const ShapeAndSpace: Story = {
  render: () => (
    <Sheet title="Shape and space">
      <section className="grid gap-3">
        <h2 className="font-semibold">Corner radius</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(tokens.radius).map(([key, px]) => (
            <div key={key} className="flex items-center gap-4 rounded-xl border border-border bg-card p-3">
              <span className="grid size-14 shrink-0 place-items-center bg-primary-soft font-mono text-sm text-primary-emphasis"
                style={{ borderRadius: px }}>{key === "full" ? key : `${px}px`}</span>
              <div className="min-w-0 grow">
                <Reference css={`--eld-radius-${key}`} ts={`tokens.radius["${key}"]`} />
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-3">
        <h2 className="font-semibold">Tailwind spacing</h2>
        {[1, 2, 3, 4, 6, 8, 12, 16].map(step => (
          <div key={step} className="flex items-center gap-3">
            <span className="w-9 font-mono text-xs">p-{step}</span>
            <span className="h-3 rounded-sm bg-primary-emphasis" style={{ width: `calc(var(--spacing) * ${step})` }} />
          </div>
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="font-semibold">Button shadows</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {["--button-shadow", "--button-shadow-hover"].map(css => (
            <div className="rounded-lg border border-border bg-card p-4" key={css} style={{ boxShadow: `var(${css})` }}>
              <Reference css={css} />
            </div>
          ))}
        </div>
      </section>
    </Sheet>
  ),
};

export const Motion: Story = {
  render: function MotionSample() {
    const [end, setEnd] = useState(false);
    return (
      <Sheet title="Motion">
        <Button className="justify-self-start" aria-pressed={end} onClick={() => setEnd(!end)}>Move samples</Button>
        {(["press", "hover", "settle"] as const).map(key => (
          <section className="grid items-center gap-5 md:grid-cols-2" key={key}>
            <div>
              <h2 className="mb-3 text-sm font-semibold capitalize">{key} · {tokens.motion[key]}</h2>
              <div className="rounded-full bg-muted p-1 pe-6">
                <div style={{ transform: end ? "translateX(100%)" : undefined, transitionDuration: tokens.motion[key], transitionTimingFunction: tokens.motion.easeOut }}
                  className="transition-transform motion-reduce:transition-none">
                  <span className="block size-5 rounded-full [background:var(--eld-gradient-brand)]" />
                </div>
              </div>
            </div>
            <Reference css={`--eld-motion-${key}`} ts={`tokens.motion.${key}`} />
          </section>
        ))}
        <section className="grid gap-3 border-t border-border pt-5 md:grid-cols-2">
          <h2 className="text-sm font-medium">Easing · {tokens.motion.easeOut}</h2>
          <Reference css="--eld-motion-ease-out" ts="tokens.motion.easeOut" />
        </section>
      </Sheet>
    );
  },
};
