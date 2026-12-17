import { qualifiedNameClasses as css } from "./styles/qualified-name";
import { Fragment } from "react";

/**
 * A dotted name set as code: package segments quiet, type segments (capitalized) in the type color, as signatures
 * show them. `example.runtime.PlanCatalog` reads as a package and the type in it.
 */
export function QualifiedName({ name }: { name: string }) {
  const parts = name.split(/(\.)/);
  return <bdi className={css.qname}>
    {parts.map((part, i) => part === "."
      ? <Fragment key={i}>.</Fragment>
      : <span key={i} data-token={/^\p{Lu}/u.test(part) ? "type" : "namespace"}>{part}</span>)}
  </bdi>;
}
