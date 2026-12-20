import { get, put, del, BlobPreconditionFailedError } from "@vercel/blob";
export const cloud =
  !!process.env.VERCEL || !!process.env.BLOB_READ_WRITE_TOKEN;
export function published(origin: string, host: string) {
  return (
    !!process.env.VERCEL &&
    origin === "https://" + host &&
    (host === process.env.VERCEL_PROJECT_PRODUCTION_URL ||
      host === process.env.VERCEL_URL)
  );
}
export async function readPrivate<T>(path: string) {
  const item = await get(path, { access: "private", useCache: false });
  if (!item || item.statusCode !== 200) return null;
  return {
    data: (await new Response(item.stream).json()) as T,
    tag: item.blob.etag,
  };
}
export async function writePrivate(path: string, data: unknown, tag?: string) {
  await put(path, JSON.stringify(data), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: !!tag,
    ifMatch: tag,
  });
}
export async function removePrivate(path: string, tag: string) {
  await del(path, { ifMatch: tag });
}
export async function changeRoom(
  path: string,
  initial: { data: Record<string, string | number | null>; tag: string },
  field: string,
  version: number,
  text: string,
) {
  let current = initial;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (current.data[field + "Version"] !== version) return null;
    const next = {
      ...current.data,
      [field + "Version"]: version + 1,
      [field + "Time"]: Date.now(),
      [field + "Text"]: text,
    };
    try {
      await writePrivate(path, next, current.tag);
      return next;
    } catch (e) {
      if (!(e instanceof BlobPreconditionFailedError)) throw e;
      const loaded = await readPrivate<typeof current.data>(path);
      if (!loaded) return null;
      current = loaded;
    }
  }
  return null;
}
export async function quota(name: string, limit: number, daily = limit * 24) {
  if (
    !Number.isSafeInteger(limit) ||
    limit <= 0 ||
    !Number.isSafeInteger(daily) ||
    daily <= 0
  )
    return false;
  const path = "limits/" + name + ".json";
  for (let n = 0; n < 5; n++) {
    const prev = await readPrivate<number[]>(path);
    const calls = (prev?.data || []).filter((n) => n > Date.now() - 86400000);
    if (
      calls.length >= daily ||
      calls.filter((t) => t > Date.now() - 3600000).length >= limit
    )
      return false;
    try {
      await writePrivate(path, [...calls, Date.now()], prev?.tag);
      return true;
    } catch (e) {
      if (n === 4 || (!(e instanceof BlobPreconditionFailedError) && prev))
        return false;
      await new Promise((resolve) =>
        setTimeout(resolve, 60 + Math.random() * 220),
      );
    }
  }
  return false;
}
