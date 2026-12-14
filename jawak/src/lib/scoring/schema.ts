import { z } from "zod";
import { DEFAULT_RULES } from "./rules";
import type { ActivityRule } from "./types";

const factorKey = z.enum([
  "temperature",
  "apparentTemperature",
  "humidity",
  "windSpeed",
  "windGusts",
  "precipitationProbability",
  "uvIndex",
  "usAqi",
  "dust",
  "visibility",
  "waveHeight",
  "nightTemperature",
  "maxApparentNext12h",
  "rainChanceNext24h",
  "rainChanceNext48h",
  "rainAmountNext48h",
  "dustNext48h",
  "windMaxNext24h",
  "gustsNext12h",
]);

const curve = z
  .array(z.tuple([z.number(), z.number().min(0).max(100)]))
  .min(2)
  .refine((c) => c.every((p, i) => i === 0 || p[0] > c[i - 1][0]), "curve x values must increase");

/** Override for one activity, as stored in Supabase `activity_rules.rules` (jsonb). */
export const activityRuleOverrideSchema = z.object({
  factors: z
    .array(
      z.object({
        factor: factorKey,
        weight: z.number().min(0).max(10),
        curve,
        optional: z.boolean().optional(),
      }),
    )
    .min(1)
    .optional(),
  codeCaps: z
    .array(z.object({ codes: z.array(z.number().int()), cap: z.number().min(0).max(100), reasonAr: z.string().min(1) }))
    .optional(),
  daylight: z.enum(["day", "night", "any"]).optional(),
  minWindowHours: z.number().int().min(1).max(12).optional(),
  maxWindowHours: z.number().int().min(1).max(12).optional(),
  nameAr: z.string().min(1).optional(),
  descriptionAr: z.string().min(1).optional(),
});

export type ActivityRuleOverride = z.infer<typeof activityRuleOverrideSchema>;

/** Merge validated overrides onto defaults. Invalid overrides are ignored (defaults stay). */
export function mergeRules(overrides: { activity_id: string; rules: unknown; enabled?: boolean }[]): ActivityRule[] {
  return DEFAULT_RULES.map((rule) => {
    const row = overrides.find((o) => o.activity_id === rule.id && o.enabled !== false);
    if (!row) return rule;
    const parsed = activityRuleOverrideSchema.safeParse(row.rules);
    if (!parsed.success) return rule;
    const merged = { ...rule, ...parsed.data } as ActivityRule;
    if (merged.maxWindowHours < merged.minWindowHours) merged.maxWindowHours = merged.minWindowHours;
    return merged;
  });
}
