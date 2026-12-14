import clsx from "clsx";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon } from "./icon";

export function Container({ className, ...p }: ComponentProps<"div">) {
  return <div className={clsx("mx-auto w-full max-w-6xl px-4 sm:px-6", className)} {...p} />;
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={clsx("rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-soft)]", className)} {...p} />;
}

type Variant = "primary" | "secondary" | "ghost" | "outline";
const variants: Record<Variant, string> = {
  primary: "bg-navy-800 text-white hover:bg-navy-700 dark:bg-sky-500 dark:text-navy-950 dark:hover:bg-sky-400",
  secondary: "bg-sky-100 text-navy-800 hover:bg-sky-200 dark:bg-navy-700 dark:text-sky-100 dark:hover:bg-navy-600",
  ghost: "text-ink hover:bg-surface-2",
  outline: "border border-line bg-surface text-ink hover:bg-surface-2",
};
const base =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50";

export function Button({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={clsx(base, variants[variant], className)} {...p} />;
}

export function ButtonLink({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={clsx(base, variants[variant], className)} {...p} />;
}

export function Badge({ tone = "neutral", className, children }: { tone?: "neutral" | "good" | "ok" | "warn" | "bad" | "info"; className?: string; children: ReactNode }) {
  const tones = {
    neutral: "bg-surface-2 text-muted",
    good: "bg-teal-100 text-teal-600 dark:bg-teal-600/20 dark:text-teal-300",
    ok: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    warn: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    bad: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
    info: "bg-sand-100 text-navy-700 dark:bg-navy-700 dark:text-sky-100",
  };
  return <span className={clsx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton rounded-xl", className)} aria-hidden="true" />;
}

export function SectionHeader({ title, subtitle, action, icon, id }: { title: string; subtitle?: string; action?: ReactNode; icon?: string; id?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4" id={id}>
      <div>
        <h2 className="flex items-center gap-2 text-xl font-bold text-ink sm:text-2xl">
          {icon && <Icon name={icon} className="size-5 text-sky-500" />}
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon = "Compass", title, children, action }: { icon?: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-line bg-surface/60 px-6 py-10 text-center">
      <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-sky-100 text-sky-600 dark:bg-navy-700 dark:text-sky-300">
        <Icon name={icon} className="size-6" />
      </div>
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "info", icon = "Info", children, className }: { tone?: "info" | "warn"; icon?: string; children: ReactNode; className?: string }) {
  return (
    <div
      className={clsx(
        "flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm",
        tone === "warn" ? "bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200" : "bg-sky-50 text-navy-700 dark:bg-navy-800 dark:text-sky-100",
        className,
      )}
      role={tone === "warn" ? "alert" : undefined}
    >
      <Icon name={icon} className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

/** The mandatory score disclaimer. */
export function ScoreDisclaimer({ className }: { className?: string }) {
  return (
    <p className={clsx("text-xs leading-relaxed text-muted", className)}>
      تقييم جوّك مؤشر استرشادي مبني على بيانات الطقس المتاحة، وليس تحذيراً رسمياً.
    </p>
  );
}
