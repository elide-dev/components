import { useId, useLayoutEffect, useRef, useState } from "react";
import { hintLayerClasses as css } from "../lib/styles/hint-layer";

interface Shown {
  text: string;
  /** The rectangle the card keeps clear of: the graphic the element sits in, or the element. */
  clear: DOMRect;
  /** Horizontal center to align with: the element's. */
  center: number;
}

const HINTED = "[title],[data-eld-hint]";
const GAP = 6;
const MARGIN = 8;

/**
 * One hover card for every short hint on the page. An element's `title` (or `data-eld-hint`) opens it on hover, on
 * keyboard focus and on a tap, where a native title never would. The card sits above or below the element, outside
 * the graphic the element belongs to (`data-eld-graphic`), so it never covers what the reader is comparing. Mount it
 * once per page; the elements need nothing else.
 */
export function HintLayer() {
  const id = useId();
  const [shown, setShown] = useState<Shown | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  // Listening from the commit, not after paint, so a pointer already moving when the layer mounts is not missed.
  useLayoutEffect(() => {
    let current: HTMLElement | null = null;
    // Keep the hint in a data attribute while the card shows, so the browser's own tooltip does not double it.
    const text = (el: HTMLElement) => {
      const title = el.getAttribute("title");
      if (title !== null) {
        if (title) el.dataset["eldHint"] = title;
        el.removeAttribute("title");
      }
      return el.dataset["eldHint"] ?? "";
    };
    // A live reading can change while its short form stays the same. Watch only the open hint.
    const updates = new MutationObserver(() => {
      const el = current;
      hide();
      if (el?.isConnected) show(el);
    });
    const show = (el: HTMLElement) => {
      if (el === current) return;
      hide();
      const hint = text(el);
      if (!hint) return;
      current = el;
      updates.observe(el, { attributes: true, attributeFilter: ["data-eld-hint", "title"] });
      el.setAttribute("aria-describedby", [el.getAttribute("aria-describedby"), id].filter(Boolean).join(" "));
      const rect = el.getBoundingClientRect();
      const graphic = el.closest<HTMLElement>("[data-eld-graphic]");
      setShown({ text: hint, clear: graphic && graphic !== el ? graphic.getBoundingClientRect() : rect, center: rect.left + rect.width / 2 });
    };
    function hide() {
      updates.disconnect();
      if (current) {
        const rest = (current.getAttribute("aria-describedby") ?? "").split(" ").filter(token => token && token !== id);
        if (rest.length) current.setAttribute("aria-describedby", rest.join(" "));
        else current.removeAttribute("aria-describedby");
      }
      current = null;
      setShown(null);
    }
    const hinted = (target: EventTarget | null) =>
      target instanceof Element ? target.closest<HTMLElement>(HINTED) : null;
    const over = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const el = hinted(event.target);
      if (el) show(el);
      else hide();
    };
    const tap = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      const el = hinted(event.target);
      if (el && el !== current) show(el);
      else hide();
    };
    // A control that wraps a hinted part, such as a link around a truncated message, shows that part's hint.
    const focus = (event: FocusEvent) => {
      const el = hinted(event.target) ?? (event.target instanceof Element ? event.target.querySelector<HTMLElement>(HINTED) : null);
      if (el) show(el);
    };
    // A finger leaves the page after every tap, which must not close the hint the tap opened.
    const leave = (event: PointerEvent) => { if (event.pointerType !== "touch") hide(); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") hide(); };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerdown", tap);
    document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", hide);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      hide();
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", tap);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [id]);

  // Above the clear area when it fits, below it otherwise; held inside the viewport.
  useLayoutEffect(() => {
    const el = card.current;
    if (!shown || !el) { setPlace(null); return; }
    const { width, height } = el.getBoundingClientRect();
    const above = shown.clear.top - GAP - height;
    const below = shown.clear.bottom + GAP;
    const top = above >= MARGIN || below + height > window.innerHeight - MARGIN ? Math.max(MARGIN, above) : below;
    const left = Math.min(Math.max(MARGIN, shown.center - width / 2), window.innerWidth - MARGIN - width);
    setPlace({ left, top });
  }, [shown]);

  return (
    <div ref={card} id={id} role="tooltip" hidden={!shown} className={css.card}
      style={place ? { left: place.left, top: place.top } : { left: 0, top: 0, visibility: "hidden" }}>
      {shown?.text}
    </div>
  );
}
