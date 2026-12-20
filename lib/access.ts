import { createHmac, timingSafeEqual } from "node:crypto";

const cookieName = "creator_access";
const lifetime = 24 * 60 * 60;
export function configured() {
  return (
    !!process.env.CREATOR_REFERRAL?.trim() &&
    (process.env.CREATOR_ACCESS_SECRET?.length ?? 0) >= 32
  );
}
function sign(value: string) {
  return createHmac("sha256", process.env.CREATOR_ACCESS_SECRET!)
    .update(value)
    .digest("base64url");
}
export function validCode(value: unknown) {
  if (!configured() || typeof value !== "string" || value.length > 64)
    return false;
  const actual = sign("code:" + value.trim().toUpperCase());
  const expected = sign(
    "code:" + process.env.CREATOR_REFERRAL!.trim().toUpperCase(),
  );
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}
function signature(expiry: string) {
  return sign(
    JSON.stringify(["referral-v1", expiry, process.env.CREATOR_REFERRAL]),
  );
}
export function accessCookie(secure: boolean) {
  const expiry = String(Math.floor(Date.now() / 1000) + lifetime);
  return (
    cookieName +
    "=" +
    expiry +
    "." +
    signature(expiry) +
    "; Max-Age=" +
    lifetime +
    "; Path=/api; HttpOnly; SameSite=Strict" +
    (secure ? "; Secure" : "")
  );
}
export function hasAccess(req: Request) {
  if (!configured()) return false;
  const value = req.headers
    .get("cookie")
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  if (!value || !/^\d{10}\.[\w-]{43}$/.test(value)) return false;
  const [expiry, mac] = value.split(".");
  return (
    Number(expiry) > Date.now() / 1000 &&
    timingSafeEqual(Buffer.from(mac), Buffer.from(signature(expiry)))
  );
}
export function paymentRequired() {
  return Response.json(
    { error: "추천코드를 확인한 뒤 다시 시도해 주세요." },
    { status: 402, headers: { "Cache-Control": "no-store" } },
  );
}
