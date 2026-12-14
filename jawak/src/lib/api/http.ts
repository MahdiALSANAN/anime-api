import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";

export function jsonError(status: number, messageAr: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, error: messageAr, ...extra }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Apply a per-IP limit; returns a 429 response when exceeded. */
export function limitOr429(req: NextRequest, bucket: string, limit: number, windowSec = 60): NextResponse | null {
  const r = rateLimit(`${bucket}:${clientIp(req.headers)}`, limit, windowSec);
  if (r.ok) return null;
  return NextResponse.json(
    { ok: false, error: "طلبات كثيرة خلال وقت قصير، حاول بعد قليل" },
    { status: 429, headers: { "Retry-After": String(r.retryAfterSec), "Cache-Control": "no-store" } },
  );
}

export function parseQuery<T extends z.ZodTypeAny>(req: NextRequest, schema: T): { ok: true; data: z.infer<T> } | { ok: false; res: NextResponse } {
  const obj = Object.fromEntries(req.nextUrl.searchParams.entries());
  const parsed = schema.safeParse(obj);
  if (!parsed.success) return { ok: false, res: jsonError(400, "مدخلات غير صالحة", { issues: parsed.error.issues.map((i) => i.path.join(".")) }) };
  return { ok: true, data: parsed.data };
}

export async function parseBody<T extends z.ZodTypeAny>(req: NextRequest, schema: T): Promise<{ ok: true; data: z.infer<T> } | { ok: false; res: NextResponse }> {
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > 20_000) return { ok: false, res: jsonError(413, "الطلب كبير جداً") };
    body = JSON.parse(text);
  } catch {
    return { ok: false, res: jsonError(400, "صيغة الطلب غير صحيحة") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { ok: false, res: jsonError(400, "مدخلات غير صالحة", { issues: parsed.error.issues.map((i) => i.path.join(".")) }) };
  return { ok: true, data: parsed.data };
}
