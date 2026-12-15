import postcss from "postcss";
import { expect, it } from "vitest";
import { pruneComponentStyles } from "./style-filter";
import { badgeClasses, paginationClasses } from "./styles";

it("keeps emitted slots, lazy chunks, public hooks and negated selectors", () => {
  const { base, dot } = badgeClasses;
  const page = paginationClasses.root;
  const root = postcss.parse(`.${base},.${dot}:hover,.public{color:red}@media print{.${dot}{opacity:0}.${page}{display:flex}}:not(.${dot}){color:blue}`);
  pruneComponentStyles(root, [base, page]);
  expect(root.toString()).toBe(`.${base},.public{color:red}@media print{.${page}{display:flex}}:not(.${dot}){color:blue}`);
  expect(() => pruneComponentStyles(root, [])).toThrow(/emitted/);
});
