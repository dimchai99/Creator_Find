import { facetKeys } from "./critique.ts";
import { accessCookie } from "./access.ts";
process.env.CREATOR_ACCESS_SECRET = "test-access-secret".repeat(3);
process.env.CREATOR_REFERRAL = "TESTCODE";
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate } from "./saju.ts";
import { summary, reportFields, areaKeys } from "./report.ts";
import { lenses, extraReading } from "./editorial.ts";
import { POST } from "../app/api/analyze/route.ts";
test("one distinct creative lens per type", () => {
  assert.equal(lenses.length, 25);
  assert.equal(new Set(lenses).size, 25);
});
const birth = {
  name: "테스트",
  calendar: "solar",
  date: "1999-09-02",
  time: "12:30",
  gender: "none",
  region: "대한민국",
};
const r = calculate(birth);
test("four pillars, calendar conversion and direct element counts", () => {
  assert.deepEqual(r.pillars, ["己卯", "壬申", "丁巳", "丙午"]);
  assert.deepEqual(r.totals, [1, 4, 1, 1, 1]);
  assert.equal(r.animal, "토끼");
  assert.equal(r.lunarDate, "1999년 7월 23일");
  assert.deepEqual(
    calculate({ ...birth, date: "1999-07-23", calendar: "lunar" }),
    r,
  );
  const partial = calculate({ ...birth, time: "" });
  assert.equal(partial.pillars.length, 3);
  assert.deepEqual(partial.totals, [1, 2, 1, 1, 1]);
  assert.equal(
    summary({ ...partial, stem: "丁" }, partial.id)?.시주,
    "미상으로 제외",
  );
  assert.equal(summary({ ...r, stem: "甲" }, r.id), undefined);
});
test("report and writing use only chart aggregates and exclude raw identity", async (t) => {
  const saved = { ...process.env };
  delete process.env.SITE_ORIGIN;
  process.env.OPENAI_API_KEY = "sk-local-unit-test";
  t.after(() => {
    process.env = saved;
  });
  const chart = { stem: "丁", counts: r.counts, totals: r.totals, ...birth };
  const payloads: any[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_: string, options: RequestInit) => {
      const body = JSON.parse(String(options.body));
      payloads.push(body);
      const fields = body.response_format.json_schema.schema.required;
      const point = {
        title: "다시 읽기",
        quote: "원고에 없는 문장",
        body: "가설과 판단 근거",
      };
      return Response.json({
        usage: { prompt_tokens: 123, completion_tokens: 456 },
        choices: [
          {
            message: {
              content: JSON.stringify({
                ...Object.fromEntries(
                  fields.map((k: string) => [k, "분석 결과"]),
                ),
                ...(fields.includes("themes")
                  ? {
                      themes: [point, { ...point, quote: "나무와 숲" }],
                      style: [point],
                      edits: [point],
                      voices: [point],
                      arc: [point, point],
                      profile: Object.fromEntries(facetKeys.map((k) => [k, 1])),
                      books: ["ted", "eco", "ted", "invalid"].map((id) => ({
                        id,
                        similarity: "공통점",
                        contrast: "차이",
                      })),
                    }
                  : {}),
              }),
            },
          },
        ],
      });
    },
  );
  for (const action of ["report", "read"]) {
    const resp = await POST(
      new Request("http://localhost:3000/api/analyze", {
        method: "POST",
        headers: {
          cookie: accessCookie(false).split(";")[0],
          Host: "localhost:3000",
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: r.id,
          hypothesis: "원고의 장면 전환을 확인하기",
          action,
          chart,
          text: "나무와 숲. ".repeat(800),
        }),
      }),
    );
    assert.equal(resp.status, 200);
    assert.equal(resp.headers.get("X-Usage-Text-In"), "123");
    const data = await resp.json();
    assert.ok(
      (action === "report" ? reportFields : areaKeys).every((k) => data[k]),
    );
    const sent = payloads.at(-1).messages[1].content;
    for (const v of [birth.date, birth.time, birth.name])
      assert.equal(sent.includes(v), false);
    assert.equal(sent.includes("나무와 숲"), action === "read");
    assert.equal(JSON.parse(sent).유형의창작습관, lenses[6]);
    if (action === "read") {
      assert.equal(JSON.parse(sent).첫인상, "원고의 장면 전환을 확인하기");
      assert.ok(
        Object.keys(extraReading).every((k) =>
          payloads
            .at(-1)
            .response_format.json_schema.schema.required.includes(k),
        ),
      );
      assert.equal(data.passage, undefined);
      assert.equal(data.versionA, undefined);
      assert.ok(data.closeReading);
      assert.equal(data.themes[0].quote, "");
      assert.equal(data.themes[1].quote, "나무와 숲");
      assert.doesNotMatch(data.themes[0].body, /가설|판단 근거/);
      assert.equal(data.books.length, 2);
    }
  }
});
