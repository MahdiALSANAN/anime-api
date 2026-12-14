"use client";
import clsx from "clsx";
import { LEVEL_STYLE, OutdoorScoreCard } from "@/components/score/score-views";
import { Icon } from "@/components/ui/icon";
import { Card } from "@/components/ui/primitives";
import { factorLabelAr } from "@/lib/scoring/engine";
import type { Outlook } from "@/lib/outlook";
import { LocatedOutlook } from "./located-outlook";

/** Every activity with its score, reasons and factor breakdown (transparent scoring). */
export function ScoreDetails({ outlook }: { outlook: Outlook }) {
  const rules = Object.fromEntries(outlook.rules.map((r) => [r.id, r]));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {outlook.scores.map((s) => {
        const r = rules[s.activity];
        return (
          <Card key={s.activity} id={s.activity} className="scroll-mt-24 p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className={clsx("grid size-9 place-items-center rounded-xl", LEVEL_STYLE[s.level].bg, LEVEL_STYLE[s.level].text)}>
                <Icon name={r?.icon ?? "Activity"} className="size-5" />
              </span>
              <div>
                <h2 className="font-bold text-ink">{r?.nameAr}</h2>
                {r?.descriptionAr && <p className="text-xs text-muted">{r.descriptionAr}</p>}
              </div>
            </div>
            <OutdoorScoreCard score={s} title="التقييم الآن" showDisclaimer={false} />
            {r?.horizonNoteAr && <p className="mt-3 text-xs text-muted">{r.horizonNoteAr}</p>}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-xs font-semibold text-sky-600 dark:text-sky-300">كيف حسبنا التقييم؟</summary>
              <table className="mt-2 w-full text-xs">
                <thead>
                  <tr className="text-muted">
                    <th className="py-1 text-start font-medium">العامل</th>
                    <th className="py-1 text-start font-medium">القيمة</th>
                    <th className="py-1 text-start font-medium">درجة العامل</th>
                    <th className="py-1 text-start font-medium">الوزن</th>
                  </tr>
                </thead>
                <tbody className="num">
                  {s.factors.map((f) => (
                    <tr key={f.factor} className="border-t border-line">
                      <td className="py-1">{factorLabelAr(f.factor)}</td>
                      <td className="py-1">{f.value == null ? "غير متوفر" : Math.round(f.value * 10) / 10}</td>
                      <td className="py-1">{f.score == null ? "—" : Math.round(f.score)}</td>
                      <td className="py-1">{f.weight}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </Card>
        );
      })}
    </div>
  );
}

/** Client wrapper: render props can't cross the server→client boundary. */
export function ScoreDetailsLive() {
  return <LocatedOutlook sections={["score"]}>{(o) => <ScoreDetails outlook={o} />}</LocatedOutlook>;
}
