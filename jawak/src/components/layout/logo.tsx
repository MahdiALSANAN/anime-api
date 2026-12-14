import Link from "next/link";

/** Provisional wordmark: a sun rising over a wave inside a rounded tile + "جوّك". Replaceable. */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="jw-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#13315c" />
          <stop offset="1" stopColor="#1a73c2" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#jw-sky)" />
      <circle cx="20" cy="19" r="7" fill="#f7b538" />
      <path d="M4 26c4-3 8-3 12 0s8 3 12 0 8-3 8-1v15H4z" fill="#34c3ad" />
      <path d="M4 31c4-3 8-3 12 0s8 3 12 0 8-3 8-1v10H4z" fill="#16a693" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="جوّك — الصفحة الرئيسية">
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-xl font-bold tracking-tight text-ink">جوّك</span>
        <span className="text-[10px] font-medium tracking-[0.2em] text-muted">JAWAK</span>
      </span>
    </Link>
  );
}
