"use client";
import { useEffect, useState } from "react";
import { Download, Sparkles, RotateCw } from "lucide-react";
import { axes, axisKeys } from "../../lib/duet-reading";
import type { DuetReading } from "../../lib/duet-ai";
import { motifs, names } from "../../lib/types";
export type SharedResult = {
  phase: "reading" | "painting" | "ready" | "failed";
  run: string;
  report?: DuetReading;
  message?: string;
};
const headings = {
  chemistry: "두 기질이 만나는 지점",
  contrast: "문장과 문장 사이",
  friction: "퇴고에서 의견이 갈릴 때",
  division: "함께 쓰는 순서와 역할",
  exercise: "30분 합작 실험",
};

function Comparison({ r, seat }: { r: DuetReading; seat: number }) {
  const label = (i: number) =>
    "작가 " + (i ? "B" : "A") + " · " + (seat === i ? "나" : "상대");
  const pair = (a: string, b: string, quotes?: string[]) => (
    <div className="side-by-side">
      {[a, b].map((v, i) => (
        <div key={i}>
          <strong>{label(i)}</strong>
          {quotes?.[i] && <q>{quotes[i]}</q>}
          <p>{v}</p>
        </div>
      ))}
    </div>
  );
  const essay = (k: keyof typeof headings) => (
    <div className="essay" key={k}>
      <h4>{headings[k]}</h4>
      <p>{r[k]}</p>
    </div>
  );
  return (
    <div className="comparison">
      {r.parallels && (
        <>
          <h3>두 사람이 함께 붙잡은 질문</h3>
          <p>{r.kinship}</p>
          <h3>두 글을 나란히 읽으면</h3>
          {axisKeys.map((k, i) => {
            const row = r.parallels![k];
            return (
              <section className="axis" key={k}>
                <h4>
                  <small>0{i + 1}</small>
                  {axes[k]}
                </h4>
                {pair(row.a, row.b, [row.quoteA, row.quoteB])}
                <p>{row.bridge}</p>
              </section>
            );
          })}
        </>
      )}
      {essay("contrast")}
      {essay("chemistry")}
      {r.fusion && (
        <>
          <h3>같은 소재, 두 가지 문체</h3>
          <small>두 글의 특징을 살려 AI가 새로 쓴 예문입니다.</small>
          <h4>{r.theme}</h4>
          {pair(r.sampleA!, r.sampleB!)}
          <div className="fusion">
            <strong>두 사람이 함께 쓴다면 · 합작 예문</strong>
            <p>{r.fusion}</p>
          </div>
          <h3>함께 쓸 때 비로소 생기는 것</h3>
          <p>{r.synergy}</p>
          <h3>서로에게서 배울 한 가지</h3>
          {pair(r.learnA!, r.learnB!)}
        </>
      )}
      {essay("friction")}
      {essay("division")}
      {essay("exercise")}
      {r.closing && <blockquote>{r.closing}</blockquote>}
    </div>
  );
}

function Picture({
  id,
  access,
  run,
}: {
  id: string;
  access: string;
  run: string;
}) {
  const [image, set] = useState(""),
    [failed, fail] = useState(false),
    [retry, again] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    let url = "";
    fail(false);
    fetch("/api/duet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "card", id, key: access, run }),
      signal: c.signal,
    })
      .then(async (res) => {
        if (
          !res.ok ||
          !res.headers.get("content-type")?.startsWith("image/png")
        )
          throw Error();
        const blob = await res.blob();
        if (!c.signal.aborted) {
          url = URL.createObjectURL(blob);
          set(url);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => {
      c.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, access, run, retry]);
  if (failed)
    return (
      <button className="outline" onClick={() => again((n) => n + 1)}>
        저장된 카드 다시 불러오기
      </button>
    );
  if (!image) return <p>저장한 카드를 불러오고 있어요…</p>;
  return (
    <>
      <img
        className="shared-print"
        src={image}
        alt="두 사람의 창작 유형과 원고를 결합한 공동 카드"
      />
      <a className="primary" download="둘의-창작-카드.png" href={image}>
        <Download size={18} />
        공동 카드 PNG 저장
      </a>
    </>
  );
}
export default function Joint({
  entries,
  seat,
  joint,
  id,
  access,
  enabled,
  onRetry,
  onStart,
  busy,
}: {
  entries: { type: number; done: boolean }[];
  seat: number;
  joint?: SharedResult;
  enabled: boolean;
  id: string;
  access: string;
  onRetry: () => void;
  onStart: () => void;
  busy: boolean;
}) {
  const r = joint?.report;
  return (
    <section className="panel joint">
      <div className="kicker">THE CREATIVE DUET</div>
      <h2>{r?.headline || "두 사람의 창작 궁합"}</h2>
      {!enabled ? (
        <p>
          이전에 만든 방에는 사주 집계가 없어 글만 공유할 수 있어요.{" "}
          <a href="/">창작 궁합에서 새 방 만들기</a>
        </p>
      ) : (
        <>
          <div className="writers">
            {entries.map(({ type, done }, i) => (
              <div key={i}>
                <img src={"/types/" + type + ".png"} alt="" />
                <div>
                  <small>
                    작가 {i ? "B" : "A"} · {i === seat ? "나" : "상대"}
                  </small>
                  <b>
                    {motifs[Math.floor((type - 1) / 5)]}의{" "}
                    {names[Math.floor((type - 1) / 5)][(type - 1) % 5]}
                  </b>
                  <small>{done ? "완성" : "작성 중"}</small>
                </div>
              </div>
            ))}
          </div>
          <div role="status">
            {!joint && entries.every((e) => e.done) ? (
              <>
                <p>
                  두 글이 모두 완성됐어요. 한 사람만 추천코드를 인증하면 둘 다
                  결과를 볼 수 있어요.
                </p>
                <button className="primary" disabled={busy} onClick={onStart}>
                  궁합 분석과 공동 카드 만들기
                </button>
              </>
            ) : !joint ? (
              <p>
                {entries[seat].done
                  ? "내 글을 완성했어요. 상대가 글을 완성하면 궁합 분석을 시작할 수 있어요."
                  : "두 글을 완성하면 사주와 문체를 나란히 읽고, 같은 소재로 쓴 두 가지 예문과 합작 장면, 공동 카드를 만나요."}
              </p>
            ) : joint.phase === "reading" ? (
              <p className="duet-progress">
                <Sparkles size={18} />두 사람의 사주와 글을 함께 읽고 있어요…
              </p>
            ) : joint.phase === "painting" ? (
              <p className="duet-progress">
                <Sparkles size={18} />
                리포트가 완성됐어요. 공동 카드를 그리고 있어요…
              </p>
            ) : null}
          </div>
          {r && (
            <>
              <p className="joint-lead">{r.overview}</p>
              <div className="paired-readings">
                {[r.firstReading, r.secondReading].map((reading, i) => {
                  const quote = i ? r.secondQuote : r.firstQuote;
                  return (
                    <section key={i}>
                      <h3>
                        작가 {i ? "B" : "A"} · {i === seat ? "나" : "상대"}의
                        창작 방식
                      </h3>
                      {quote && <blockquote>“{quote}”</blockquote>}
                      <p>{reading}</p>
                    </section>
                  );
                })}
              </div>
              <Comparison r={r} seat={seat} />
              <section className="shared-art">
                <div>
                  <div className="kicker">OUR CARD</div>
                  <h3>한 장면에 담은 두 사람</h3>
                  <p>
                    <b>작가 A</b>　{r.firstObject}
                    <br />
                    <b>작가 B</b>　{r.secondObject}
                  </p>
                  <p>{r.scene}</p>
                </div>
                <div>
                  {joint?.phase === "ready" ? (
                    <Picture
                      key={joint.run}
                      id={id}
                      access={access}
                      run={joint.run}
                    />
                  ) : (
                    joint?.phase === "painting" && (
                      <div className="waiting">
                        <Sparkles />두 이야기를 그림으로 엮고 있어요…
                      </div>
                    )
                  )}
                </div>
              </section>
            </>
          )}
          {joint?.phase === "failed" && (
            <div>
              <p role="alert">{joint.message}</p>
              <button className="outline" disabled={busy} onClick={onRetry}>
                <RotateCw size={16} />
                {r ? "그림만 다시 생성하기" : "궁합 분석 다시 시도"}
              </button>
            </div>
          )}
          {joint && (
            <small>
              같은 방의 두 사람에게 동일한 결과가 보입니다. 사주 해석은 창작을
              위한 자기탐색 자료입니다.
            </small>
          )}
        </>
      )}
    </section>
  );
}
