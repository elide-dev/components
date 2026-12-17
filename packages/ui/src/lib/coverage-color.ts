// Absolute coverage runs red, amber, green, from the theme's --coverage-low,
// --coverage-partial and --coverage-met, so color-vision settings apply.
// Marks get their color in coverage.css (.eld-coverage-mark), from a covered
// fraction; this is the same range as one gradient, at the default stops.
export const coverageScale =
  "linear-gradient(to right in oklch, var(--coverage-low), var(--coverage-partial) 50%, var(--coverage-met) 80%)";
