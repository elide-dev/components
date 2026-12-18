import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Button } from "../components/button";
import { MessagesProvider } from "../i18n/provider";
import { StatusBadge } from "../components/status-badge";
import usage from "../stories/fixtures/cache-usage.json";
import {
  componentSchemas, chartSchemas, contractProps, expandProps, fromComponentJson, toComponentJson,
  type ButtonPropsJson, type ComponentJson,
} from "./index";
import { roundTrip } from "./test-helpers";

it("renders a typed JSON button and resolves callbacks only from the host", () => {
  const json = {
    variant: "BUTTON_VARIANT_OUTLINE", size: "BUTTON_SIZE_ICON_SM",
    disabled: false, children: { text: "Details" }, onClick: { name: "inspect" },
  } satisfies ComponentJson<"Button">;
  const bindings = { inspect: vi.fn() };
  const props = fromComponentJson("Button", json, bindings);
  expect(props.onClick).toBe(bindings.inspect);
  expect(renderToStaticMarkup(<Button {...props} />)).toContain(">Details</button>");
  expect(bindings.inspect).not.toHaveBeenCalled();
  const saved: ButtonPropsJson = toComponentJson("Button", props, bindings);
  expect(saved).toStrictEqual(json);
  roundTrip("Button", { ...props, variant: null, type: "submit", value: 0 }, bindings);
  const link = <a href="#details" />;
  expect(roundTrip("Button", { render: link, value: ["a", "b"] }, { link }).render).toBe(link);
});

it("preserves default, explicit and empty content across presentation components", () => {
  roundTrip("Badge", { dot: false, variant: null, size: "sm", children: 0 });
  roundTrip("StatusBadge", { status: "implemented", size: null, label: "" });
  roundTrip("Callout", { tone: "warning", title: null, children: false });
  roundTrip("CardGrid", { columns: 3, children: "Overview" });
  roundTrip("CopyButton", { value: "bun install", copyLabel: "Copy", copiedLabel: "Done" });
  roundTrip("CopyCommand", { command: "bun install", prompt: "", label: "Install" });
  roundTrip("DeferredContent", { intrinsicBlockSize: 0, children: "Next page" });
  roundTrip("DeferredContent", { intrinsicBlockSize: "10rem" });
  roundTrip("ReadingProgress", { id: "reading", className: "article" });
  roundTrip("LoadingBar", { mode: "scroll", state: "loading", value: 0.4, placement: "container", label: "Loading page" });
  roundTrip("Spinner", { size: "sm", tone: "brand", label: "" });
  roundTrip("ProgressBar", { value: 3, max: 8, tone: "good", size: "thin", label: "Upload", valueText: "3 of 8 files" });
  roundTrip("Skeleton", { shape: "circle", width: 32, height: "2rem" });
  roundTrip("SkeletonText", { lines: 4, className: "summary" });
  roundTrip("FadeIn", { effect: "rise", delay: 80, children: "Row" });
  roundTrip("Loadable", { loading: false, effect: "scale", fallback: "Loading", children: "Report" });
});

it("preserves assistant icon dimensions", () => {
  roundTrip("ClaudeIcon", { title: "Claude", width: 16 });
  roundTrip("MarkdownIcon", { height: "100%" });
  roundTrip("OpenAIIcon", { className: "assistant" });
});

it("restores localized strings, direction and bound children in a rendered provider", () => {
  const children = <StatusBadge status="supported" />;
  const props = {
    locale: "de", translateLandmarks: false, messages: { statusBadge: { supported: "Unterstützt" } }, children,
  };
  const provider = roundTrip("MessagesProvider", props, { children });
  expect(renderToStaticMarkup(<MessagesProvider {...provider} />)).toContain("Unterstützt");
  roundTrip("I18nProvider", { ...props, direction: "ltr", className: "wrapper" }, { children });
  roundTrip("ThemeProvider", { defaultTheme: "dark", storageKey: "", children: null });
});

it("uses the existing chart contracts and preserves their validation", () => {
  for (const [name, schema] of Object.entries(chartSchemas)) {
    expect(componentSchemas[name as keyof typeof chartSchemas]).toBe(schema);
  }
  roundTrip("Sparkline", { label: "Builds", variant: "bar", values: [0, null, 3] });
  const report = fromComponentJson("UsageReport", usage);
  expect(toComponentJson("UsageReport", report)).toStrictEqual(usage);
  const day = usage.periods[0]!;
  expect(() => fromComponentJson("UsageReport", { ...usage, periods: [day, day] })).toThrow("periods[1]");
});

it("rejects malformed records, unbound references and unsupported props with context", () => {
  expect(() => fromComponentJson("Button", '{"onClick":{"name":"toString"}}')).toThrow("Button.onClick");
  expect(() => fromComponentJson("Button", { onClick: { name: "click" } }, { click: "click" })).toThrow("Button.onClick");
  expect(() => contractProps("Button", { children: <em>Save</em> })).toThrow("Button.children");
  expect(() => fromComponentJson("Callout", '{"unexpected":true}')).toThrow(/unexpected/);
  expect(() => fromComponentJson("CardGrid", { columns: 4 })).toThrow("CardGrid.columns");
  expect(() => fromComponentJson("ThemeProvider", {})).toThrow("ThemeProvider.children");
  // @ts-expect-error A host ref is outside the serialized contract.
  expect(() => contractProps("Button", { ref: { current: null } })).toThrow("Button.ref");
  // @ts-expect-error The message and component must agree.
  expect(() => expandProps("Callout", contractProps("Button", {}))).toThrow("wrong message type");
  // @ts-expect-error ProtoJSON uses the generated enum spelling.
  expect(() => fromComponentJson("Button", { variant: "outline" })).toThrow(/outline/);
});
