export * from "./gen/elide/components/v1/dynamic_pb";
export * from "./gen/elide/components/v1/doclet_pb";
export * from "./gen/elide/components/v1/common_pb";
export * from "./gen/elide/components/v1/navigation_pb";
export * from "./gen/elide/components/v1/reports_pb";
export * from "./gen/elide/components/v1/explorer_pb";
export * from "./gen/elide/components/v1/investigation_pb";
export * from "./gen/elide/components/v1/operations_pb";
export * from "./gen/elide/components/v1/code_pb";
export * from "./gen/elide/components/v1/controls_pb";
export * from "./gen/elide/components/v1/presentation_pb";
export * from "./gen/elide/components/v1/elements_pb";
export * from "../charts/proto";
export { componentRegistry, componentSchemas, elementSchemas } from "./registry";
export type { HostBindings } from "./codec";

import { create, fromJson, fromJsonString, toJson, type DescMessage, type MessageJsonType, type MessageShape } from "@bufbuild/protobuf";
import type { ComponentProps } from "react";
import type * as UI from "@elide-dev/components";
import * as charts from "../charts/proto";
import { componentSchemas } from "./registry";
import { convert, type HostBindings } from "./codec";

interface Elements {
  "eld-docs-catalog-search": import("@elide-dev/elements/docs-catalog-search").DocsCatalogSearchElement;
  "eld-docs-catalog-switcher": import("@elide-dev/elements/docs-catalog-switcher").DocsCatalogSwitcherElement;
  "eld-build-attachments": import("@elide-dev/elements/build-attachments").BuildAttachmentsElement;
  "eld-build-report-preview": import("@elide-dev/elements/build-report-preview").BuildReportPreviewElement;
  "eld-native-image-metadata": import("@elide-dev/elements/native-image-metadata").NativeImageMetadataElement;
  "eld-jvm-artifact-details": import("@elide-dev/elements/jvm-artifact-details").JvmArtifactDetailsElement;
  "eld-jvm-module-descriptor": import("@elide-dev/elements/jvm-module-descriptor").JvmModuleDescriptorElement;
  "eld-api-member": import("@elide-dev/elements/api-member").ApiMemberElement;
  "eld-api-signature": import("@elide-dev/elements/api-signature").ApiSignatureElement;
  "eld-api-kind-glyph": import("@elide-dev/elements/api-kind-glyph").ApiKindGlyphElement;
  "eld-nullness-badge": import("@elide-dev/elements/nullness-badge").NullnessBadgeElement;
  "eld-annotation-badge": import("@elide-dev/elements/annotation-badge").AnnotationBadgeElement;
  "eld-code-block": import("@elide-dev/elements/code-block").CodeBlockElement;
  "eld-copy-command": import("@elide-dev/elements/copy-command").CopyCommandElement;
  "eld-playback": import("@elide-dev/elements/playback").PlaybackElement;
  "eld-summary-number": import("@elide-dev/elements/summary-number").SummaryNumberElement;
  "eld-number-card": import("@elide-dev/elements/number-card").NumberCardElement;
  "eld-select": import("@elide-dev/elements/select").SelectElement;
  "eld-terminal": import("@elide-dev/elements/terminal").TerminalElement;
}

export type ComponentName = keyof typeof componentSchemas;
type ChartName = keyof typeof charts.chartSchemas;
type ChartBindings = Parameters<typeof charts.contractProps>[2];
type Schema<K extends ComponentName> = (typeof componentSchemas)[K];
export type ComponentJson<K extends ComponentName> = MessageJsonType<Schema<K>>;
export type ComponentMessage<K extends ComponentName> = MessageShape<Schema<K>>;

// A plain class, offset or focus flag travels as a scalar. State callbacks
// and focus refs for the same prop are applied by the host after expansion.
type Portable<T, K extends ComponentName> = {
  [P in keyof T as P extends keyof ComponentMessage<K> ? P : never]:
    P extends "className" ? Extract<T[P], string | undefined> :
    P extends "initialFocus" | "finalFocus" ? Extract<T[P], boolean | undefined> :
    P extends "alignOffset" | "sideOffset" ? Extract<T[P], number | undefined> :
    T[P];
};
/** Public component props restricted to fields in the wire contract. */
export type PortableProps<K extends ComponentName> =
  K extends ChartName ? ReturnType<typeof charts.expandProps<K>> :
  K extends keyof Elements ? Partial<Portable<Elements[K], K>> :
  K extends keyof typeof UI ? Portable<ComponentProps<(typeof UI)[K]>, K> : never;

/** Serialize only declared props. The host supplies any named callbacks and opaque content. */
export function contractProps<K extends ComponentName>(
  name: K, props: PortableProps<NoInfer<K>>, bindings: HostBindings = {},
): ComponentMessage<K> {
  if (Object.hasOwn(charts.chartSchemas, name)) {
    return charts.contractProps(
      name as ChartName, props as PortableProps<ChartName>, bindings as ChartBindings,
    ) as ComponentMessage<K>;
  }
  const schema: DescMessage = componentSchemas[name];
  const init = convert(schema, props, name, true, bindings);
  return create(schema, init as Record<string, unknown>) as ComponentMessage<K>;
}

export function expandProps<K extends ComponentName>(
  name: K, message: ComponentMessage<NoInfer<K>>, bindings: HostBindings = {},
): PortableProps<K> {
  if (Object.hasOwn(charts.chartSchemas, name)) {
    return charts.expandProps(
      name as ChartName, message as ComponentMessage<ChartName>, bindings as ChartBindings,
    ) as PortableProps<K>;
  }
  const schema = componentSchemas[name];
  if (message.$typeName !== schema.typeName) throw new TypeError(name + ": wrong message type");
  return convert(schema, message, name, false, bindings) as PortableProps<K>;
}

/** Accept canonical ProtoJSON records or JSON text through the same descriptor as binary input. */
export function fromComponentJson<K extends ComponentName>(
  name: K, json: ComponentJson<NoInfer<K>> | string, bindings: HostBindings = {},
): PortableProps<K> {
  const schema = componentSchemas[name];
  const message = typeof json === "string" ? fromJsonString(schema, json) : fromJson(schema, json);
  return expandProps<K>(name, message, bindings);
}

export function toComponentJson<K extends ComponentName>(
  name: K, props: PortableProps<NoInfer<K>>, bindings: HostBindings = {},
): ComponentJson<K> {
  const schema = componentSchemas[name];
  return toJson<typeof schema, undefined>(schema, contractProps<K>(name, props, bindings));
}
