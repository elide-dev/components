import * as website from "./gen/elide/website/v1/website_pb";
import * as presentation from "./gen/elide/components/v1/presentation_pb";
import * as elements from "./gen/elide/components/v1/elements_pb";
import { create, fromJson, fromJsonString, toJson, type DescMessage, type MessageJsonType, type MessageShape } from "@bufbuild/protobuf";
import type { ComponentProps } from "react";
import type * as UI from "@elide-dev/website";
import { convert, type HostBindings } from "../../ui/src/contracts/codec";
export * from "./gen/elide/website/v1/website_pb";
export * from "./gen/elide/components/v1/presentation_pb";
export * from "./gen/elide/components/v1/elements_pb";
export type { HostBindings };

export const componentSchemas = {
  "eld-logo": elements.LogoElementPropsSchema,
  AnnouncementBar: website.ContainerPropsSchema,
  ArticleHeader: website.ArticleHeaderPropsSchema,
  BenchmarkStripPlot: website.BenchmarkStripPlotPropsSchema,
  BlogCard: website.BlogCardPropsSchema,
  BlogGrid: website.ContainerPropsSchema,
  Checkbox: website.CheckboxPropsSchema,
  Container: website.ContainerPropsSchema,
  DemoDeck: website.DemoDeckPropsSchema,
  EditorFrame: website.EditorFramePropsSchema,
  EvidencePanel: website.EvidencePanelPropsSchema,
  Faq: website.FaqPropsSchema,
  FeatureSection: website.FeatureSectionPropsSchema,
  Field: website.FieldPropsSchema,
  FormStatus: website.FormStatusPropsSchema,
  Input: website.InputPropsSchema,
  InstallChooser: website.InstallChooserPropsSchema,
  IntegrationGrid: website.LogoStripPropsSchema,
  LogoStrip: website.LogoStripPropsSchema,
  MarketingFooter: website.MarketingFooterPropsSchema,
  MarketingHero: website.MarketingHeroPropsSchema,
  MarketingNav: website.MarketingNavPropsSchema,
  MediaDialog: website.MediaDialogPropsSchema,
  NewsletterSignup: website.NewsletterSignupPropsSchema,
  PassRateMeter: website.PassRateMeterPropsSchema,
  RadioGroup: website.RadioGroupPropsSchema,
  ReleaseTimeline: website.ReleaseTimelinePropsSchema,
  StatCarousel: website.StatCarouselPropsSchema,
  Textarea: website.TextareaPropsSchema,
  ElideLogo: presentation.ElideLogoPropsSchema,
  ElideMark: presentation.BrandArtworkPropsSchema,
  ElideWordmark: presentation.BrandArtworkPropsSchema,
} as const;

export type ComponentName = keyof typeof componentSchemas;
type Schema<K extends ComponentName> = (typeof componentSchemas)[K];
export type ComponentJson<K extends ComponentName> = MessageJsonType<Schema<K>>;
export type ComponentMessage<K extends ComponentName> = MessageShape<Schema<K>>;
type Props<K extends ComponentName> = K extends keyof typeof UI ? ComponentProps<(typeof UI)[K]>
  : Partial<import("./elements/logo").ElideLogoElement>;
export type PortableProps<K extends ComponentName> = Pick<Props<K>, keyof Props<K> & keyof ComponentMessage<K>>;

export function contractProps<K extends ComponentName>(
  name: K, props: PortableProps<NoInfer<K>>, bindings: HostBindings = {},
): ComponentMessage<K> {
  const schema: DescMessage = componentSchemas[name];
  const init = convert(schema, props, name, true, bindings);
  return create(schema, init as Record<string, unknown>) as ComponentMessage<K>;
}

export function expandProps<K extends ComponentName>(
  name: K, message: ComponentMessage<NoInfer<K>>, bindings: HostBindings = {},
): PortableProps<K> {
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
