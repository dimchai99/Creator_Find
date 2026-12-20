import { cloud, quota } from "./cloud.ts";
export const textModel = process.env.OPENAI_MODEL || "gpt-5.4-mini-2026-03-17";
export const imageModel =
  process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare";
export function serverKey() {
  const value = process.env.OPENAI_API_KEY?.trim();
  return value && /^sk-[!-~]{12,600}$/.test(value) ? value : undefined;
}
const usage: Record<string, number[]> = {};
export async function available(action: "read" | "report" | "paint") {
  const limit = Number(process.env.AI_REQUESTS_PER_HOUR || 30);
  const daily = Number(
    action === "paint"
      ? process.env.AI_IMAGES_PER_DAY || 30
      : process.env.AI_REQUESTS_PER_DAY || 36,
  );
  if (cloud) return quota("ai-" + action, limit, daily);
  const now = Date.now();
  const calls = (usage[action] = (usage[action] || []).filter(
    (t) => t > now - 86400000,
  ));
  if (
    !Number.isSafeInteger(limit) ||
    !Number.isSafeInteger(daily) ||
    calls.length >= daily ||
    calls.filter((t) => t > now - 3600000).length >= limit
  )
    return false;
  calls.push(now);
  return true;
}
