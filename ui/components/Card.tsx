import clsx from "clsx";
import { ReactNode } from "react";

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={clsx(
      "rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] p-5 shadow-sm",
      className
    )}>
      {children}
    </div>
  );
}

export function PageHeader({ title, subtitle, badge }: { title: string; subtitle?: string; badge?: ReactNode }) {
  return (
    <header className="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-xl font-semibold text-[var(--color-fg)] tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-[var(--color-muted)] mt-1 max-w-2xl leading-relaxed">{subtitle}</p>}
      </div>
      {badge && <div className="shrink-0 mt-1">{badge}</div>}
    </header>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="text-sm font-medium text-[var(--color-fg)]">{label}</span>
        {hint && <span className="text-xs text-[var(--color-muted)]">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={clsx(
        "w-full px-3 py-2 rounded-md bg-[var(--color-panel)] border border-[var(--color-border)]",
        "text-sm text-[var(--color-fg)] placeholder:text-[var(--color-muted)]",
        "focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20 focus:border-[var(--color-accent)]",
        "transition-colors",
        props.className
      )}
    />
  );
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={clsx(
        "w-full px-3 py-2 rounded-md bg-[var(--color-panel)] border border-[var(--color-border)]",
        "text-sm text-[var(--color-fg)]",
        "focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20 focus:border-[var(--color-accent)]",
        "transition-colors",
        props.className
      )}
    />
  );
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={clsx(
        "w-full px-3 py-2 rounded-md bg-[var(--color-panel)] border border-[var(--color-border)]",
        "text-sm font-mono text-[var(--color-fg)] placeholder:text-[var(--color-muted)]",
        "focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20 focus:border-[var(--color-accent)]",
        "transition-colors resize-none",
        props.className
      )}
    />
  );
}

export function Button({
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  return (
    <button
      {...props}
      className={clsx(
        "inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors",
        "disabled:opacity-40 disabled:cursor-not-allowed",
        variant === "primary" && "bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-2)]",
        variant === "ghost"   && "border border-[var(--color-border)] text-[var(--color-fg)] hover:bg-[var(--color-panel-2)]",
        variant === "danger"  && "bg-[var(--color-bad)] text-white hover:opacity-90",
        className
      )}
    />
  );
}

export function Tag({
  children,
  tone = "default",
}: {
  children: ReactNode;
  tone?: "default" | "good" | "bad" | "accent" | "warn";
}) {
  return (
    <span
      className={clsx(
        "inline-block px-2 py-0.5 rounded text-xs font-mono",
        tone === "default" && "bg-[var(--color-panel-2)] text-[var(--color-muted)]",
        tone === "good"    && "bg-green-50 text-green-700 border border-green-200",
        tone === "bad"     && "bg-red-50 text-red-700 border border-red-200",
        tone === "accent"  && "bg-gray-100 text-gray-700 border border-gray-300",
        tone === "warn"    && "bg-amber-50 text-amber-700 border border-amber-200"
      )}
    >
      {children}
    </span>
  );
}

