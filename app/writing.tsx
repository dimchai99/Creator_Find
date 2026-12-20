"use client";
import { useState, useEffect, useRef } from "react";
import { Download, Sparkles, RefreshCw } from "lucide-react";
import { areas, areaKeys, type Interpretation } from "../lib/report";
const prompts = [
  ["기억 · 창문 · 새벽", "Hope is the thing with feathers", "Emily Dickinson"],
  ["바다 · 고독 · 편지", "Call me Ishmael.", "Herman Melville, Moby-Dick"],
  [
    "그림자 · 숲 · 시간",
    "The woods are lovely, dark and deep",
    "Robert Frost, Stopping by Woods on a Snowy Evening",
  ],
];
import { extraReading } from "../lib/editorial";
type Reading = Record<keyof typeof extraReading, string> &
  Pick<Interpretation, keyof typeof areas> & {
    reading: string;
    comparison: string;
    practice: string;
    scene: string;
    signature: string;
  };
type Config = { ready: boolean };
export default function Writing({
  title,
  id,
  chart,
  portrait,
}: {
  title: string;
  id: number;
  chart: { stem: string; totals: number[]; counts: number[] };
  portrait?: Interpretation;
}) {
  const [index, choose] = useState(0),
    [draft, write] = useState(""),
    [consent, agree] = useState(false),
    [phase, setPhase] = useState(""),
    [reading, setReading] = useState<Reading>(),
    [config, setup] = useState<Config>(),
    [error, report] = useState(""),
    [picture, setPicture] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    fetch("/api/analyze", { cache: "no-store" })
      .then((r) => r.json())
      .then(setup)
      .catch(() => report("서버 연결에 실패했습니다. 새로고침해 주세요."));
    return () => controller.current?.abort();
  }, []);
  useEffect(
    () => () => {
      if (picture) URL.revokeObjectURL(picture);
    },
    [picture],
  );
  function reset() {
    setReading(undefined);
    setPicture("");
    report("");
  }
  async function generate(previous?: Reading) {
    if (phase || !consent) return;
    const abort = new AbortController();
    controller.current = abort;
    report("");
    async function request(data: object) {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...data }),
        signal: abort.signal,
      });
      if (!res.ok) throw new Error((await res.json()).error);
      return res;
    }
    try {
      let result = previous;
      if (!result) {
        setPhase("read");
        result = (await (
          await request({
            action: "read",
            text: draft,
            chart,
            hypothesis: portrait?.hypothesis,
          })
        ).json()) as Reading;
        setReading(result);
      }
      setPhase("paint");
      const res = await request({
        action: "paint",
        scene: result.scene,
        signature: result.signature,
      });
      setPicture(URL.createObjectURL(await res.blob()));
    } catch (e) {
      if (!abort.signal.aborted)
        report(
          e instanceof Error && !(e instanceof TypeError)
            ? e.message
            : "연결을 확인하고 다시 시도해 주세요.",
        );
    } finally {
      setPhase("");
    }
  }
  const busy = !!phase,
    [words, quote, source] = prompts[index];
  return (
    <div className="box writing">
      <div className="kicker">THE SECOND CARD</div>
      <h2>내 글로 그리는 두 번째 카드</h2>
      <p>
        직접 쓴 글을 붙여 넣거나 아래 단어로 짧은 글을 시작해 보세요. 한 문장을
        두 가지로 고쳐 보고, 글 속 장면을 담아 <b>{title}</b> 카드를 새롭게
        그립니다.
      </p>
      <div className="prompt">
        <div className="row">
          <strong>{words}</strong>
          <button
            disabled={busy}
            onClick={() => choose((index + 1) % prompts.length)}
          >
            <RefreshCw size={15} />
            다른 단어
          </button>
        </div>
        <blockquote>
          {quote}
          <br />
          <small>{source}</small>
        </blockquote>
      </div>
      <textarea
        aria-label="창작 글"
        placeholder="떠오르는 장면을 200자 내외로 써 보세요."
        rows={7}
        disabled={busy}
        maxLength={1000}
        value={draft}
        onChange={(e) => {
          write(e.target.value);
          reset();
        }}
      />
      <div className="row">
        <small>앞뒤 공백 제외 최소 100자</small>
        <small>{draft.trim().length} / 1,000자</small>
      </div>
      {config && !config.ready && (
        <p role="alert">
          지금은 AI 분석을 이용할 수 없습니다. 잠시 후 다시 시도해 주세요.
        </p>
      )}
      <label className="check">
        <input
          type="checkbox"
          disabled={busy}
          checked={consent}
          onChange={(e) => agree(e.target.checked)}
        />
        글과 유형, 일간·오행·십신 집계, 첫 리포트의 문체 가설(있는 경우), 원화와
        장면 묘사를 OpenAI에 전송하고 모델 개선에 사용할 수 있음에 동의합니다.
        개인 정보, 기밀 원고, 공유 권한이 없는 글은 입력하지 마세요.
      </label>
      {!reading && (
        <button
          className="primary"
          disabled={
            busy || !config?.ready || !consent || draft.trim().length < 100
          }
          onClick={() => generate()}
        >
          <Sparkles size={19} />
          {busy ? "문장을 읽고 있어요…" : "글 심층 분석하고 내 카드 만들기"}
        </button>
      )}
      <div aria-live="polite">
        {reading && (
          <section className="interpret">
            <div className="kicker">CLOSE READING</div>
            <h2>문장 속의 창작자</h2>
            <div className="reading-nav">
              <a href="#revision">퇴고 실험</a>
              <a href="#crossread">유형과 비교</a>
              <a href="#new-card">
                {phase === "paint" ? "그림 생성 중…" : "개인화 카드"}
              </a>
            </div>
            <h3>글에서 읽은 특징</h3>
            <p>{reading.reading}</p>
            {(
              ["closeReading", "structure", "tension", "alternate"] as const
            ).map((k) => (
              <div key={k}>
                <h3>{extraReading[k]}</h3>
                <p>{reading[k]}</p>
              </div>
            ))}
            <div id="revision" className="revision">
              <h3>한 문장, 두 가지 선택</h3>
              {reading.passage ? (
                <>
                  {(["passage", "versionA", "versionB"] as const).map((k) => (
                    <div key={k}>
                      <small>
                        {k !== "passage" && reading[k] === reading.passage
                          ? (k === "versionA" ? "A" : "B") + " · 원문 유지"
                          : extraReading[k]}
                      </small>
                      <blockquote>{reading[k]}</blockquote>
                    </div>
                  ))}
                  <h4>{extraReading.tradeoff}</h4>
                  <p>{reading.tradeoff}</p>
                </>
              ) : (
                <p>
                  원문과 정확히 일치하는 인용을 찾지 못해 예문은 생략했어요.
                </p>
              )}
              <h4>다음 글을 위한 연습</h4>
              <p>{reading.practice}</p>
            </div>

            <h3 id="crossread">사주와 실제 문장 비교</h3>
            {portrait?.hypothesis && (
              <div className="exercise">
                <small>첫 리포트에서 세운 가설</small>
                <p>{portrait.hypothesis}</p>
              </div>
            )}
            <p>{reading.comparison}</p>
            {areaKeys.map((k) => (
              <div className="compare" key={k}>
                <h4>{areas[k]}</h4>
                <div className={portrait ? "comparison-grid" : ""}>
                  {portrait && (
                    <div>
                      <small>사주에서 읽은 경향</small>
                      <p>{portrait[k]}</p>
                    </div>
                  )}
                  <div>
                    <small>글에서 발견한 단서</small>
                    <p>{reading[k]}</p>
                  </div>
                </div>
              </div>
            ))}
            <h3 id="new-card">글에서 카드로</h3>
            <p>{reading.scene}</p>
            <p>{reading.symbolism}</p>
            <div className="diptych">
              <figure>
                <img src={"/types/" + id + ".png"} alt={title} />
                <figcaption>처음 만난 유형</figcaption>
              </figure>
              <figure>
                {picture ? (
                  <img src={picture} alt={reading.scene} />
                ) : (
                  <div className="waiting">
                    <Sparkles />
                    {busy ? "새 그림을 새기는 중…" : "생성 대기"}
                  </div>
                )}
                <figcaption>내 글에서 태어난 카드</figcaption>
              </figure>
            </div>
            {picture && (
              <a
                className="primary"
                href={picture}
                download={title + "-나의-글.png"}
              >
                <Download />
                개인화 카드 PNG 저장
              </a>
            )}
            {!busy && (
              <button
                className="outline"
                disabled={!consent}
                onClick={() => generate(reading)}
              >
                <RefreshCw size={17} />
                그림만 다시 생성하기
              </button>
            )}
          </section>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
