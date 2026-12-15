import { schemaFieldInspectorClasses as css } from "../lib/styles/schema-field-inspector";
import { useState } from "react";
import { control, linkStyle, panel } from "../lib/explorer-styles";
import { cn } from "../lib/utils";

export interface InspectedField {
  number: number;
  name: string;
  type: string;
  defaultJson?: string;
  /** JSON literal supplied by the host. Omit for an absent field. */
  valueJson?: string;
  /** Fully qualified message identity. */
  reference?: string;
  choices?: readonly string[];
}

export interface InspectedSchema {
  revision: string;
  messages: readonly { id: string; example: string; fields: readonly InspectedField[] }[];
}

export interface SchemaFieldInspectorProps {
  before: InspectedSchema;
  after: InspectedSchema;
  labels: Record<"message" | "field" | "present" | "absent" | "defaultValue" | "changed" | "removed" |
    "added" | "preview" | "missing" | "choices", string>;
  className?: string;
}

function change(before?: InspectedField, after?: InspectedField) {
  if (!before) return "added";
  if (!after) return "removed";
  if (before.type !== after.type || before.name !== after.name || before.reference !== after.reference ||
    before.defaultJson !== after.defaultJson || JSON.stringify(before.choices) !== JSON.stringify(after.choices)) return "changed";
  return undefined;
}

function preview(fields: readonly InspectedField[], invalid: string) {
  try {
    // Validate each literal but keep its exact spelling, including integers beyond JS precision.
    const entries = fields.flatMap(({ name, valueJson }) => {
      if (valueJson === undefined) return [];
      JSON.parse(valueJson);
      return ["  " + JSON.stringify(name) + ": " + valueJson];
    });
    return entries.length ? "{\n" + entries.join(",\n") + "\n}" : "{}";
  } catch {
    return invalid;
  }
}

/** Field numbers are only stable within the same message. Keep removed fields selectable. */
export function SchemaFieldInspector({ before, after, labels, className }: SchemaFieldInspectorProps) {
  const [selection, setSelection] = useState<{ id: string; number?: number }>();
  const ids = [...new Set([...before.messages, ...after.messages].map(message => message.id))];
  const id = selection?.id ?? ids[0];
  const [left, right] = [before, after].map(schema => schema.messages.find(message => message.id === id));
  const numbers = [...new Set([...(left?.fields ?? []), ...(right?.fields ?? [])].map(field => field.number))].sort((a, b) => a - b);
  const number = selection?.number ?? numbers[0];
  const fields = [
    new Map(left?.fields.map(field => [field.number, field])),
    new Map(right?.fields.map(field => [field.number, field])),
  ] as const;
  const selected = fields.map(side => number === undefined ? undefined : side.get(number));
  return (
    <div className={cn(css.layout, className)}>
      <label className={css.label}>{labels.message}
        <select className={control} value={id ?? ""} onChange={event => setSelection({ id: event.target.value })}>
          {id && !ids.includes(id) && <option value={id}>{id} · {labels.missing}</option>}
          {ids.map(key => <option key={key} value={key}>{key}</option>)}
        </select>
      </label>
      <div className={css.layoutMaxH60DivideY}>
        {numbers.map(n => {
          const old = fields[0].get(n);
          const next = fields[1].get(n);
          const delta = change(old, next);
          return <button key={n} type="button" aria-pressed={number === n} onClick={() => id !== undefined && setSelection({ id, number: n })}
            className={css.action}>
            <span className={css.textMutedForeground}>#{n}</span>
            <code className={css.code}>{(next ?? old)?.name}</code>
            <code>{old && next && old.type !== next.type && old.type + " → "}{(next ?? old)?.type}</code>
            {delta && <span className={css.fontMedium}>{labels[delta]}</span>}
          </button>;
        })}
      </div>
      <div role="status">{number != null && labels.field + " #" + number} · {selected[1]?.name ?? selected[0]?.name ?? labels.missing}</div>
      <div className={css.layoutGridGridCols1}>
        {[
          { side: "before", schema: before, message: left, field: selected[0] },
          { side: "after", schema: after, message: right, field: selected[1] },
        ].map(({ side, schema, message, field }) => {
          return <div key={side} className={cn(panel, css.layoutContentStartGap2)}>
            <strong>{schema.revision} · {message?.example ?? labels.missing}</strong>
            {!field ? <span>{labels.missing}</span> : <>
              <code>{field.name} · {field.type}</code>
              {field.defaultJson !== undefined && <span>{labels.defaultValue} · <code>{field.defaultJson}</code></span>}
              <strong>{field.valueJson === undefined ? labels.absent : <>{labels.present} · <code>{field.valueJson}</code></>}</strong>
              {field.choices && <div>{labels.choices} · {field.choices.join(" / ")}</div>}
              {field.reference && <button type="button" className={cn(linkStyle, css.actionMinH9CursorPointer)}
                onClick={() => setSelection({ id: field.reference! })}>{field.reference}</button>}
            </>}
            {message && <div>
              <div className={css.fieldLabel}>{labels.preview}</div>
              <pre dir="ltr" className={css.pre}>{preview(message.fields, labels.missing)}</pre>
            </div>}
          </div>;
        })}
      </div>
    </div>
  );
}
