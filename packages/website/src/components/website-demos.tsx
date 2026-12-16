import { useEffect, useRef, useState, type ReactNode } from "react";
import { websiteClasses as css } from "../lib/styles/website";
import { cn } from "@elide-dev/components";
import { useMessages } from "@elide-dev/components/i18n";
import { CopyCommand } from "@elide-dev/components/components/copy-command";
import type { CopyAction } from "@elide-dev/components/components/copy-button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@elide-dev/components/components/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@elide-dev/components/components/tabs";
import { prefersReducedMotion } from "@elide-dev/components/components/use-playback";

export interface DemoDeckProps {
  label: string;
  items: readonly { id: string; label: string; content: ReactNode }[];
  /** Control from the host to advance on recording completion. */
  value?: string;
  onValueChange?: (id: string) => void;
  className?: string;
}

/** Keep all panels in one grid cell so recordings retain state and tabs don't shift the page. */
export function DemoDeck({ label, items, value, onValueChange, className }: DemoDeckProps) {
  const [selected, setSelected] = useState<string>();
  const active = items.find(item => item.id === (value ?? selected)) ?? items[0];
  if (!active) return null;
  return (
    <Tabs className={cn(css.deck, className)} value={active.id} onValueChange={id => {
      if (typeof id !== "string") return;
      setSelected(id);
      onValueChange?.(id);
    }}>
      <div className={css.scroller}>
        <TabsList aria-label={label}>
          {items.map(item => <TabsTrigger key={item.id} value={item.id}>{item.label}</TabsTrigger>)}
        </TabsList>
      </div>
      <div className={css.panels}>
        {items.map(item => (
          <TabsContent keepMounted key={item.id} value={item.id} aria-hidden={item !== active}>{item.content}</TabsContent>
        ))}
      </div>
    </Tabs>
  );
}

export interface InstallChooserProps {
  label: string;
  methods: readonly { id: string; label: string; command: string; prompt?: string; details?: ReactNode }[];
  value?: string;
  onValueChange?: (id: string) => void;
  onCopyAction?: (method: string, action: CopyAction, button: HTMLButtonElement) => void;
  className?: string;
}

export function InstallChooser({ methods, onCopyAction, ...props }: InstallChooserProps) {
  return <DemoDeck {...props} items={methods.map(({ id, label, command, prompt, details }) => ({
    id, label,
    content: <>
      <CopyCommand command={command} prompt={prompt} onCopyAction={(action, button) => onCopyAction?.(id, action, button)} />
      {details}
    </>,
  }))} />;
}

export interface EditorFrameProps {
  title: string;
  tools?: ReactNode;
  children: ReactNode;
  status?: ReactNode;
  className?: string;
}

export function EditorFrame({ title, tools, children, status, className }: EditorFrameProps) {
  return (
    <div className={cn(css.editor, className)}>
      <div className={css.toolbar}><strong>{title}</strong>{tools}</div>
      {children}
      {status && <div className={css.toolbar}>{status}</div>}
    </div>
  );
}

export interface MediaDialogProps {
  title: string;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
}

export function MediaDialog({ title, trigger, children, className }: MediaDialogProps) {
  return (
    <Dialog>
      <DialogTrigger className={css.watch}>{trigger}</DialogTrigger>
      <DialogContent className={cn(css.media, className)}>
        <DialogTitle>{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export interface StatCarouselProps {
  label: string;
  items: readonly { id: string; label: string; value: ReactNode; detail?: ReactNode }[];
  /** No rotation unless a positive delay is provided. */
  intervalMs?: number;
  className?: string;
}

export function StatCarousel({ label, items, intervalMs = 0, className }: StatCarouselProps) {
  const root = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const messages = useMessages().terminal;
  const rotate = intervalMs > 0 && items.length > 1;
  useEffect(() => {
    const node = root.current;
    if (!node || !rotate) return;
    if (prefersReducedMotion()) setPaused(true);
    let inView = true;
    const update = () => setVisible(inView && !document.hidden);
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(([entry]) => {
      if (!entry) return;
      inView = entry.isIntersecting;
      update();
    }) : undefined;
    if (observer) observer.observe(node);
    else update();
    document.addEventListener("visibilitychange", update);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [rotate]);
  useEffect(() => {
    if (!rotate || paused || hovered || !visible) return;
    const timer = setInterval(() => setIndex(i => (i + 1) % items.length), intervalMs);
    return () => clearInterval(timer);
  }, [rotate, intervalMs, paused, hovered, visible, items.length]);
  const item = items[index] ?? items[0];
  if (!item) return null;
  return (
    <div ref={root} role="group" aria-label={label} className={cn(css.stat, className)}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={event => { if (event.target.dataset["rotation"] === undefined) setPaused(true); }}>
      <div aria-live={paused || !rotate ? "polite" : "off"}>
        <strong>{item.value}</strong>
        <div>{item.label}</div>
        {item.detail}
      </div>
      {items.length > 1 && <div className={css.pager}>
        {rotate && <button type="button" data-rotation="" onClick={() => setPaused(!paused)}>{paused ? messages.play : messages.pause}</button>}
        {items.map((entry, i) => (
          <button key={entry.id} type="button" aria-label={entry.label} aria-pressed={item.id === entry.id}
            onClick={() => { setIndex(i); setPaused(true); }} />
        ))}
      </div>}
    </div>
  );
}
