import { parseSurface, type Chart, type Button, type Select, type Field, type Item, type Message, type Form } from "./model";
import type { DynamicImageJson, DynamicChoiceJson } from "../contracts/gen/elide/components/v1/dynamic_pb";

export interface Bindings {
  actions?: ReadonlyMap<string, string>;
  resources?: ReadonlyMap<string, string>;
}

function requireLimit(ok: boolean, subject: string) {
  if (!ok) throw new Error("Invalid Discord " + subject);
}

function bounded(text: string, max: number) {
  requireLimit(text.length <= max, "text length");
  return text;
}

function options(choices: DynamicChoiceJson[], min: number, max: number, defaults: number) {
  requireLimit(choices.length >= min && choices.length <= max &&
    new Set(choices.map(c => c.value)).size === choices.length &&
    choices.filter(c => c.selected).length <= defaults, "options");
  return choices.map(c => ({
    label: bounded(c.label!, 100), value: bounded(c.value!, 100),
    ...(c.description && { description: bounded(c.description, 100) }),
    ...(c.selected && { default: true }),
  }));
}

// A chart is one Text Display. Keep the title, scale and exact values in
// the same code fence so they survive text-only transcripts and copying.
function chartText({ title, unit, style, values, labels }: Chart) {
  function caption(value: string, limit: number) {
    requireLimit(value.length <= limit && !/[\p{Cc}\p{Zl}\p{Zp}\u0060\u202a-\u202e\u2066-\u2069]/u.test(value), "chart label");
    return value.trim();
  }
  const lines = ["\u0060\u0060\u0060", caption(title, 64) + " · " + caption(unit, 24)];
  const names = labels?.map(label => caption(label, 24));
  requireLimit(!names || names.length === values.length, "chart labels");
  const min = Math.min(...values), max = Math.max(...values);
  if (style === "DYNAMIC_CHART_STYLE_BAR") {
    requireLimit(min >= 0 && values.length <= 10, "bar values");
    const categories = names ?? values.map((_, i) => "#" + (i + 1));
    const width = Math.max(...categories.map(name => name.length));
    for (const [i, value] of values.entries()) {
      const ticks = value === 0 ? 0 : Math.max(1, Math.round(value / max * 80));
      const bar = "█".repeat(Math.floor(ticks / 8)) + " ▏▎▍▌▋▊▉".charAt(ticks % 8).trim();
      lines.push(categories[i]!.padEnd(width) + "  " + bar.padEnd(10) + "  " + value);
    }
    lines.push(max === 0 ? "All zero" : "Scale 0 – " + max);
  } else {
    requireLimit(values.length >= 2, "sparkline values");
    const span = max - min;
    // Halve first when the difference between two finite endpoints overflows.
    const symbols = values.map(value => {
      if (!span) return "─";
      const ratio = Number.isFinite(span) ? (value - min) / span :
        (value / 2 - min / 2) / (max / 2 - min / 2);
      return "▁▂▃▄▅▆▇█"[Math.round(7 * ratio)];
    });
    lines.push(symbols.join(""));
    if (names) lines.push(names[0] + " → " + names.at(-1));
    lines.push("Last " + values.at(-1) + " · Min " + min + " · Max " + max);
  }
  return [...lines, "\u0060\u0060\u0060"].join("\n");
}

function compiler(host: Bindings) {
  const ids = new Set<string>();
  let count = 0;
  let characters = 0;

  function id(key: string) {
    const handle = host.actions?.get(key);
    if (!handle?.trim() || handle.length > 100 || ids.has(handle)) throw new Error("Invalid or duplicate action");
    ids.add(handle);
    return handle;
  }

  function resource(key: string, file = false) {
    const url = host.resources?.get(key);
    if (!url || (file ? !/^attachment:\/\/[\w.-]+$/.test(url) :
      !URL.canParse(url) || new URL(url).protocol !== "https:")) throw new Error("Invalid resource");
    return url;
  }

  function button(b: Button) {
    const common = { type: 2 as const, label: bounded(b.label, 80), ...(b.disabled && { disabled: true }) };
    if (b.link) {
      requireLimit(!b.tone, "link tone");
      return { ...common, style: 5, url: bounded(resource(b.link), 512) };
    }
    const style = b.tone === "DYNAMIC_TONE_PRIMARY" ? 1 : b.tone === "DYNAMIC_TONE_SUCCESS" ? 3 :
      b.tone === "DYNAMIC_TONE_DANGER" ? 4 : 2;
    return { ...common, style, custom_id: id(b.action!) };
  }

  function select(s: Select, required?: boolean) {
    const min = s.minimum ?? (required === false ? 0 : 1);
    const max = s.maximum ?? 1;
    requireLimit(max >= 1 && min <= max && max <= (s.choices?.options?.length ?? 25) &&
      (required === undefined || (!s.disabled && required === (min > 0))), "selection range");
    const common = {
      custom_id: id(s.action), min_values: min, max_values: max,
      ...(s.placeholder && { placeholder: bounded(s.placeholder, 150) }),
      ...((s.disabled && required === undefined) && { disabled: true }),
      ...(required !== undefined && { required }),
    };
    if (s.choices) return { ...common, type: 3 as const, options: options(s.choices.options, 1, 25, max) };
    const type = { DYNAMIC_ENTITY_USER: 5, DYNAMIC_ENTITY_ROLE: 6, DYNAMIC_ENTITY_MENTIONABLE: 7,
      DYNAMIC_ENTITY_CHANNEL: 8, DYNAMIC_ENTITY_UNSPECIFIED: 0 } as const;
    return { ...common, type: type[s.entity] };
  }

  function control(f: Field) {
    const required = !f.optional;
    if (f.select) return select(f.select, required);
    if (f.input) {
      const i = f.input;
      const min = i.minimum ?? 0;
      const max = i.maximum ?? 4000;
      requireLimit(min <= max && max >= 1 && max <= 4000, "input length");
      return { type: 4 as const, custom_id: id(i.name), style: i.multiline ? 2 : 1,
        required, min_length: min, max_length: max,
        ...(i.placeholder && { placeholder: bounded(i.placeholder, 100) }),
        ...(i.value && { value: bounded(i.value, max) }) };
    }
    if (f.upload) {
      const max = f.upload.maximum ?? 1;
      requireLimit(max >= 1 && max <= 10, "upload count");
      return { type: 19 as const, custom_id: id(f.upload.name), required, min_values: required ? 1 : 0, max_values: max };
    }
    if (f.toggle) return { type: 23 as const, custom_id: id(f.toggle.name), default: !!f.toggle.checked };
    const group = (f.radio ?? f.checks)!;
    return { type: f.radio ? 21 as const : 22 as const, custom_id: id(group.name), required,
      ...(!f.radio && !required && { min_values: 0 }), options: options(group.options, f.radio ? 2 : 1, 10, f.radio ? 1 : 10) };
  }

  function field(f: Field) {
    return { type: 18 as const, label: bounded(f.label, 45), component: control(f),
      ...(f.description && { description: bounded(f.description, 100) }) };
  }

  function image(i: DynamicImageJson) {
    return { media: { url: resource(i.resource!) }, description: bounded(i.alt!, 1024), spoiler: !!i.spoiler };
  }

  function budget(n = 1) {
    count += n;
    requireLimit(count <= 40, "component count");
  }

  function text(content: string) {
    characters += content.length;
    requireLimit(characters <= 4000, "message length");
    return { type: 10 as const, content };
  }

  function actions(buttons: Button[]) {
    requireLimit(buttons.length <= 5, "button count");
    budget(buttons.length);
    return { type: 1 as const, components: buttons.map(button) };
  }

  function item(i: Item) {
    budget();
    if (i.actions) return actions(i.actions.buttons);
    if (i.select) {
      budget();
      return { type: 1 as const, components: [select(i.select)] };
    }
    if (i.divider) return { type: 14 as const, divider: !i.divider.hidden, spacing: i.divider.large ? 2 : 1 };
    if (i.section) {
      const s = i.section;
      requireLimit(s.paragraphs.length <= 3, "section size");
      budget(s.paragraphs.length + 1);
      return { type: 9 as const, components: s.paragraphs.map(text),
        accessory: s.button ? button(s.button) : { type: 11 as const, ...image(s.thumbnail) } };
    }
    if (i.gallery) {
      requireLimit(i.gallery.images.length <= 10, "gallery size");
      return { type: 12 as const, items: i.gallery.images.map(image) };
    }
    if (i.file) return { type: 13 as const, file: { url: resource(i.file, true) } };
    if (i.chart) return text(chartText(i.chart));
    if (i.progress) {
      const n = i.progress.percent;
      requireLimit(n <= 100, "percent");
      const filled = Math.round(n / 10);
      return text(i.progress.label + "  " + "▰".repeat(filled) + "▱".repeat(10 - filled) + "  " + n + "%");
    }
    if (i.table) {
      const columns = i.table.columns;
      const rows = [columns, ...i.table.rows.map(r => r.cells)];
      requireLimit(rows.every(row => row.length === columns.length), "table width");
      const widths = columns.map((_, k) => Math.max(...rows.map(row => row[k]!.length)));
      return text("\u0060\u0060\u0060\n" + rows.map(row => row.map((cell, k) =>
        cell.replace(/[\r\n\u0060]/g, " ").padEnd(widths[k]!)).join("  ").trimEnd()).join("\n") + "\n\u0060\u0060\u0060");
    }
    return text(i.heading ? "## " + i.heading : i.text!);
  }

  function block(b: Message["blocks"][number]) {
    if (b.item) return item(b.item);
    budget();
    const accent = b.card.accent;
    requireLimit(accent === undefined || accent <= 0xffffff, "accent");
    return { type: 17 as const, ...(accent !== undefined && { accent_color: accent }), components: b.card.items.map(item) };
  }
  return { block, field, id, actions };
}

export function discordMessage(message: Message, host: Bindings = {}) {
  parseSurface({ message });
  return { flags: 32768 as const, allowed_mentions: { parse: [] as never[] },
    components: message.blocks.map(compiler(host).block) };
}

export function discordModal(form: Form, host: Bindings) {
  parseSurface({ form });
  requireLimit(form.fields.length <= 5, "field count");
  const render = compiler(host);
  return { title: bounded(form.title, 45), custom_id: render.id(form.submit), components: form.fields.map(render.field) };
}

/** A standalone action row can also accompany a legacy content or embed response. */
export function discordButtons(buttons: Button[], host: Bindings) {
  parseSurface({ message: { blocks: [{ item: { actions: { buttons } } }] } });
  return compiler(host).actions(buttons);
}
