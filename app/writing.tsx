"use client";
import { useState, useEffect, useRef } from "react";
import { Download, Sparkles, RefreshCw } from "lucide-react";
import { areas, areaKeys, type Interpretation } from "../lib/report";
const prompts = [
  ["기억 · 창문 · 새벽", "희망은 깃털 달린 것.", "에밀리 디킨슨"],
  [
    "바다 · 고독 · 편지",
    "나를 이슈메일이라 불러 다오.",
    "허먼 멜빌, 『모비 딕』",
  ],
  [
    "그림자 · 숲 · 시간",
    "숲은 아름답고 어둡고 깊다.",
    "로버트 프로스트, 「눈 내리는 저녁 숲가에 멈춰 서서」",
  ],
];
import { Portrait, Fold } from "./portrait";
import { useCheckout } from "./checkout";
import { extraReading } from "../lib/editorial";
import {
  type Critique,
  type Point,
  chapters,
  shelf,
  maxManuscript,
} from "../lib/critique";
function Notes({ items }: { items: Point[] }) {
  return items.map((item, i) => (
    <div className="close-note" key={i}>
      <h4>{item.title}</h4>
      {item.quote && <blockquote>{item.quote}</blockquote>}
      <p>{item.body}</p>
    </div>
  ));
}
type Reading = Critique &
  Record<keyof typeof extraReading, string> &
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
  const checkout = useCheckout();
  const [index, choose] = useState(0),
    [draft, write] = useState(""),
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
    if (phase) return;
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
        requestAnimationFrame(() =>
          document.getElementById("writing-portrait")?.focus(),
        );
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
  const busy = !!phase || checkout.busy,
    [words, quote, source] = prompts[index];
  return (
    <div className="box writing">
      <div className="kicker">THE SECOND CARD</div>
      <h2>내 글로 그리는 두 번째 카드</h2>
      <p>
        직접 쓴 글을 붙여 넣거나 아래 단어로 짧은 글을 시작해 보세요. 처음 눈에
        띈 장면부터 다시 읽으며 달라진 인상까지 아홉 장의 평론으로 만나 보세요.
        글 속 장면으로 <b>{title}</b> 카드도 새로 그립니다.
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
          “{quote}”
          <br />
          <small>{source}</small>
        </blockquote>
      </div>
      <textarea
        aria-label="창작 글"
        placeholder="시나 소설, 에세이 한 편 또는 마음에 걸리는 대목을 들려주세요."
        rows={7}
        disabled={busy}
        aria-invalid={draft.length > maxManuscript}
        value={draft}
        onChange={(e) => {
          write(e.target.value);
          reset();
        }}
      />
      <div className="row">
        <small>앞뒤 공백 제외 최소 100자</small>
        <small>{draft.length.toLocaleString("ko-KR")} / 12,000자</small>
      </div>
      {draft.length > maxManuscript && (
        <p role="alert">읽어 볼 부분을 12,000자 이내로 골라 주세요.</p>
      )}
      {config && !config.ready && (
        <p role="alert">
          지금은 AI 분석을 이용할 수 없습니다. 잠시 후 다시 시도해 주세요.
        </p>
      )}
      <small className="ai-note" id="writing-note">
        분석을 시작하면 글, 유형, 사주 집계와 첫 리포트의 인상(있는 경우)을
        OpenAI에 보냅니다. 카드 생성 시에는 원화와 장면 묘사를 보냅니다. 입력과
        응답은 모델 개선에 사용될 수 있으니 개인 정보나 비공개 원고는 제외해
        주세요.
      </small>
      {!reading && (
        <button
          className="primary"
          disabled={
            busy ||
            !config?.ready ||
            draft.trim().length < 100 ||
            draft.length > maxManuscript
          }
          aria-describedby="writing-note"
          onClick={() => checkout.begin("writing", () => generate())}
        >
          <Sparkles size={19} />
          {phase ? "문장을 읽고 있어요…" : "글 심층 분석하고 내 카드 만들기"}
        </button>
      )}
      {checkout.popup}
      <div aria-live="polite">
        {reading && (
          <section className="interpret">
            <div id="writing-portrait" tabIndex={-1}>
              <Portrait
                copy={reading}
                profile={reading.profile}
                title={title}
                image={picture || "/types/" + id + ".png"}
                caption="작품으로 읽는 창작자"
              />
            </div>
            <a className="solo-jump" href="#new-card">
              {phase === "paint"
                ? "개인화 카드 그리는 중…"
                : "개인화 카드 보기 ↓"}
            </a>
            <Fold n={1} title={chapters[0]}>
              <p>{reading.reading}</p>
            </Fold>
            <Fold n={2} title={chapters[1]}>
              <Notes items={reading.themes} />
              <h4>다른 쪽에서 읽어 본다면</h4>
              <p>{reading.alternate}</p>
            </Fold>
            <Fold n={3} title={chapters[2]}>
              <ol className="arc">
                {reading.arc.map((item, i) => (
                  <li key={i}>
                    <h4>{item.title}</h4>
                    <p>{item.body}</p>
                  </li>
                ))}
              </ol>
              <p>{reading.structure}</p>
            </Fold>
            <Fold n={4} title={chapters[3]}>
              <Notes items={reading.voices} />
            </Fold>
            <Fold n={5} title={chapters[4]}>
              <Notes items={reading.style} />
              <h4>한 단어를 가려 보면</h4>
              <p>{reading.closeReading}</p>
            </Fold>
            <Fold n={6} title={chapters[5]}>
              <p>{reading.craft}</p>

              <h4>처음 떠올린 모습과 글에서 만난 모습</h4>
              <p>{reading.comparison}</p>
              {areaKeys.map((k) => (
                <div className="compare" key={k}>
                  <h4>{areas[k]}</h4>
                  <div className={portrait ? "comparison-grid" : ""}>
                    {portrait && (
                      <div>
                        <small>사주로 떠올린 모습</small>
                        <p>{portrait[k]}</p>
                      </div>
                    )}
                    <div>
                      <small>작품을 읽고 나니</small>
                      <p>{reading[k]}</p>
                    </div>
                  </div>
                </div>
              ))}
            </Fold>
            <Fold n={7} title={chapters[6]}>
              <h4>고쳐 써도 남겨 두고 싶은 것</h4>
              <p>{reading.tension}</p>
              <Notes items={reading.edits} />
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
            </Fold>
            <Fold n={8} title={chapters[7]}>
              {reading.books.map((book) => (
                <div className="close-note" key={book.id}>
                  <h4>{shelf[book.id]}</h4>
                  <p>{book.similarity}</p>
                  <p>{book.contrast}</p>
                </div>
              ))}
            </Fold>
            <Fold n={9} title={chapters[8]}>
              <p>{reading.afterword}</p>
              <blockquote className="last-line">{reading.lastLine}</blockquote>
            </Fold>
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
                aria-describedby="writing-note"
                disabled={checkout.busy}
                onClick={() => checkout.begin("paint", () => generate(reading))}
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
