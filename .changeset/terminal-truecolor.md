---
"@elide-dev/components": minor
"@elide-dev/code-core": minor
"@elide-dev/tokens": minor
---

Terminal colour follows the control-room palette and renders 256-colour and 24-bit output in rich colour.

- **Shell commands:** the command is bright foreground, flags a quiet blue, strings a soft teal and comments muted, instead of a stock editor theme. Amber, green and red are left for output that means them. New `--code-shell-*` tokens (dark and light) carry these colours.
- **Truecolor:** 256-colour and 24-bit SGR colours render as Display P3 values through the new `richColor()`, so a wide-gamut screen shows them deeper than sRGB can. Set `--eld-ansi-space: srgb` for exact sRGB. The 16 named colours still come from the theme, and on P3 screens they gain chroma at the same lightness.
