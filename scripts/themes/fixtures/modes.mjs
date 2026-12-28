const variant = process.env.THEME_VARIANT || "standard";
if (!["standard", "protanopia", "deuteranopia", "tritanopia", "achromatopsia"].includes(variant)) {
  throw new Error(`Unknown THEME_VARIANT: ${variant}`);
}
export const previewModes = ["light", "dark"].map(mode => variant === "standard" ? mode : `${mode}-${variant}`);
