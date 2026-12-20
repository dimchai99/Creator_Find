import {
  accessCookie,
  configured,
  hasAccess,
  validCode,
} from "../../../lib/access.ts";
import { published } from "../../../lib/cloud.ts";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const attempts = new Map<string, { until: number; count: number }>();
export function GET(req: Request) {
  return Response.json({ active: hasAccess(req) }, { headers });
}
export async function POST(req: Request) {
  const origin = req.headers.get("origin") || "",
    host = req.headers.get("host") || "";
  const local =
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    origin === "http://" + host;
  const fail = (error: string, status: number) =>
    Response.json({ error }, { status, headers });
  if (
    !origin ||
    (!local &&
      !published(origin, host) &&
      origin !== process.env.SITE_ORIGIN &&
      origin !== process.env.DUET_ORIGIN)
  )
    return fail("사이트에서 직접 시도해 주세요.", 403);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 512
  )
    return fail("입력 형식을 확인해 주세요.", 400);
  if (!configured())
    return fail(
      "현재 추천코드를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.",
      503,
    );
  const now = Date.now();
  const client = process.env.VERCEL
    ? req.headers.get("x-vercel-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "unknown"
    : "local";
  for (const [id, record] of attempts)
    if (record.until <= now) attempts.delete(id);
  const record = attempts.get(client) ?? { until: now + 60000, count: 0 };
  if (record.count >= 8)
    return fail("입력 횟수가 많아요. 1분 후 다시 시도해 주세요.", 429);
  const data = await req.json().catch(() => null);
  if (!validCode(data?.code)) {
    record.count++;
    attempts.set(client, record);
    return fail("추천코드가 맞지 않아요. 다시 확인해 주세요.", 403);
  }
  attempts.delete(client);
  return Response.json(
    { active: true },
    { headers: { ...headers, "Set-Cookie": accessCookie(!local) } },
  );
}
