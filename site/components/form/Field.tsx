/**
 * Form fields with one look: label, control, hint, error. Tailwind classes
 * only, same focus ring and radius everywhere (ADR 0019 tokens).
 */
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const control =
  "w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-muted hover:border-muted focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-50";

export function Label({ htmlFor, children, hidden = false }: { htmlFor: string; children: ReactNode; hidden?: boolean }) {
  return (
    <label htmlFor={htmlFor} className={hidden ? "sr-only" : "mb-1 block text-xs text-muted"}>
      {children}
    </label>
  );
}

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${control} ${className}`} />;
}

export function Select({ className = "", children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={`${control} appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9 ${className}`} style={{ backgroundImage: CHEVRON }}>
      {children}
    </select>
  );
}

export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${control} resize-y font-mono ${className}`} />;
}

export function Hint({ children, error = false, id }: { children: ReactNode; error?: boolean; id?: string }) {
  return (
    <p id={id} role={error ? "alert" : undefined} className={`mt-1.5 text-xs ${error ? "text-warn" : "text-muted"}`}>
      {children}
    </p>
  );
}

/** Primary button, same everywhere. */
export function PrimaryButton({ children, className = "", ...props }: InputHTMLAttributes<HTMLButtonElement> & { children: ReactNode; type?: "button" | "submit" }) {
  return (
    <button {...props} className={`inline-flex items-center justify-center rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50 ${className}`}>
      {children}
    </button>
  );
}

const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236b6460' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`;
