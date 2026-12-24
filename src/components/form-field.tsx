import { cloneElement, type ReactElement, useId } from "react";

type InputProps = { id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean };

export function Field({ label, error, help, children }: { label: string; error?: string; help?: string; children: ReactElement<InputProps> }) {
  const id = useId();
  const description = [help ? `${id}-help` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return <div>
    <label htmlFor={id}>{label}</label>
    {cloneElement(children, { id, "aria-describedby": description || undefined, "aria-invalid": Boolean(error) })}
    {help && <span className="field-help" id={`${id}-help`}>{help}</span>}
    {error && <span className="form-error" id={`${id}-error`} role="alert">{error}</span>}
  </div>;
}
