import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/utils";

const fieldBase =
  "w-full rounded-lg border bg-ink-900/70 px-3 text-sm text-slate-100 placeholder:text-slate-500 placeholder:uppercase placeholder:text-xs placeholder:tracking-wide " +
  "transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60";

const stateClass = (invalid?: boolean) =>
  invalid
    ? "border-red-500/70 focus:border-red-400 focus:ring-red-500/25"
    : "border-ink-600 hover:border-ink-500 focus:border-accent-400 focus:ring-accent-500/25";

export function Label({ children, required, htmlFor, className }: { children: ReactNode; required?: boolean; htmlFor?: string; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("label-caps mb-1.5 block", className)}>
      {children}
      {required && <span className="ml-0.5 text-brand-400">*</span>}
    </label>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-red-400">{message}</p>;
}

export function Field({
  label,
  required,
  error,
  hint,
  htmlFor,
  children,
  className,
}: {
  label?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {label && (
        <Label htmlFor={htmlFor} required={required}>
          {label}
        </Label>
      )}
      {children}
      {error ? <FieldError message={error} /> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; icon?: ReactNode };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ invalid, icon, className, ...props }, ref) {
  if (icon) {
    return (
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-500">{icon}</span>
        <input ref={ref} aria-invalid={invalid} className={cn(fieldBase, stateClass(invalid), "h-10 pl-9", className)} {...props} />
      </div>
    );
  }
  return <input ref={ref} aria-invalid={invalid} className={cn(fieldBase, stateClass(invalid), "h-10", className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ invalid, className, ...props }, ref) {
    return <textarea ref={ref} aria-invalid={invalid} className={cn(fieldBase, stateClass(invalid), "min-h-20 py-2", className)} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ invalid, className, children, ...props }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          aria-invalid={invalid}
          className={cn(fieldBase, stateClass(invalid), "h-10 appearance-none pr-9 [&>option]:bg-ink-850", className)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>
    );
  },
);
