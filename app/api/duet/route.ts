import { maxManuscript } from "../../../lib/critique.ts";
import { hasAccess, paymentRequired } from "../../../lib/access.ts";
import { after } from "next/server";
import { cloud, published, quota } from "../../../lib/cloud.ts";
import { createHash, randomBytes } from "node:crypto";
import { summary } from "../../../lib/report.ts";
import { begin, generateDuet, stalled } from "../../../lib/duet-ai.ts";
import {
  createRoom,
  loadRoom,
  updateRoom,
  deleteRoom,
  cardStream,
  deleteCard,
  type RoomData,
  type Chart,
} from "../../../lib/rooms.ts";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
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
const conflict = () =>
  error("다른 창에서 먼저 저장했어요. 최신 글을 확인해 주세요.", 409);
function view(row: RoomData, owner: boolean, key: string, origin: string) {
  const joint = row.joint;
  return response({
    seat: owner ? 0 : 1,
    revision: row.revision || 0,
    canAnalyze: !!row.charts,
    invite: owner ? invite(key) : undefined,
    shareOrigin: owner ? process.env.DUET_ORIGIN || origin : undefined,
    entries: [
      {
        type: row.firstType,
        text: row.firstText,
        version: row.firstVersion,
        time: row.firstTime,
        done: !!row.firstDone,
      },
      {
        type: row.secondType,
        text: row.secondText,
        version: row.secondVersion,
        time: row.secondTime,
        done: !!row.secondDone,
      },
    ],
    joint: joint
      ? {
          phase: stalled(joint) ? "failed" : joint.phase,
          run: joint.run,
          report: joint.report,
          message: stalled(joint)
            ? "작업 시간이 초과됐어요. 다시 시도해 주세요."
            : joint.message,
        }
      : null,
  });
}
export async function POST(req: Request) {
  try {
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 80000
    )
      return error("요청 형식을 확인해 주세요.");
    const origin = req.headers.get("origin"),
      host = req.headers.get("host") || "";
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
      const charts = types.map((type, i) => summary(body.charts?.[i], type));
      if (body.charts !== undefined && !charts.every(Boolean))
        return error("사주와 유형을 확인해 주세요.");
      const owner = randomBytes(32).toString("base64url"),
        room = randomBytes(16).toString("hex");
      if (cloud && !(await quota("rooms", 100)))
        return error(
          "새 방을 만들 수 없어요. 잠시 후 다시 시도해 주세요.",
          429,
        );
      await createRoom(room, {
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
        charts: charts.every(Boolean) ? (charts as Chart[]) : undefined,
      });
      return response({ id: room, key: owner }, 201);
    }
    if (
      typeof id !== "string" ||
      !/^[0-9a-f]{32}$/.test(id) ||
      typeof key !== "string" ||
      !/^[\w-]{43}$/.test(key)
    )
      return missing();
    for (let attempt = 0; attempt < 4; attempt++) {
      const snap = await loadRoom(id);
      if (!snap) return missing();
      const row = snap.data,
        digest = hash(key),
        owner = digest === row.author;
      if (!owner && digest !== row.guest) return missing();
      if (action === "read") return view(row, owner, key, origin);
      if (action === "delete") {
        if (!owner) return error("방을 만든 분만 삭제할 수 있어요.", 403);
        if (!(await deleteRoom(id, snap))) return conflict();
        return response({ deleted: true });
      }
      if (action === "card") {
        if (!row.joint?.card || row.joint.run !== body.run) return missing();
        const stream = await cardStream(row.joint.card);
        if (!stream) return missing();
        return new Response(stream, {
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "private, no-store",
          },
        });
      }
      const next = { ...row };
      if (action === "start") {
        if (
          !row.firstDone ||
          !row.secondDone ||
          !row.charts ||
          row.joint ||
          body.revision !== row.revision
        )
          return conflict();
        if (!hasAccess(req)) return paymentRequired();
        next.joint = begin();
      } else if (action === "retry") {
        if (!hasAccess(req)) return paymentRequired();
        if (
          !row.joint ||
          row.joint.run !== body.run ||
          (!stalled(row.joint) && row.joint.phase !== "failed")
        )
          return conflict();
        next.joint = begin(row.joint.report);
      } else if (action === "save") {
        if (
          typeof text !== "string" ||
          text.length > maxManuscript ||
          !Number.isSafeInteger(version) ||
          version < 0
        )
          return error("글은 12,000자까지 저장할 수 있어요.");
        if ((owner ? row.firstVersion : row.secondVersion) !== version)
          return conflict();
        const done = body.done === true,
          value = text.trim();
        if (done && (!row.charts || !value))
          return error("사주 정보와 두 사람의 글이 필요해요.");
        if (
          value === (owner ? row.firstText : row.secondText) &&
          done === !!(owner ? row.firstDone : row.secondDone)
        )
          return view(row, owner, key, origin);
        if (owner)
          Object.assign(next, {
            firstText: value,
            firstTime: Date.now(),
            firstVersion: version + 1,
            firstDone: done,
          });
        else
          Object.assign(next, {
            secondText: value,
            secondTime: Date.now(),
            secondVersion: version + 1,
            secondDone: done,
          });
        next.joint =
          next.firstDone && next.secondDone && hasAccess(req)
            ? begin()
            : undefined;
      } else return error("올바르지 않은 요청입니다.");
      if (!(await updateRoom(id, snap, next))) continue;
      const run = next.joint?.run;
      if (run) after(() => generateDuet(id, run));
      if (row.joint?.card) {
        const path = row.joint.card;
        after(() => deleteCard(path));
      }
      return view(next, owner, key, origin);
    }
    return conflict();
  } catch {
    return error(
      "저장소에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
      503,
    );
  }
}
