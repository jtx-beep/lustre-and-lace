export function Field({
  label, name, type = "text", error, hint, autoComplete, defaultValue, required, inputMode, placeholder, children,
}: {
  label: string;
  name: string;
  type?: string;
  error?: string;
  hint?: string;
  autoComplete?: string;
  defaultValue?: string;
  required?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  placeholder?: string;
  children?: React.ReactNode;
}) {
  const id = `f-${name}`;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {!required && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children ?? (
        <input
          id={id}
          name={name}
          type={type}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          required={required}
          inputMode={inputMode}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          className="field"
        />
      )}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-err`} className="mt-1 text-sm text-sale">{error}</p>}
    </div>
  );
}

export function FormAlert({ kind, children }: { kind: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "border-sale/40 bg-sale/5 text-sale",
    success: "border-primary/40 bg-primary/10",
    info: "border-line bg-surface-alt",
  }[kind];
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}
