import type * as React from "react";
import { useId } from "react";
import { radioGroupClasses as css } from "../lib/styles/radio-group";
import { cn } from "../lib/utils";

export interface RadioOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  /** One line under the label, in secondary text. Not drawn by the segmented variant. */
  description?: React.ReactNode;
  /** A small mark before the label. */
  icon?: React.ReactNode;
}

export interface RadioGroupProps<T extends string = string> {
  /** Names the group: a legend over its choices, or beside them in a field row. */
  legend: React.ReactNode;
  /** One line under the legend, in secondary text. */
  description?: React.ReactNode;
  value: T;
  onValueChange: (value: T) => void;
  options: readonly RadioOption<T>[];
  /** `list` stacks the choices with their descriptions; `segmented` sets short ones side by side. */
  variant?: "list" | "segmented";
  /** `row` puts the legend in a column beside the choices; `stack` puts it above. */
  layout?: "stack" | "row";
  /** Keeps the legend for assistive technology only, where a heading above already names the group. */
  hideLegend?: boolean;
  name?: string;
  className?: string;
}

/**
 * A single choice among a few, on the browser's own radio buttons in a fieldset: arrow keys move between choices,
 * the group is one tab stop, and the legend names it.
 */
export function RadioGroup<T extends string>({
  legend, description, value, onValueChange, options, variant = "list", layout = "stack", hideLegend, name, className,
}: RadioGroupProps<T>) {
  const id = useId();
  const group = name ?? id;
  const descriptionId = description ? `${id}-description` : undefined;
  return (
    <fieldset aria-describedby={descriptionId} className={cn(css.root, layout === "row" && css.row, className)}>
      <legend className={hideLegend ? css.hiddenLegend : css.legend}>{legend}</legend>
      <div className={css.field}>
        <div className={variant === "segmented" ? css.segments : css.list}>
          {options.map(option => (
            <label key={option.value} className={variant === "segmented" ? css.segment : css.choice}>
              <input type="radio" name={group} value={option.value} checked={value === option.value}
                onChange={() => onValueChange(option.value)}
                aria-describedby={variant !== "segmented" && option.description ? `${id}-${option.value}` : undefined}
                className={variant === "segmented" ? css.segmentInput : css.input} />
              {option.icon && <span aria-hidden className={css.icon}>{option.icon}</span>}
              {/* The description is the radio's description, not part of its name. */}
              {variant === "segmented" ? option.label : (
                <span className={css.text}>
                  <span className={css.label}>{option.label}</span>
                  {option.description && <span id={`${id}-${option.value}`} aria-hidden className={css.description}>{option.description}</span>}
                </span>
              )}
            </label>
          ))}
        </div>
        {description && <p id={descriptionId} className={css.groupDescription}>{description}</p>}
      </div>
    </fieldset>
  );
}
