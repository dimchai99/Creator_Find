import { axisKeys } from "./duet-reading.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { begin, generateDuet } from "./duet-ai.ts";
import {
  createRoom,
  loadRoom,
  updateRoom,
  deleteRoom,
  cardStream,
  type RoomData,
} from "./rooms.ts";
import { cloud } from "./cloud.ts";
import { summary } from "./report.ts";
test(
  "joint report uses both charts and manuscripts, retries only painting and discards stale jobs",
  { skip: cloud },
  async (t) => {
    const id = randomUUID().replaceAll("-", "");
    const old = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "sk-test-only-placeholder";
    t.after(async () => {
      if (old) process.env.OPENAI_API_KEY = old;
      else delete process.env.OPENAI_API_KEY;
      const snap = await loadRoom(id);
      if (snap) await deleteRoom(id, snap);
    });
    const base: RoomData = {
      author: "test",
      guest: "guest",
      firstType: 7,
      secondType: 21,
      firstText: "",
      secondText: "",
      firstVersion: 0,
      secondVersion: 0,
      firstTime: null,
      secondTime: null,
      charts: [
        summary(
          { stem: "丁", totals: [1, 4, 1, 1, 1], counts: [3, 4, 2, 2, 1] },
          7,
        )!,
        summary(
          { stem: "癸", totals: [1, 2, 1, 2, 2], counts: [4, 1, 1, 1, 1] },
          21,
        )!,
      ],
    };
    await createRoom(id, base);
    const empty = (await loadRoom(id))!;
    const job = begin();
    const both = {
      ...base,
      firstDone: true,
      secondDone: true,
      firstText: "빨간 우산을 펼쳤다.",
      secondText: "찬 바람에 종이배가 움직인다.",
      joint: job,
    };
    assert.ok(await updateRoom(id, empty, both));
    assert.equal(await updateRoom(id, empty, { ...base }), false);
    let reads = 0,
      paint = 0;
    t.mock.method(
      globalThis,
      "fetch",
      async (url: string, opts: RequestInit) => {
        if (url.endsWith("chat/completions")) {
          reads++;
          const body = JSON.parse(String(opts.body));
          const authors = JSON.parse(body.messages[1].content);
          assert.equal(authors[0].text, both.firstText);
          assert.equal(authors[1].text, both.secondText);
          assert.deepEqual(
            authors.map((a: { chart: unknown }) => a.chart),
            base.charts,
          );
          const result = Object.fromEntries(
            body.response_format.json_schema.schema.required.map(
              (k: string) => [k, "예시"],
            ),
          );
          Object.assign(result, {
            parallels: Object.fromEntries(
              axisKeys.map((k) => [
                k,
                {
                  posA: 0,
                  posB: 4,
                  quoteA: "종이배",
                  quoteB: "찬 바람",
                  a: "가설",
                  b: "장면",
                  bridge: "연결",
                },
              ]),
            ),
            firstQuote: "빨간 우산",
            secondQuote: "없는 인용",
            firstObject: "우산",
            secondObject: "종이배",
          });
          return Response.json({
            choices: [{ message: { content: JSON.stringify(result) } }],
          });
        }
        const form = opts.body as FormData;
        const pictures = form.getAll("image[]") as Blob[];
        assert.equal(pictures.length, 2);
        for (const [i, type] of [7, 21].entries())
          assert.deepEqual(
            Buffer.from(await pictures[i].arrayBuffer()),
            readFileSync("public/types/" + type + ".png"),
          );
        assert.match(String(form.get("prompt")), /우산.*종이배/);
        if (++paint === 1) return new Response(null, { status: 429 });
        return Response.json({
          data: [
            { b64_json: readFileSync("public/types/7.png").toString("base64") },
          ],
        });
      },
    );
    await generateDuet(id, "not-the-current-run");
    assert.equal(reads, 0);
    await generateDuet(id, job.run);
    const failed = (await loadRoom(id))!;
    assert.equal(failed.data.joint?.phase, "failed");
    assert.equal(failed.data.joint?.report?.firstQuote, "빨간 우산");
    assert.equal(failed.data.joint?.report?.secondQuote, "");
    assert.equal(failed.data.joint?.report?.parallels?.rhythm.a, "첫인상");
    assert.ok(failed.data.joint?.report?.fusion);
    assert.equal(failed.data.joint?.report?.parallels?.attention.posA, 0);
    assert.equal(failed.data.joint?.report?.parallels?.attention.posB, 4);
    assert.equal(failed.data.joint?.report?.parallels?.attention.quoteA, "");
    assert.equal(
      failed.data.joint?.report?.parallels?.attention.quoteB,
      "찬 바람",
    );
    const retry = begin(failed.data.joint?.report);
    await updateRoom(id, failed, { ...failed.data, joint: retry });
    await generateDuet(id, retry.run);
    const ready = (await loadRoom(id))!;
    assert.equal(ready.data.joint?.phase, "ready");
    assert.equal(reads, 1);
    assert.equal(paint, 2);
    const path = ready.data.joint!.card!;
    assert.ok(await cardStream(path));
    await deleteRoom(id, ready);
    assert.equal(await cardStream(path), null);
  },
);
