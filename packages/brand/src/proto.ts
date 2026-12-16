import * as presentation from "./gen/elide/components/v1/presentation_pb";
import * as elements from "./gen/elide/components/v1/elements_pb";
export * from "./gen/elide/components/v1/presentation_pb";
export * from "./gen/elide/components/v1/elements_pb";

export const componentSchemas = {
  "eld-logo": elements.LogoElementPropsSchema,
  ElideLogo: presentation.ElideLogoPropsSchema,
  ElideMark: presentation.BrandArtworkPropsSchema,
  ElideWordmark: presentation.BrandArtworkPropsSchema,
} as const;
