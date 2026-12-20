import { test } from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "../app/api/access/route.ts";
import { POST as analyze } from "../app/api/analyze/route.ts";
import { hasAccess } from "./access.ts";

const host = "127.0.0.1:3000",
  origin = "http://" + host;
function client(path: string, body?: object, cookie = "", source = origin) {
  return new Request(origin + "/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      host,
      origin: source,
      "Content-Type": "application/json",
      cookie,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
test("referral grants a signed temporary pass, no client payment flags or invalid coupons", async (t) => {
  const saved = { ...process.env };
  t.after(() => {
    process.env = saved;
  });
  process.env.CREATOR_ACCESS_SECRET = "unit-test-access-secret".repeat(2);
  process.env.CREATOR_REFERRAL = "UNIT";
  process.env.OPENAI_API_KEY = "sk-fake-key-for-unit-tests";
  const mock = t.mock.method(globalThis, "fetch", () => {
    throw Error("unexpected upstream request");
  });
  for (const action of ["read", "report", "paint"]) {
    const res = await analyze(
      client("analyze", {
        action,
        id: 7,
        paid: true,
        code: "UNIT",
        text: "원고".repeat(100),
      }),
    );
    assert.equal(res.status, 402);
  }
  assert.equal(mock.mock.callCount(), 0);
  assert.equal((await POST(client("access", { code: "NO" }))).status, 403);
  assert.equal(
    (await POST(client("access", { code: "UNIT" }, "", "https://example.org")))
      .status,
    403,
  );
  const ok = await POST(client("access", { code: " unit " }));
  assert.equal(ok.status, 200);
  const header = ok.headers.get("set-cookie")!;
  assert.match(header, /HttpOnly/);
  assert.ok(!header.includes("UNIT"));
  const cookie = header.split(";")[0];
  assert.equal(
    (await GET(client("access", undefined, cookie)).json()).active,
    true,
  );
  assert.equal(hasAccess(client("access", undefined, cookie + "x")), false);
  t.mock.method(Date, "now", () => new Date().getTime() + 86500000);
  assert.equal(hasAccess(client("access", undefined, cookie)), false);
  delete process.env.CREATOR_ACCESS_SECRET;
  assert.equal((await POST(client("access", { code: "UNIT" }))).status, 503);
});
