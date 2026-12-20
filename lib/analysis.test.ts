import { accessCookie } from "./access.ts";
process.env.CREATOR_ACCESS_SECRET = "test-access-secret".repeat(3);
process.env.CREATOR_REFERRAL = "TESTCODE";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { POST } from "../app/api/analyze/route.ts";
const origin = "http://127.0.0.1:3000";
function send(data: object, source = origin) {
  return POST(
    new Request(origin + "/api/analyze", {
      method: "POST",
      headers: {
        cookie: accessCookie(false).split(";")[0],
        host: "127.0.0.1:3000",
        origin: source,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id: 7, ...data }),
    }),
  );
}
test("25 different PNG illustrations", () => {
  const hashes = Array.from({ length: 25 }, (_, i) =>
    createHash("sha256")
      .update(readFileSync("public/types/" + (i + 1) + ".png"))
      .digest("hex"),
  );
  assert.equal(new Set(hashes).size, 25);
});
test("analysis, signed scene, matching original and image-only retry", async (t) => {
  const old = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  const oldSite = process.env.SITE_ORIGIN;
  delete process.env.SITE_ORIGIN;
  t.after(() => {
    if (oldSite) process.env.SITE_ORIGIN = oldSite;
    delete process.env.OPENAI_API_KEY;
  });
  assert.equal(
    (await send({ action: "read", text: "글".repeat(120) })).status,
    503,
  );
  assert.equal(
    (await send({ action: "read", key: "sk-test-only-placeholder" })).status,
    400,
  );
  process.env.OPENAI_API_KEY = "sk-test-server-placeholder";
  t.after(() => {
    if (old !== undefined) process.env.OPENAI_API_KEY = old;
  });
  let reads = 0,
    paints = 0;
  const image = readFileSync("public/types/7.png");
  const scene = "새벽빛이 스며든 빈 극장에 흰 새 한 마리가 내려앉는다.";
  const text = "문을 열자 객석 위로 새 한 마리가 날아들었다. ".repeat(6);
  const mock = t.mock.method(
    globalThis,
    "fetch",
    async (url: string, init: RequestInit) => {
      assert.equal(
        new Headers(init.headers).get("Authorization"),
        "Bearer sk-test-server-placeholder",
      );
      if (url.endsWith("/chat/completions")) {
        reads++;
        const payload = JSON.parse(String(init.body));
        assert.equal(payload.store, false);
        assert.equal(
          JSON.parse(payload.messages[1].content).title,
          "불꽃의 연출가",
        );
        return Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reading: "읽기",
                  comparison: "비교",
                  practice: "실습",
                  scene,
                }),
              },
            },
          ],
        });
      }
      assert.ok(url.endsWith("/images/edits"));
      const form = init.body as FormData;
      assert.ok(String(form.get("prompt")).includes(scene));
      assert.ok(!String(form.get("prompt")).includes(text));
      assert.deepEqual(
        Buffer.from(await (form.get("image") as Blob).arrayBuffer()),
        image,
      );
      if (++paints === 1) return new Response(null, { status: 429 });
      return Response.json({ data: [{ b64_json: image.toString("base64") }] });
    },
  );
  assert.equal(
    (await send({ action: "read", text }, "http://untrusted.example")).status,
    403,
  );
  assert.equal((await send({ action: "read", text: "짧은 글" })).status, 400);
  const result = await (await send({ action: "read", text })).json();
  assert.equal(result.scene, scene);
  const paint = { action: "paint", scene, signature: result.signature };
  assert.equal((await send({ ...paint, id: 8 })).status, 400);
  assert.equal((await send({ ...paint, scene: "변경" })).status, 400);
  assert.equal((await send(paint)).status, 429);
  const response = await send(paint);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), image);
  assert.equal(reads, 1);
  assert.equal(paints, 2);
  mock.mock.restore();
});
