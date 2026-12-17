/** The colour-vision settings the tokens implement, as `data-eld-color-vision` values; `default` sets none. */
export const colorVisions = ["default", "protanopia", "deuteranopia", "tritanopia", "achromatopsia"] as const;
export type ColorVision = (typeof colorVisions)[number];
