import clsx from "clsx";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Card, ScoreDisclaimer } from "@/components/ui/primitives";
import type { Outlook } from "@/lib/outlook";
import type { ActivityScore, ScoreLevel } from "@/lib/scoring/types";

export const LEVEL_STYLE: Record<ScoreLevel, { ring: string; text: string; bg: string }> = {
  excellent: { ring: "stroke-teal-500", text: "text-teal-600 dark:text-teal-300", bg: "bg-teal-100 dark:bg-teal-600/20" },
  good: { ring: "stroke-sky-500", text: "text-sky-600 dark:text-sky-300", bg: "bg-sky-100 dark:bg-sky-500/15" },
  fair: { ring: "stroke-sun-400", text: "text-amber-700 dark:text-amber-300", bg: "bg-amber-100 dark:bg-amber-500/15" },
  poor: { ring: "stroke-orange-500", text: "text-orange-700 dark:text-orange-300", bg: "bg-orange-100 dark:bg-orange-500/15" },
  bad: { ring: "stroke-coral-500", text: "text-rose-700 dark:text-rose-300", bg: "bg-rose-100 dark:bg-rose-500/15" },
};

export function ScoreRing({ score, level, size = 96 }: { score: number; level: ScoreLevel; size?: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`التقييم ${score} من 100`} className="shrink-0">
      <circle cx="50" cy="50" r={r} className="fill-none stroke-surface-2" strokeWidth="9" />
      <circle
        cx="50"
        cy="50"
        r={r}
        className={clsx("fill-none transition-[stroke-dashoffset] duration-700", LEVEL_STYLE[level].ring)}
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - score / 100)}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="50" textAnchor="middle" dominantBaseline="central" className="num fill-[var(--text)] text-[28px] font-bold">
        {score}
      </text>
    </svg>
  );
}

/** The main JAWAK OUTDOOR SCORE card with explained reasons. */
export function OutdoorScoreCard({ score, title = "تقييم جوّك للخروج الآن", showDisclaimer = true }: { score: ActivityScore; title?: string; showDisclaimer?: boolean }) {
  const st = LEVEL_STYLE[score.level];
  return (
    <div>
      <div className="flex items-center gap-4">
        <ScoreRing score={score.score} level={score.level} />
        <div>
          <p className="text-sm text-muted">{title}</p>
          <p className={clsx("text-2xl font-bold", st.text)}>{score.labelAr}</p>
          {score.dataCoverage < 0.7 && <p className="mt-1 text-xs text-muted">بعض البيانات غير متوفرة، لذا التقييم أقل دقة.</p>}
        </div>
      </div>
      {score.reasons.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {score.reasons.slice(0, 5).map((r, i) => (
            <li key={i} className="flex items-start gap-2 text-sm">
              <Icon
                name={r.tone === "positive" ? "Check" : r.tone === "negative" ? "AlertTriangle" : "Info"}
                className={clsx("mt-0.5 size-4 shrink-0", r.tone === "positive" ? "text-teal-500" : r.tone === "negative" ? "text-amber-500" : "text-muted")}
              />
              <span className="text-ink">{r.textAr}</span>
            </li>
          ))}
        </ul>
      )}
      {showDisclaimer && <ScoreDisclaimer className="mt-4" />}
    </div>
  );
}

/** Compact tiles for every activity. */
export function ActivityScoreGrid({ outlook, linkBase = "/outdoor-score" }: { outlook: Pick<Outlook, "scores" | "rules">; linkBase?: string }) {
  const byId = Object.fromEntries(outlook.rules.map((r) => [r.id, r]));
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {outlook.scores
        .filter((s) => s.activity !== "general")
        .map((s) => {
          const rule = byId[s.activity];
          const st = LEVEL_STYLE[s.level];
          return (
            <Link key={s.activity} href={`${linkBase}#${s.activity}`} className="group">
              <Card className="h-full p-3 transition-shadow group-hover:shadow-[var(--shadow-lift)]">
                <div className="flex items-center justify-between">
                  <span className={clsx("grid size-9 place-items-center rounded-xl", st.bg, st.text)}>
                    <Icon name={rule?.icon ?? "Activity"} className="size-5" />
                  </span>
                  <span className={clsx("num text-2xl font-bold", st.text)}>{s.score}</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-ink">{rule?.nameAr ?? s.activity}</p>
                <p className={clsx("text-xs", st.text)}>{s.labelAr}</p>
              </Card>
            </Link>
          );
        })}
    </div>
  );
}
