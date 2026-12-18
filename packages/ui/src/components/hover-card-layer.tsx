import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { placeHoverCard } from "../lib/hover-placement";
import { hoverCardClasses as css } from "../lib/styles/hover-card";
import { cn } from "../lib/utils";
import { HoverCard, type HoverCardLabels, type HoverCardModel } from "./hover-cards";

/**
 * What a target shows, from the report's data. `kind` and `id` are the two halves of the target's
 * `data-eld-card="<kind>:<id>"`; an id may itself contain colons. Return undefined for no card.
 */
export type HoverCardResolver = (kind: string, id: string) => HoverCardModel | undefined;

export interface HoverCardLayerProps {
  resolve: HoverCardResolver;
  /** Translations of any of `hoverCardLabels`. */
  labels?: Partial<HoverCardLabels> | undefined;
  /** Milliseconds a pointer rests on a target before its card opens. Moving on from an open card is instant. */
  openDelay?: number | undefined;
  /** Milliseconds after the pointer leaves a target before its card closes. */
  closeDelay?: number | undefined;
  /**
   * Blurs and fades the page just around an open card, never over its target, so the card reads cleanly over a
   * dense graphic. Tune it with the `--eld-hover-halo-reach`, `--eld-hover-halo-blur` and `--eld-hover-halo-fade`
   * custom properties.
   */
  halo?: boolean | undefined;
  className?: string | undefined;
}

interface Shown {
  anchor: HTMLElement;
  kind: string;
  id: string;
}

const TARGET = "[data-eld-card]";
const PLAIN = "[title],[data-eld-hint]";
/** Where a target's plain hint waits while its card stands in for it. */
const HELD = "data-eld-card-hint";
/** After a card closes, the next target opens without the delay for this long. */
const WARM = 300;

function parse(anchor: HTMLElement): { kind: string; id: string } | undefined {
  const value = anchor.getAttribute("data-eld-card") ?? "";
  const colon = value.indexOf(":");
  return colon > 0 ? { kind: value.slice(0, colon), id: value.slice(colon + 1) } : undefined;
}

/** A target's own short hints step aside for its card, so the page's `HintLayer` and the browser do not double it. */
function hold(anchor: HTMLElement) {
  for (const el of [anchor, ...anchor.querySelectorAll<HTMLElement>(PLAIN)]) {
    const hint = el.getAttribute("title") || el.getAttribute("data-eld-hint");
    if (hint === null) continue;
    if (hint) el.setAttribute(HELD, hint);
    el.removeAttribute("title");
    el.removeAttribute("data-eld-hint");
  }
}

function release(root: ParentNode & Node) {
  const held = [...root.querySelectorAll<HTMLElement>(`[${HELD}]`)];
  if (root instanceof HTMLElement && root.hasAttribute(HELD)) held.push(root);
  for (const el of held) {
    el.setAttribute("data-eld-hint", el.getAttribute(HELD)!);
    el.removeAttribute(HELD);
  }
}

/**
 * One rich hover card for every target on the page. A target declares itself with `data-eld-card="<kind>:<id>"`, and
 * the layer asks `resolve` for that target's model, so a card is drawn from the report's data and thousands of
 * targets cost one mounted card. It opens when a pointer rests on a target, on keyboard focus and on a tap; it closes
 * when the pointer leaves, on Escape, on a press and when the page scrolls. The card sits beside its target, never
 * over it: above or below by default, or left and right with `data-eld-card-side="inline"` (the default for coverage
 * tiles), leaving the target's graphic (`data-eld-graphic`) through its nearer edge.
 *
 * Mount it once per page, beside `HintLayer`: plain `title` hints keep working wherever `resolve` gives no card.
 */
export function HoverCardLayer({ resolve, labels, openDelay = 150, closeDelay = 80, halo = true, className }: HoverCardLayerProps) {
  const id = useId();
  const [shown, setShown] = useState<Shown | null>(null);
  // Bumped to place the card again where it stays open through a scroll.
  const [placed, setPlaced] = useState(0);
  const layer = useRef<HTMLDivElement>(null);
  const settings = useRef({ resolve, openDelay, closeDelay });
  useLayoutEffect(() => { settings.current = { resolve, openDelay, closeDelay }; });
  const close = useRef<() => void>(() => {});

  // Listening from the commit, not after paint, so a pointer already moving when the layer mounts is not missed.
  useLayoutEffect(() => {
    let current: HTMLElement | null = null;
    let via: "pointer" | "focus" | "touch" = "pointer";
    let pending: HTMLElement | null = null;
    // Closed by Escape or a press: it stays closed until the pointer or focus goes elsewhere.
    let dismissed: HTMLElement | null = null;
    let keyboard = true;
    let closedAt = -Infinity;
    let openTimer: ReturnType<typeof setTimeout> | undefined;
    let closeTimer: ReturnType<typeof setTimeout> | undefined;

    const describe = (el: HTMLElement, on: boolean) => {
      const rest = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(token => token && token !== id);
      if (on) rest.push(id);
      if (rest.length) el.setAttribute("aria-describedby", rest.join(" "));
      else el.removeAttribute("aria-describedby");
    };
    const cancel = () => {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      openTimer = closeTimer = undefined;
      pending = null;
    };
    const hide = () => {
      cancel();
      if (!current) return;
      describe(current, false);
      current = null;
      closedAt = performance.now();
      setShown(null);
    };
    close.current = hide;
    const show = (anchor: HTMLElement, how: typeof via) => {
      cancel();
      const key = parse(anchor);
      if (!key || !anchor.isConnected) return hide();
      if (anchor !== current) {
        if (current) describe(current, false);
        describe(anchor, true);
        current = anchor;
      }
      via = how;
      setShown(now => now && now.anchor === anchor && now.kind === key.kind && now.id === key.id ? now : { anchor, ...key });
    };
    /** The target under an event that has a card, with its plain hints set aside; a target without one keeps them. */
    const target = (event: Event) => {
      const anchor = event.target instanceof Element ? event.target.closest<HTMLElement>(TARGET) : null;
      const key = anchor && parse(anchor);
      if (!anchor || !key) return null;
      if (!settings.current.resolve(key.kind, key.id)) {
        release(anchor);
        return null;
      }
      hold(anchor);
      return anchor;
    };
    /** Opens the card for `anchor` once the pointer has rested there. */
    const wait = (anchor: HTMLElement) => {
      pending = anchor;
      openTimer = setTimeout(() => show(anchor, "pointer"), settings.current.openDelay);
    };
    const leave = () => {
      clearTimeout(openTimer);
      openTimer = undefined;
      pending = null;
      dismissed = null;
      if (current && via !== "focus" && closeTimer === undefined) closeTimer = setTimeout(hide, settings.current.closeDelay);
    };
    const over = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (current && !current.isConnected) hide();
      const anchor = target(event);
      if (!anchor) return leave();
      if (anchor === dismissed) return;
      dismissed = null;
      clearTimeout(closeTimer);
      closeTimer = undefined;
      if (anchor === current || anchor === pending) return;
      clearTimeout(openTimer);
      pending = null;
      // From one open card to the next, or just after one closed, there is nothing to wait for.
      if (current || performance.now() - closedAt < WARM || settings.current.openDelay <= 0) return show(anchor, "pointer");
      wait(anchor);
    };
    const out = (event: PointerEvent) => { if (event.pointerType !== "touch") leave(); };
    const down = (event: PointerEvent) => {
      keyboard = false;
      const anchor = target(event);
      if (event.pointerType === "touch") {
        if (anchor && anchor !== current) show(anchor, "touch");
        else hide();
        return;
      }
      // A press acts on the target; its card has said what it had to.
      hide();
      dismissed = anchor;
    };
    const focus = (event: FocusEvent) => {
      const anchor = target(event);
      if (!keyboard) return;
      if (anchor) show(anchor, "focus");
      else if (via === "focus") hide();
    };
    const blur = () => { if (via === "focus") hide(); };
    const key = (event: KeyboardEvent) => {
      keyboard = true;
      if (event.key !== "Escape" || (!current && !pending)) return;
      dismissed = current ?? pending;
      hide();
    };
    // A scroll moves the target from under a pointer, so the card goes; under keyboard focus it follows its target.
    const scroll = () => {
      if (!current) return cancel();
      const rect = current.getBoundingClientRect();
      const visible = rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
      if (via === "focus" && visible) setPlaced(count => count + 1);
      else hide();
    };

    // Capture, so a target's plain hints are set aside before any other layer reads them.
    document.addEventListener("pointerover", over, true);
    document.addEventListener("pointerdown", down, true);
    document.documentElement.addEventListener("pointerleave", out);
    document.addEventListener("focusin", focus, true);
    document.addEventListener("focusout", blur, true);
    document.addEventListener("keydown", key, true);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", hide);
    return () => {
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      hide();
      release(document);
      document.removeEventListener("pointerover", over, true);
      document.removeEventListener("pointerdown", down, true);
      document.documentElement.removeEventListener("pointerleave", out);
      document.removeEventListener("focusin", focus, true);
      document.removeEventListener("focusout", blur, true);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", hide);
    };
  }, [id]);

  // Resolved as it draws, so an open card follows the report's data.
  const model = shown ? resolve(shown.kind, shown.id) : undefined;
  const gone = shown !== null && !model;
  useEffect(() => { if (gone) close.current(); }, [gone]);

  // Position is set on the element's style object, never as a style attribute, so a strict style policy allows it.
  useLayoutEffect(() => {
    const el = layer.current;
    if (!el || !shown || !model) return;
    const { anchor } = shown;
    const graphic = anchor.closest<HTMLElement>("[data-eld-graphic]");
    const side = anchor.getAttribute("data-eld-card-side");
    const { width, height } = el.getBoundingClientRect();
    const place = placeHoverCard({
      anchor: anchor.getBoundingClientRect(),
      card: { width, height },
      viewport: { width: window.innerWidth, height: window.innerHeight },
      within: graphic && graphic !== anchor ? graphic.getBoundingClientRect() : undefined,
      prefer: side === "inline" || side === "block" ? side : model.kind.startsWith("coverage") ? "inline" : "block",
    });
    el.style.setProperty("left", `${Math.round(place.left)}px`);
    // A sheet holds to its edge of the viewport, whatever height its full width gives the card.
    if (place.sheet === "bottom") {
      el.style.setProperty("top", "auto");
      el.style.setProperty("bottom", "8px");
    } else {
      el.style.setProperty("top", `${Math.round(place.top)}px`);
      el.style.removeProperty("bottom");
    }
    el.dataset["side"] = place.side;
    if (place.sheet) el.dataset["sheet"] = place.sheet;
    else delete el.dataset["sheet"];
    // The target's rectangle, a little larger, relative to the card: the halo leaves it out.
    const origin = el.getBoundingClientRect(), target = anchor.getBoundingClientRect();
    for (const [name, value] of [["x", target.left - origin.left - 2], ["y", target.top - origin.top - 2],
      ["w", target.width + 4], ["h", target.height + 4]] as const) el.style.setProperty(`--hole-${name}`, `${Math.round(value)}px`);
  }, [shown, model, placed]);

  return (
    <div ref={layer} id={id} role="tooltip" hidden={!model} className={cn(css.layer, className)}>
      {model && halo && <div aria-hidden data-halo="" className={css.halo} />}
      {model && <HoverCard model={model} labels={labels} />}
    </div>
  );
}
