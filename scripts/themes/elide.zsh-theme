# Elide prompt. It uses the terminal's ANSI colors, so it follows light and dark mode.
# Every symbol is in JetBrains Mono and Elide Mono. No icon font is needed.
setopt prompt_subst

# A failed command leaves a mark and its status. Amber asks for a look.
# Red is kept for a process that a fault killed.
_elide_status() {
  local code=$?
  (( code )) || return
  local color=yellow
  case $code in 132|134|135|136|137|139) color=red ;; esac
  print -n "%F{$color}✕ $code%f "
}

# The path is quieter than the mark. The caret alone carries the action color,
# so one place on the screen shows where you act.
PROMPT='%F{8}%~%f $(_elide_status)❯ '
