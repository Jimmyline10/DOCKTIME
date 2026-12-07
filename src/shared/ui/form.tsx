import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/utils";

const fieldBase =
  "w-full rounded-md border bg-white px-3 text-[13px] text-slate-900 shadow-[var(--shadow-xs)] placeholder:text-slate-400 " +
  "transition-[border-color,box-shadow] focus:outline-none focus:ring-[3px] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

const stateClass = (invalid?: boolean) =>
  invalid
    ? "border-red-400 focus:border-red-500 focus:ring-red-500/15"
    : "border-slate-300 hover:border-slate-400 focus:border-brand-500 focus:ring-brand-500/15";

export function Label({ children, required, htmlFor, className }: { children: ReactNode; required?: boolean; htmlFor?: string; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("mb-1.5 block text-[13px] font-medium text-slate-700", className)}>
      {children}
      {required && <span className="ml-0.5 text-red-500">*</span>}
    </label>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-red-600">{message}</p>;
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

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
  icon?: ReactNode;
  /** Ícono en un bloque separado a la izquierda (formularios de acceso). */
  segmented?: boolean;
  /** Contenido a la derecha dentro del campo (p. ej. botón de mostrar contraseña). */
  trailing?: ReactNode;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ invalid, icon, segmented, trailing, className, ...props }, ref) {
  if (segmented) {
    return (
      <div
        className={cn(
          "flex h-12 overflow-hidden rounded-lg border bg-white shadow-[var(--shadow-xs)] transition-[border-color,box-shadow] focus-within:ring-[3px]",
          invalid ? "border-red-400 focus-within:border-red-500 focus-within:ring-red-500/15" : "border-slate-300 focus-within:border-brand-500 focus-within:ring-brand-500/15",
        )}
      >
        {icon && <span className="flex w-12 shrink-0 items-center justify-center border-r border-slate-200 text-slate-500 [&_svg]:h-[18px] [&_svg]:w-[18px]">{icon}</span>}
        <input
          ref={ref}
          aria-invalid={invalid}
          className={cn("min-w-0 flex-1 bg-transparent px-3.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none", className)}
          {...props}
        />
        {trailing && <span className="flex shrink-0 items-center border-l border-slate-200">{trailing}</span>}
      </div>
    );
  }
  if (icon) {
    return (
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">{icon}</span>
        <input ref={ref} aria-invalid={invalid} className={cn(fieldBase, stateClass(invalid), "h-9 pl-9", className)} {...props} />
      </div>
    );
  }
  return <input ref={ref} aria-invalid={invalid} className={cn(fieldBase, stateClass(invalid), "h-9", className)} {...props} />;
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
        <select ref={ref} aria-invalid={invalid} className={cn(fieldBase, stateClass(invalid), "h-9 appearance-none pr-9", className)} {...props}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>
    );
  },
);
