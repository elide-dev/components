#!/usr/bin/env bash
# A working session that uses every ANSI slot as text and as a surface, the way
# common tools do, then 24-bit ramps read from the theme. The text is fixed so a
# palette change is the only difference between captures.
set -euo pipefail
[[ ${ELIDE_THEME_CAPTURE:-} == 1 ]] || exit 1
mode=$1 theme="$2/elide-$1.ghostty"
e=$'\e'
r="$e[0m" b="$e[1m" dim="$e[2m"
fg() { printf '%s' "$e[$1m"; }
prompt() { printf '%s~/elide/components%s ❯ %s\n' "$(fg 90)" "$r" "$1"; }

prompt 'ls'
printf '%sdocs%s  %spackages%s  %sscripts%s  README.md  package.json  %sbuild.sh%s  %slatest%s -> dist/0.42.0\n\n' \
  "$b$(fg 34)" "$r" "$b$(fg 34)" "$r" "$b$(fg 34)" "$r" "$b$(fg 32)" "$r" "$b$(fg 36)" "$r"

prompt 'git status --short --branch'
printf '## %sfeat/theme-polish%s...%sorigin/feat/theme-polish%s [ahead %s2%s]\n' "$(fg 32)" "$r" "$(fg 31)" "$r" "$(fg 32)" "$r"
printf '%sM%s  scripts/themes/themes.ts\n' "$(fg 32)" "$r"
printf ' %sM%s scripts/themes/gallery.ts\n' "$(fg 31)" "$r"
printf '%s??%s scripts/themes/fixtures/shell.sh\n\n' "$(fg 31)" "$r"

prompt 'git diff scripts/themes/themes.ts'
printf '%sdiff --git a/scripts/themes/themes.ts b/scripts/themes/themes.ts%s\n' "$b" "$r"
printf '%s@@ -18,3 +18,3 @@%s export function themes(profile: Profile) {\n' "$(fg 36)" "$r"
printf '   // Use the same ANSI slots in the integrated and standalone terminals.\n'
printf '%s-  const ansi = [quiet, error, success, warning, secondary];%s\n' "$(fg 31)" "$r"
printf '%s+  const ansi = [inset, error, success, warning, blue];%s\n\n' "$(fg 32)" "$r"

prompt 'bun test packages/tokens'
printf '%s✓%s contrast %s❯ every ink reads on the background%s %s[1.20ms]%s\n' "$(fg 32)" "$r" "$dim" "$r" "$(fg 90)" "$r"
printf '%s✕%s gallery %s❯ captures are shown at their natural size%s %s[3.11ms]%s\n' "$(fg 31)" "$r" "$dim" "$r" "$(fg 90)" "$r"
printf '%s!%s 1 snapshot is %sobsolete%s\n' "$(fg 33)" "$r" "$(fg 33)" "$r"
printf ' %s1 pass%s  %s1 fail%s  %s1 warning%s  %sRan 2 tests across 2 files.%s %s[48.00ms]%s\n\n' \
  "$(fg 32)" "$r" "$(fg 31)" "$r" "$(fg 33)" "$r" "$dim" "$r" "$(fg 90)" "$r"

# Each slot as text on the default background, then on each slot as a surface.
names=(black red green yellow blue magenta cyan white)
printf '%s%-9s%s' "$dim" 'text' "$r"
for n in {0..15}; do printf '%s%3d%s' "$dim" "$n" "$r"; done
printf '\n%-9s' 'default'
for n in {0..15}; do printf '%s Aa%s' "$e[38;5;${n}m" "$r"; done
printf '\n'
for surface in {0..7}; do
  printf '%-9s' "${names[$surface]}"
  for n in {0..15}; do printf '%s Aa%s' "$e[48;5;${surface};38;5;${n}m" "$r"; done
  printf '\n'
done
printf '%-9s' 'br white'
for n in {0..15}; do printf '%s Aa%s' "$e[48;5;15;38;5;${n}m" "$r"; done
printf '\n\n'

printf 'normal  %sbold%s  %sfaint%s  %sitalic%s  %sunderline%s  %s reverse %s  %s selection %s\n' \
  "$b" "$r" "$dim" "$r" "$e[3m" "$r" "$e[4m" "$r" "$e[7m" "$r" \
  "$(awk '/^selection-background/ {h=substr($3,2); printf "\033[48;2;%d;%d;%dm", strtonum("0x" substr(h,1,2)), strtonum("0x" substr(h,3,2)), strtonum("0x" substr(h,5,2))}' "$theme")" "$r"
# What a status line or a meter draws.
printf '%s \ue0a0 main %s%s ● 2 %s%s ✕ 1 %s%s ! 1 %s%s utf-8 %s%s 48:12 %s\n\n' \
  "$e[30;46m" "$r" "$e[30;42m" "$r" "$e[97;41m" "$r" "$e[30;43m" "$r" "$e[97;40m" "$r" "$e[30;107m" "$r"

# 24-bit ramps from the background to an ink, one cell per step. A terminal
# without direct color shows bands here.
color() { awk -v key="$1" '$0 ~ "^" key " = " {print substr($3, 2)} $1 == "palette" && $3 ~ "^" key "=" {print substr($3, index($3, "#") + 1)}' "$theme" | head -1; }
ramp() {
  local from=$1 to=$2 steps=64 i
  for ((i = 0; i < steps; i++)); do
    printf '%s ' "$e[48;2;$(( (16#${from:0:2} * (steps - 1 - i) + 16#${to:0:2} * i) / (steps - 1) ));$(( (16#${from:2:2} * (steps - 1 - i) + 16#${to:2:2} * i) / (steps - 1) ));$(( (16#${from:4:2} * (steps - 1 - i) + 16#${to:4:2} * i) / (steps - 1) ))m"
  done
  printf '%s %s\n' "$r" "$3"
}
ground=$(color background)
ramp "$ground" "$(color foreground)" 'text'
ramp "$ground" "$(color 4)" 'blue'
ramp "$ground" "$(color 6)" 'teal'
ramp "$ground" "$(color 3)" 'amber'
printf '\n'

printf '%s~/elide/components%s %s✕ 1%s ❯ ' "$(fg 90)" "$r" "$(fg 33)" "$r"
touch "$HOME/.ready"
sleep 20
