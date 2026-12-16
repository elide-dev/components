import { useId, type ComponentProps, type ReactNode } from "react";
import { websiteClasses as css } from "../lib/styles/website";
import { cn } from "@elide-dev/components";
import { Button } from "@elide-dev/components/components/button";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(css.input, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(css.input, css.textarea, className)} {...props} />;
}

export function Checkbox({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return <input type="checkbox" className={cn(css.check, className)} {...props} />;
}

export interface FieldProps {
  id: string;
  label: string;
  description?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Pass the same id to the child control. Description and error ids are stable for aria-describedby. */
export function Field({ id, label, description, error, children, className }: FieldProps) {
  return (
    <div className={cn(css.field, className)}>
      <label htmlFor={id}>{label}</label>
      {description && <div id={id + "-description"}>{description}</div>}
      {children}
      {error && <div id={id + "-error"} role="alert">{error}</div>}
    </div>
  );
}

export interface RadioGroupProps {
  label: string;
  name: string;
  options: readonly { value: string; label: string; disabled?: boolean }[];
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export function RadioGroup({ label, name, options, value, onValueChange, className }: RadioGroupProps) {
  return (
    <fieldset className={cn(css.radio, className)}>
      <legend>{label}</legend>
      {options.map(option => (
        <label key={option.value}>
          <input type="radio" name={name} value={option.value} disabled={option.disabled} className={css.check}
            checked={value === undefined ? undefined : value === option.value}
            onChange={() => onValueChange?.(option.value)} />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

export interface FormStatusProps {
  children?: ReactNode;
  error?: boolean;
  className?: string;
}

export function FormStatus({ children, error, className }: FormStatusProps) {
  return <div className={cn(css.status, className)} role={error ? "alert" : "status"}>{children}</div>;
}

export interface NewsletterSignupProps {
  label: string;
  submit: string;
  placeholder?: string;
  pending?: boolean;
  status?: ReactNode;
  error?: boolean;
  /** Use a native POST when the host does not intercept submission. */
  action?: string;
  onSubmit?: (email: string) => void;
  className?: string;
}

export function NewsletterSignup({ label, submit, placeholder, pending, status, error, action, onSubmit, className }: NewsletterSignupProps) {
  const id = useId();
  return (
    <form className={cn(css.signup, className)} method="post" action={action} aria-busy={pending}
      onSubmit={event => {
        if (pending || onSubmit || !action) event.preventDefault();
        if (!pending && onSubmit) onSubmit(String(new FormData(event.currentTarget).get("email")).trim());
      }}>
      <label htmlFor={id}>{label}</label>
      <div className={css.actions}>
        <Input type="email" id={id} name="email" autoComplete="email" required placeholder={placeholder}
          readOnly={pending} aria-invalid={error} aria-describedby={id + "-result"} />
        <Button type="submit" disabled={pending}>{submit}</Button>
      </div>
      <div id={id + "-result"}><FormStatus error={error ?? false}>{status}</FormStatus></div>
    </form>
  );
}
