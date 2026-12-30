# Elide fonts

Download [elide-fonts.zip](https://github.com/elide-dev/components/releases/latest/download/elide-fonts.zip)
from the same GitHub release as the themes. Extract the entire archive.
The installers work offline, check the desktop fonts against SHA-256 hashes,
and install for the current user. Neither installer needs administrator access.

The bundle includes sixteen TrueType desktop files covering seven families and
a separate web directory. For an air-gapped machine, transfer the complete
ZIP, release checksums and the verification material together. All examples
below run without a font service.

## Install

Run one command in the extracted directory. The scripts leave identical files
alone and stop before copying if a target already contains a different font.
Check for older copies of these families installed under other filenames
beforehand. To update, remove the previous copies you installed first.

| Platform | Command | Where the files go |
| --- | --- | --- |
| macOS | `bash install.sh` | `~/Library/Fonts` |
| Linux | `bash install.sh` | `${XDG_DATA_HOME:-$HOME/.local/share}/fonts/elide` |
| Windows PowerShell | `.\install.ps1` | `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, registered under the current user's Fonts key |

Restart your editor and terminal. On Windows, sign out and back in to load
the new registrations. If script execution is restricted, select the TTFs
in `desktop` and choose [Install](https://support.microsoft.com/en-us/windows/experience/personalization/manage-fonts-in-windows)
from the Windows context menu. On macOS, [Font Book](https://support.apple.com/guide/font-book/install-and-validate-fonts-fntbk1000/mac)
can also install and validate the files. On Linux, the installer refreshes
Fontconfig when available. To remove the fonts, use Font Book, Windows
Settings → Personalization → Fonts, or delete only the listed files from
the Linux installation directory and run `fc-cache -f`.

## Choose a face

| Use | Desktop family | Files and features |
| --- | --- | --- |
| Source code in an editor | JetBrains Mono | Four static TTFs cover regular, bold, italic and bold italic. Fixed-width digits, alternative zero (`zero`), programming ligatures (`calt`). |
| Terminal | Elide Mono | Four hinted static TTFs cover regular, bold, italic and bold italic. A narrower cell than JetBrains Mono, programming ligatures (`calt`), slashed zero, and single-cell icons in the same family: Powerline, Font Awesome, Octicons, Codicons, Devicons and Material. The icon sets keep their own licenses (MIT, SIL OFL 1.1, Apache 2.0, CC BY 4.0), listed in `licenses/nerd-fonts/license-audit.md`. |
| Display headings | Instrument Sans | Upright and italic variable TTFs with weight and width, standard ligatures and `tnum`. |
| Arabic text and fallback | Noto Sans Arabic | One variable TTF with weight and width. Leave required ligatures (`rlig`) enabled for Arabic shaping. |
| Labels and prose | Inter | Upright and italic variable TTFs, optical size and weight. Tabular digits (`tnum`) and slashed zero (`zero`). |
| Headline numbers | Geist | Upright and italic variable TTFs. Proportional digits by default, optional `tnum`. No `zero` alternate. |
| Numeric columns | Google Sans Flex | One variable TTF with weight, width, slant, optical size and roundness. Supports `tnum` and `zero` together. |

The two monospace faces have different jobs. JetBrains Mono is wide and
open, which suits source code read line by line. Elide Mono fits more
columns into a terminal and carries its own icons, so one family covers the prompt and source code. In Ghostty:

```ini
font-family = Elide Mono
```

Elide Mono r3 leaves emoji such as ✅ ❌ ⚡ to the system color font. Keep
font fallback enabled. macOS supplies Apple Color Emoji and Windows supplies
Segoe UI Emoji. On Linux, install Noto Color Emoji if no color font is
available. Compare those emoji with the single-cell text symbols ✓ ✕ ⚠.
When upgrading from r1 or r2, remove the four old Elide Mono faces before running
the installer. You can keep the other families.

In VS Code set `editor.fontFamily` to `'JetBrains Mono', 'Elide Mono'` and
`terminal.integrated.fontFamily` to `'Elide Mono'`. The editor then takes
letters and ligatures from JetBrains Mono and any icon from Elide Mono.
Set `editor.fontLigatures` to `true` to join programming operators. To keep
each operator separate, set it to `false` and use `font-feature = -calt`
in Ghostty. The underlying text stays the same.

Start at the display’s native resolution with the operating system’s usual
scaling and text smoothing. Use a real bold or italic face where available.
Adjust the editor font size and line height until accents and descenders
clear the next line, then check Arabic joins with `اختبار ١٢٣`.

Compare `0O 1Il 0123456789 => != -> ┌─┐ ↑ ↓` at your normal zoom, then
check bold and italic text. Each terminal cell should stay aligned. Keep
system font fallback enabled for missing symbols or scripts. JetBrains Mono
is the original typeface, unpatched. Icons live in Elide Mono, in the
private-use code points that Nerd Fonts assigns. Check them
with `\ue0a0 \uf07b \uf023 \uf00c` in a shell's `printf`: a branch, a
folder, a lock and a check mark should each fill one cell.

- **macOS** — In Font Book, validate the fonts and resolve duplicate copies
  if a style looks wrong. Check the result on each display at its normal scale.
- **Windows** — Check the installed family in Fonts settings. If strokes
  look uneven on an LCD, use Adjust ClearType text for that display.
- **Windows** — Some terminals list only fonts installed for all users.
  If one cannot find Elide Mono, select the TTFs in `desktop` and choose
  **Install for all users**.
- **Linux** — Run `fc-match 'Elide Mono'` and
  `fc-match 'JetBrains Mono:style=Bold Italic'` to check which files win.
  If a different family appears, refresh Fontconfig and restart the application.

## Find a terminal icon

Open `icons.html` in the extracted folder. Search by name or code point and
click a tile to copy the character. The page reads Elide Mono Regular from
`desktop/` and works offline before installation. It indexes 10,616 distinct
characters from Nerd Fonts 3.5.1, including aliases. The upstream name
`oct-zap` refers to ⚡, which uses the system emoji font.

## Use the Elide mark

Search for `elide` in `icons.html` or run `printf '\ue106  Elide\n'` in Bash.
All four styles use the same upright, single-cell outline from the Elide
wordmark. The light and dark codes are aliases. Both follow the foreground
color and leave the background visible through the gaps.

| Mark height | Light theme | Dark theme |
| --- | --- | --- |
| 16 px and up | U+E106 | U+E107 |
| 12 px | U+E108 | U+E109 |
| 10 px | U+E10A | U+E10B |
| 8 px | U+E10C | U+E10D |

Choose by the visible height of the mark, roughly 60% of the font size.
Terminals do not switch codes automatically. The three smallest sizes
add a little weight to the same path.

For exact pixel sizes on the web, inline the matching SVG from `web/marks/`
and set CSS `color` on its parent. Keep the supplied width and height and
position it on whole pixels. Use `Elide-Master.svg` for larger sizes.

## Serve the web fonts

Copy `web` intact and load `web/fonts.css`. Its WOFF2 files cover the six
Fontsource families used by the component tokens, with script-specific
Unicode ranges and a variable weight axis. Use the CSS names
`JetBrains Mono Variable`, `Inter Variable`, `Geist Variable`,
`Google Sans Flex Variable`, `Instrument Sans Variable`, and
`Noto Sans Arabic Variable`. Keep a suitable system fallback in each stack.
The browser loads only the subsets needed by the page. For an offline
website, package the entire `web` directory with the app or include it in
the offline cache. Keep `font-display: swap` so text remains readable
while a face loads. Preload only a frequently used above-the-fold file if
the network trace shows a delay. Let the operating system smooth text and
check the page in both themes at 100% and 200% zoom.

The Latin WOFF2s for Inter, Geist and Google Sans Flex retain `tnum`.
The compact Latin web subsets omit the desktop `zero` alternate. For a
table that needs both tabular digits and a slashed zero, serve the full
Google Sans Flex TTF alongside the stylesheet using this optional rule.
The URL assumes the extracted directory structure.

```css
@font-face {
  font-family: "Google Sans Flex";
  src: url("../desktop/GoogleSansFlex-Variable.ttf") format("truetype");
  font-weight: 1 1000;
  font-display: swap;
}
td.numeric {
  font-family: "Google Sans Flex", system-ui, sans-serif;
  font-variant-numeric: tabular-nums slashed-zero;
}
```

Check the rendered font in browser developer tools. Compare `111`, `888`
and `000` at the same size and weight, then toggle `slashed-zero` on `0O`.
In standalone web deployments, keep the relevant notices from `licenses`
and `web/licenses` with the fonts.

## Sources

Desktop files come from [JetBrains Mono 2.304](https://github.com/JetBrains/JetBrainsMono/tree/v2.304),
[Google Fonts](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl)
and the [Elide Mono r3](https://github.com/elide-dev/components/releases/tag/font-elide-mono-r3) build.
Elide Mono is [Iosevka](https://github.com/be5invis/Iosevka) 34.10.0 built at a cell width of 550,
hinted with ttfautohint, with the Nerd Fonts icons added. Its build plan and steps are in
[`elide-mono`](https://github.com/elide-dev/components/tree/main/scripts/themes/fonts/elide-mono).
`sources.json` pins each desktop source and license by commit and SHA-256.
The web files come from [Fontsource](https://fontsource.org/) versions pinned
in the component workspace's `bun.lock`. The archive includes the SIL Open
Font License 1.1 notices for each family and Google Sans Flex trademark
guidance. The fonts retain their upstream names and licenses. Elide Mono is
a modified version of Iosevka under a new name, as its license allows, and
stays under the SIL Open Font License 1.1.
