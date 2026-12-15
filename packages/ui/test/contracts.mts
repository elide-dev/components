// Compile against the package exports after tsup. The source tsconfig skips
// checking declarations and resolves @elide-dev/components directly to src/index.ts.
import { fromBinary, toBinary } from "@bufbuild/protobuf";
import type { ButtonProps } from "@elide-dev/components";
import type { ChartJson } from "@elide-dev/components/chart-proto";
import {
  componentSchemas, contractProps, expandProps, fromComponentJson, toComponentJson,
  type ComponentJson, type ComponentMessage, type ButtonPropsJson,
} from "@elide-dev/components/proto";

const json = {
  variant: "BUTTON_VARIANT_OUTLINE", disabled: false, children: { text: "Details" },
} satisfies ComponentJson<"Button">;
const props: ButtonProps = fromComponentJson("Button", json);
const message: ComponentMessage<"Button"> = contractProps("Button", props);
const bytes = toBinary(componentSchemas.Button, message);
const saved: ButtonPropsJson = toComponentJson("Button",
  expandProps("Button", fromBinary(componentSchemas.Button, bytes)));
fromComponentJson("Button", saved);

const trend: ChartJson<"Sparkline"> = toComponentJson("Sparkline", { label: "Time", values: [0, null, 5] });
fromComponentJson("Sparkline", trend);
contractProps("eld-logo", { form: "square", height: 28 });

// @ts-expect-error Only generated enum names are valid in ProtoJSON.
fromComponentJson("Button", { variant: "outline" });
// @ts-expect-error Component and message types must match.
expandProps("Callout", message);
// @ts-expect-error CopyCommand requires a command.
contractProps("CopyCommand", {});
// @ts-expect-error DOM methods are outside the element property contract.
contractProps("eld-logo", { focus: () => {} });

import { navigationClasses, type NavigationClass, type NavigationStyle } from "@elide-dev/components";
const navigationKey: NavigationStyle = "tocLink";
const linkClass: NavigationClass = navigationClasses[navigationKey];
void linkClass;
// @ts-expect-error Private symbols must be selected by a known name.
navigationClasses.misspelled;

import { buttonClasses, componentClasses, type ComponentClass, type ComponentStyle } from "@elide-dev/components/styles";

const buttonSlot: ComponentStyle<"button"> = "variantOutline";
const buttonClass: ComponentClass<"button"> = componentClasses.button[buttonSlot];
const outline: typeof buttonClasses.variantOutline = buttonClass;
void outline;
// @ts-expect-error The badge dot does not belong to a button.
componentClasses.button.dot;
// @ts-expect-error Unknown modules have no style keys.
type InvalidStyle = ComponentStyle<"missing">;
