import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { get, put, del, BlobPreconditionFailedError } from "@vercel/blob";
import { cloud, readPrivate, writePrivate, removePrivate } from "./cloud.ts";
import type { summary } from "./report.ts";
import type { DuetReading } from "./duet-ai.ts";
export type Chart = NonNullable<ReturnType<typeof summary>>;
export type Joint = {
  phase: "reading" | "painting" | "failed" | "ready";
  run: string;
  started: number;
  report?: DuetReading;
  card?: string;
  message?: string;
};
export type RoomData = {
  author: string;
  guest: string;
  firstType: number;
  secondType: number;
  firstText: string;
  secondText: string;
  firstVersion: number;
  secondVersion: number;
  firstTime: number | null;
  secondTime: number | null;
  revision?: number;
  charts?: Chart[];
  firstDone?: boolean;
  secondDone?: boolean;
  joint?: Joint;
};
type Snapshot = { data: RoomData; tag?: string };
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
 );
 CREATE TABLE IF NOT EXISTS cards (path TEXT PRIMARY KEY, png BLOB NOT NULL)`);
  const cols = db.prepare("PRAGMA table_info(rooms)").all();
  if (!cols.some((c) => c.name === "extras"))
    db.exec("ALTER TABLE rooms ADD COLUMN extras TEXT NOT NULL DEFAULT '{}'");
  connection = db;
  return db;
}
const roomPath = (id: string) => "rooms/" + id + ".json";
export async function createRoom(id: string, data: RoomData) {
  if (cloud) return writePrivate(roomPath(id), data);
  database()
    .prepare(
      "INSERT INTO rooms (id,author,guest,firstType,secondType,extras) VALUES(?,?,?,?,?,?)",
    )
    .run(
      id,
      data.author,
      data.guest,
      data.firstType,
      data.secondType,
      JSON.stringify({ charts: data.charts }),
    );
}
export async function loadRoom(id: string): Promise<Snapshot | null> {
  if (cloud) return readPrivate<RoomData>(roomPath(id));
  const row = database().prepare("SELECT * FROM rooms WHERE id=?").get(id);
  if (!row) return null;
  const { extras, ...rest } = row;
  return {
    data: { ...rest, ...JSON.parse(String(extras)) },
    tag: String(extras),
  };
}
// The tag identifies the entire room state. Concurrent saves by opposite seats
// may retry, but the same seat must still match its expected version.
export async function updateRoom(id: string, prev: Snapshot, next: RoomData) {
  next.revision = (prev.data.revision ?? 0) + 1;
  if (cloud) {
    try {
      await writePrivate(roomPath(id), next, prev.tag);
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) return false;
      throw e;
    }
  }
  const {
    firstText,
    secondText,
    firstVersion,
    secondVersion,
    firstTime,
    secondTime,
    revision,
    charts,
    firstDone,
    secondDone,
    joint,
  } = next;
  const extras = JSON.stringify({
    revision,
    charts,
    firstDone,
    secondDone,
    joint,
  });
  return !!database()
    .prepare(
      "UPDATE rooms SET firstText=?,secondText=?,firstVersion=?,secondVersion=?,firstTime=?,secondTime=?,extras=? WHERE id=? AND extras=?",
    )
    .run(
      firstText,
      secondText,
      firstVersion,
      secondVersion,
      firstTime,
      secondTime,
      extras,
      id,
      prev.tag!,
    ).changes;
}
export async function deleteRoom(id: string, prev: Snapshot) {
  if (cloud) await removePrivate(roomPath(id), prev.tag!);
  else if (
    !database()
      .prepare("DELETE FROM rooms WHERE id=? AND extras=?")
      .run(id, prev.tag!)
  )
    return false;
  if (prev.data.joint?.card) await deleteCard(prev.data.joint.card);
  return true;
}
export async function saveCard(bytes: Buffer) {
  const path = "duet-cards/" + randomBytes(24).toString("hex") + ".png";
  if (cloud)
    await put(path, bytes, {
      access: "private",
      contentType: "image/png",
      addRandomSuffix: false,
    });
  else
    database()
      .prepare("INSERT INTO cards(path,png) VALUES (?,?)")
      .run(path, bytes);
  return path;
}
export async function deleteCard(path: string) {
  if (cloud) await del(path);
  else database().prepare("DELETE FROM cards WHERE path=?").run(path);
}
export async function cardStream(path: string) {
  if (cloud) {
    const file = await get(path, { access: "private", useCache: false });
    return file?.stream;
  }
  const row = database()
    .prepare("SELECT png FROM cards WHERE path=?")
    .get(path);
  return row ? new Response(new Uint8Array(row.png as Uint8Array)).body : null;
}
