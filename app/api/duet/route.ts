import {
  cloud,
  published,
  readPrivate,
  writePrivate,
  removePrivate,
  changeRoom,
  quota,
} from "../../../lib/cloud.ts";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
let connection: DatabaseSync | undefined;
function database() {
  if (connection) return connection;
  const folder = join(process.cwd(), ".duets");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(folder, "writing.sqlite"));
  db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS rooms (
 id TEXT PRIMARY KEY, author TEXT NOT NULL, guest TEXT NOT NULL,
 firstType INTEGER NOT NULL, secondType INTEGER NOT NULL,
 firstText TEXT NOT NULL DEFAULT '', secondText TEXT NOT NULL DEFAULT '',
 firstVersion INTEGER NOT NULL DEFAULT 0, secondVersion INTEGER NOT NULL DEFAULT 0,
 firstTime INTEGER,secondTime INTEGER
 )`);
  connection = db;
  return db;
}
const hash = (s: string) => createHash("sha256").update(s).digest("base64url");
const invite = (key: string) => hash("duet-invite:" + key);
const response = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const error = (message: string, status = 400) =>
  response({ error: message }, status);
const missing = () => error("방이 삭제되었거나 링크가 올바르지 않아요.", 404);
export async function POST(req: Request) {
  try {
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 18000
    )
      return error("요청 형식을 확인해 주세요.");
    const origin = req.headers.get("origin");
    const host = req.headers.get("host") || "";
    const local =
      /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) &&
      origin === "http://" + host;
    const deployed = !!origin && published(origin, host);
    if (
      !origin ||
      (!local &&
        !deployed &&
        origin !== process.env.SITE_ORIGIN &&
        origin !== process.env.DUET_ORIGIN)
    )
      return error("공유 페이지에서 다시 시도해 주세요.", 403);
    const body = await req.json().catch(() => null);
    if (!body) return error("요청을 확인해 주세요.");
    const { action, id, key, types, text, version } = body;
    if (action === "create") {
      if (!local && !deployed && origin !== process.env.SITE_ORIGIN)
        return error("사이트에서 방을 만들어 주세요.", 403);
      if (
        !Array.isArray(types) ||
        types.length !== 2 ||
        !types.every((t) => Number.isInteger(t) && t >= 1 && t <= 25)
      )
        return error("두 유형을 확인해 주세요.");
      const owner = randomBytes(32).toString("base64url");
      const room = randomBytes(16).toString("hex");
      if (cloud) {
        if (!(await quota("rooms", 100)))
          return error(
            "새 방을 만들 수 없어요. 잠시 후 다시 시도해 주세요.",
            429,
          );
        await writePrivate("rooms/" + room + ".json", {
          author: hash(owner),
          guest: hash(invite(owner)),
          firstType: types[0],
          secondType: types[1],
          firstVersion: 0,
          secondVersion: 0,
          firstText: "",
          secondText: "",
          firstTime: null,
          secondTime: null,
        });
      } else
        database()
          .prepare(
            "INSERT INTO rooms (id,author,guest,firstType,secondType) VALUES(?,?,?,?,?)",
          )
          .run(room, hash(owner), hash(invite(owner)), types[0], types[1]);
      return response({ id: room, key: owner }, 201);
    }
    if (
      typeof id !== "string" ||
      !/^[0-9a-f]{32}$/.test(id) ||
      typeof key !== "string" ||
      !/^[\w-]{43}$/.test(key)
    )
      return missing();
    const path = "rooms/" + id + ".json";
    const stored = cloud
      ? await readPrivate<Record<string, string | number | null>>(path)
      : null;
    const load = () =>
      database().prepare("SELECT * FROM rooms WHERE id=?").get(id);
    let row = cloud ? stored?.data : load();
    if (!row) return missing();
    const digest = hash(key);
    const owner = digest === row.author;
    if (!owner && digest !== row.guest) return missing();
    if (action === "delete") {
      if (!owner) return error("방을 만든 분만 삭제할 수 있어요.", 403);
      if (stored) await removePrivate(path, stored.tag);
      else database().prepare("DELETE FROM rooms WHERE id=?").run(id);
      return response({ deleted: true });
    }
    if (action === "save") {
      if (
        typeof text !== "string" ||
        text.length > 2000 ||
        !Number.isSafeInteger(version) ||
        version < 0
      )
        return error("글은 2,000자까지 저장할 수 있어요.");
      const field = owner ? "first" : "second";
      if (stored) {
        const updated = await changeRoom(
          path,
          stored,
          field,
          version,
          text.trim(),
        );
        if (!updated)
          return error(
            "다른 창에서 먼저 저장했어요. 최신 글을 확인해 주세요.",
            409,
          );
        row = updated;
      } else {
        const changed = database()
          .prepare(
            "UPDATE rooms SET " +
              field +
              "Text=?, " +
              field +
              "Time=?, " +
              field +
              "Version=" +
              field +
              "Version+1 WHERE id=? AND " +
              field +
              "Version=?",
          )
          .run(text.trim(), Date.now(), id, version);
        if (!changed.changes)
          return error(
            "다른 창에서 먼저 저장했어요. 최신 글을 확인해 주세요.",
            409,
          );
        row = load();
      }
      if (!row) return missing();
    } else if (action !== "read") return error("올바르지 않은 요청입니다.");
    return response({
      seat: owner ? 0 : 1,
      invite: owner ? invite(key) : undefined,
      shareOrigin: owner ? process.env.DUET_ORIGIN || origin : undefined,
      entries: [
        {
          type: row.firstType,
          text: row.firstText,
          version: row.firstVersion,
          time: row.firstTime,
        },
        {
          type: row.secondType,
          text: row.secondText,
          version: row.secondVersion,
          time: row.secondTime,
        },
      ],
    });
  } catch {
    return error(
      "저장소에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
      503,
    );
  }
}
