import { ElideMark, ElideWordmark } from "@elide-dev/brand/logo";

/** The docs navigation pairs the filled badge with the wide wordmark. */
export function NavLogo() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
      <ElideMark />
      <ElideWordmark aria-hidden />
    </span>
  );
}
