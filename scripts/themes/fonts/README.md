# Elide fonts

Download [elide-fonts.zip](https://github.com/elide-dev/components/releases/latest/download/elide-fonts.zip)
from the same GitHub release as the themes. Extract the entire archive.
The installers work offline, check the desktop fonts against SHA-256 hashes,
and install for the current user. Neither installer needs administrator access.

The bundle includes thirteen TrueType desktop files covering seven families and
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
| Editor and terminal | JetBrains Mono | Four static TTFs cover regular, bold, italic and bold italic. Fixed-width digits, alternative zero (`zero`), programming ligatures (`calt`). |
| Icons in the editor and terminal | Symbols Nerd Font Mono | One TTF of single-cell icons: Powerline, Font Awesome, Octicons, Codicons, Devicons and Material. Use it after JetBrains Mono, never alone. Its icon sets keep their own licenses (MIT, SIL OFL 1.1, Apache 2.0, CC BY 4.0), listed in `licenses/nerd-fonts/license-audit.md`. |
| Display headings | Instrument Sans | Upright and italic variable TTFs with weight and width, standard ligatures and `tnum`. |
| Arabic text and fallback | Noto Sans Arabic | One variable TTF with weight and width. Leave required ligatures (`rlig`) enabled for Arabic shaping. |
| Labels and prose | Inter | Upright and italic variable TTFs, optical size and weight. Tabular digits (`tnum`) and slashed zero (`zero`). |
| Headline numbers | Geist | Upright and italic variable TTFs. Proportional digits by default, optional `tnum`. No `zero` alternate. |
| Numeric columns | Google Sans Flex | One variable TTF with weight, width, slant, optical size and roundness. Supports `tnum` and `zero` together. |

Name JetBrains Mono first and Symbols Nerd Font Mono second. Letters, digits
and ligatures then come from JetBrains Mono, and only the icons it lacks come
from the symbol face. In Ghostty, repeat the key:

```ini
font-family = JetBrains Mono
font-family = Symbols Nerd Font Mono
```

In VS Code set both `editor.fontFamily` and `terminal.integrated.fontFamily`
to `'JetBrains Mono', 'Symbols Nerd Font Mono'`.
Set `editor.fontLigatures` to `true` to join programming operators. To keep
each operator separate, set it to `false` and use `font-feature = -calt`
in Ghostty. The underlying text stays the same.

Start at the display’s native resolution with the operating system’s usual
scaling and text smoothing. Use a real bold or italic face where available.
Adjust the editor font size and line height until accents and descenders
clear the next line, then check Arabic joins with `اختبار ١٢٣`.

Compare `0O 1Il 0123456789 => != -> ┌─┐ ↑ ↓` at your normal zoom, then
check bold and italic text. Each terminal cell should stay aligned. Keep
system font fallback enabled for missing symbols or scripts. The text faces
are the original typefaces, unpatched. Icons live in the separate symbol
face, in the private-use code points that Nerd Fonts assigns. Check them
with `\ue0a0 \uf07b \uf023 \uf00c` in a shell's `printf`: a branch, a
folder, a lock and a check mark should each fill one cell.

- **macOS** — In Font Book, validate the fonts and resolve duplicate copies
  if a style looks wrong. Check the result on each display at its normal scale.
- **Windows** — Check the installed family in Fonts settings. If strokes
  look uneven on an LCD, use Adjust ClearType text for that display.
- **Linux** — Run `fc-match 'JetBrains Mono'` and
  `fc-match 'JetBrains Mono:style=Bold Italic'` to check which files win.
  If a different family appears, refresh Fontconfig and restart the application.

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

Desktop files come from [JetBrains Mono 2.304](https://github.com/JetBrains/JetBrainsMono/tree/v2.304)
and [Google Fonts](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl).
`sources.json` pins each desktop source and license by commit and SHA-256.
The web files come from [Fontsource](https://fontsource.org/) versions pinned
in the component workspace's `bun.lock`. The archive includes the SIL Open
Font License 1.1 notices for each family and Google Sans Flex trademark
guidance. The fonts retain their upstream names and licenses.
