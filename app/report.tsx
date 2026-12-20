"use client";
import { useEffect, useState, useRef } from "react";
import { Printer, Download, Sparkles, ArrowUpRight } from "lucide-react";
import {
  personalKeys,
  areaKeys,
  areas,
  periods,
  sections,
  labels,
  five,
  symbol,
  type Interpretation,
} from "../lib/report";
import type { Birth, calculate } from "../lib/saju";
import { useCheckout } from "./checkout";
import { Portrait, Fold } from "./portrait";
import { strengths } from "../lib/types";
import Writing from "./writing";
import "./report.css";
type Result = ReturnType<typeof calculate>;
const pillars = ["년주 年柱", "월주 月柱", "일주 日柱", "시주 時柱"];
const periodsList = Object.keys(periods) as (keyof typeof periods)[];
const colors = ["#386850", "#a23c2a", "#936316", "#676274", "#315578"];
const two = (n: number) => String(n).padStart(2, "0");
function Chart({ values, names }: { values: number[]; names: string[] }) {
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <div className="chart">
      {values.map((n, i) => (
        <div key={names[i]}>
          <span>{names[i]}</span>
          <div className="track">
            <div
              style={{
                width: (100 * n) / total + "%",
                background: names === five ? colors[i] : "#9c7a3d",
              }}
            />
          </div>
          <b>{n}</b>
          <small>{((100 * n) / total).toFixed(1)}%</small>
        </div>
      ))}
    </div>
  );
}
export default function Report({ r, b }: { r: Result; b: Birth }) {
  const checkout = useCheckout();
  const [result, set] = useState<Interpretation>(),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [issued] = useState(() =>
    new Date().toLocaleDateString("ko-KR", {
      timeZone: "Asia/Seoul",
      dateStyle: "long",
    }),
  );
  const page = useRef<HTMLDivElement>(null),
    ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  const stem = r.pillars[2][0],
    chart = { stem, totals: r.totals, counts: r.counts };
  const extremes = (v: number[], max: boolean) =>
    five
      .filter((_, i) => v[i] === (max ? Math.max(...v) : Math.min(...v)))
      .join(" · ");
  async function analyze() {
    if (busy) return;
    fail("");
    wait(true);
    const controller = new AbortController();
    ctrl.current = controller;
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "report", id: r.id, chart }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) {
        fail(data.error || "분석을 마치지 못했습니다. 다시 시도해 주세요.");
        return;
      }
      set(data);
      requestAnimationFrame(() => document.getElementById("portrait")?.focus());
    } catch {
      if (!controller.signal.aborted)
        fail("응답을 받지 못했어요. 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    let closed: HTMLDetailsElement[] = [];
    const expand = () => {
      closed = Array.from(
        page.current?.querySelectorAll<HTMLDetailsElement>(
          "details:not([open])",
        ) ?? [],
      );
      closed.forEach((el) => (el.open = true));
    };
    const restore = () => {
      closed.forEach((el) => (el.open = false));
      closed = [];
    };
    window.addEventListener("beforeprint", expand);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", expand);
      window.removeEventListener("afterprint", restore);
    };
  }, []);
  function save() {
    if (!page.current) return;
    const clone = page.current.cloneNode(true) as HTMLElement;
    clone.querySelectorAll(".no-paper").forEach((el) => el.remove());
    clone.querySelectorAll("details").forEach((el) => (el.open = true));
    clone.style.position = "absolute";
    clone.style.left = "-10000px";
    document.body.appendChild(clone);
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", clone.innerText], {
        type: "text/plain;charset=utf-8",
      }),
    );
    clone.remove();
    const a = document.createElement("a");
    a.href = url;
    a.download = r.title + "-창작리포트.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <>
      <div className="folio" ref={page} id="report">
        <div className="report-actions no-paper">
          <a href="#catalog">
            유형 도감 <ArrowUpRight size={15} />
          </a>
          <button onClick={save}>
            <Download size={16} />
            문장 저장
          </button>
          <button onClick={() => window.print()}>
            <Printer size={16} />
            PDF 저장 / 인쇄
          </button>
        </div>
        <div
          id={result ? "portrait" : undefined}
          tabIndex={-1}
          key={result ? "ai" : "base"}
        >
          <Portrait
            counts={r.counts}
            image={"/types/" + r.id + ".png"}
            title={r.title}
            caption={
              (b.name.trim() ? b.name.trim() + " 님의 " : "나의 ") +
              "창작 리포트 · " +
              issued
            }
            copy={
              result ?? {
                headline: r.title,
                subtitle: strengths[r.g],
                portraitLine: [
                  "당신은 익숙한 이야기에도 자기만의 질문을 던지는 사람이에요.",
                  "당신은 스쳐 가는 감각을 붙잡아 장면으로 옮기는 사람이에요.",
                  "당신은 아이디어를 독자의 손에 닿는 작품으로 완성하는 사람이에요.",
                  "당신은 흩어진 장면 사이에서 이야기의 질서를 찾는 사람이에요.",
                  "당신은 낯선 것을 오래 들여다보고 자기 언어로 다시 풀어내는 사람이에요.",
                ][r.g],
              }
            }
          />
        </div>
        <Fold n={1} title="만세력 사주팔자">
          <p>
            태어난 연·월·일·시를 두 글자씩 짝지어 나타낸 표를 명식이라고 해요.
            일주 위쪽에 있는 일간{" "}
            <b>
              {stem}({symbol(stem).reading})
            </b>
            이 이번 해석의 출발점이에요.
          </p>
          <div className="byline">
            <span>
              양력 {r.solar} · {b.time || "시간 미상"}
            </span>
            <span>음력 {r.lunarDate}</span>
            <span>{r.animal}띠</span>
            <span>일간 오행 {five[r.e]}</span>
          </div>
          <div className="pillar-grid">
            {pillars.map((name, i) => (
              <div className={i === 2 ? "day-pillar" : ""} key={name}>
                <strong>{name}</strong>
                {r.pillars[i] ? (
                  [...r.pillars[i]].map((v, j) => {
                    const x = symbol(v);
                    return (
                      <div
                        className="glyph"
                        key={j}
                        style={{ color: colors[x.element] }}
                      >
                        <b>{v}</b>
                        <span>
                          {x.reading} · {five[x.element][0]}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="unknown">시각 미상</div>
                )}
              </div>
            ))}
          </div>
          <small>
            위는 천간, 아래는 지지입니다. 띠는 음력 연도 기준입니다.{" "}
            {r.known
              ? "한국 표준시 입력값을 사용하며 진태양시 보정은 하지 않습니다."
              : "시간을 몰라 정오의 연·월·일주로 계산하고 시주는 제외했어요."}
          </small>
        </Fold>
        <Fold n={2} title="오행과 십신 분포">
          <div className="chart-grid">
            <div>
              <b>오행</b>
              <small>명식 {r.pillars.length * 2}글자</small>
              <Chart values={r.totals} names={five} />
              <p>
                가장 많은 오행　<b>{extremes(r.totals, true)}</b>
                <br />
                가장 적은 오행　<b>{extremes(r.totals, false)}</b>
              </p>
            </div>
            <div>
              <b>십신 다섯 그룹</b>
              <small>합계 {r.counts.reduce((a, b) => a + b, 0)}개</small>
              <Chart values={r.counts} names={labels} />
              <p>
                유형을 정한 그룹　<b>{labels[r.g]}</b>
              </p>
            </div>
          </div>
          <small>
            오행은 겉으로 드러난 글자를 하나씩 셉니다. 십신은 일간을 뺀 천간과
            지지 안의 지장간을 모두 세며, 최다 빈도가 같으면 표의 앞 그룹을
            선택해요. 비율은 글자 수의 비중으로, 능력 점수나 운세 확률은
            아닙니다.
          </small>
        </Fold>
        {!result ? (
          <section className="leaf no-paper">
            <h3>내가 이야기를 만드는 방식</h3>
            <p>
              일간과 두 분포를 바탕으로 성격과 창작 기질을 해석합니다. 같은{" "}
              {r.title} 안에서 나만의 차이, 막힘을 푸는 방법, 도움을 청할 때 쓸
              질문까지 살펴보세요.
            </p>
            <small className="ai-note" id="report-note">
              분석을 시작하면 일간, 오행·십신 집계와 창작 유형만 OpenAI로
              전송됩니다. 입력과 응답은 모델 개선에 사용될 수 있습니다.
            </small>
            <button
              className="primary"
              aria-describedby="report-note"
              disabled={busy || checkout.busy}
              onClick={() => checkout.begin("report", analyze)}
            >
              <Sparkles size={18} />
              {busy
                ? "창작 기질을 해석하고 있어요…"
                : error
                  ? "심층 분석 다시 시도"
                  : "AI 창작 기질 심층 분석"}
            </button>
            {checkout.popup}
            {error && <p role="alert">{error}</p>}
          </section>
        ) : (
          <>
            <Fold n={3} title="성격과 창작 기질">
              <p>{result.personality}</p>
              <h4>{sections.balance}</h4>
              <p>{result.balance}</p>
            </Fold>
            <Fold n={4} title="나의 작업 방식">
              {personalKeys.map((k) => (
                <div
                  key={k}
                  className={k === "hypothesis" ? "exercise" : "essay"}
                >
                  <h4>{sections[k]}</h4>
                  <p>{result[k]}</p>
                </div>
              ))}
            </Fold>
            <Fold n={5} title="시선이 작품이 되기까지">
              {areaKeys.map((k, i) => (
                <div className="essay" key={k}>
                  <h4>
                    <small>{two(i + 1)}</small>
                    {areas[k]}
                  </h4>
                  <p>{result[k]}</p>
                </div>
              ))}
            </Fold>
            <Fold n={6} title="하루의 작업을 나누는 법">
              {periodsList.map((k) => (
                <div key={k} className="essay">
                  <h4>{periods[k]}</h4>
                  <p>{result[k]}</p>
                </div>
              ))}
              <div className="exercise">
                <h4>{sections.experiment}</h4>
                <p>{result.experiment}</p>
              </div>
              <div className="report-actions no-paper">
                <button onClick={save}>
                  <Download size={16} />
                  문장 저장
                </button>
                <button onClick={() => window.print()}>
                  <Printer size={16} />
                  PDF 저장 / 인쇄
                </button>
              </div>
            </Fold>
          </>
        )}
        <p className="colophon">
          명리의 상징을 활용한 자기탐색 자료입니다. 창작 성향과 일과는 직접
          시험해 볼 제안이며 과학적 진단이나 예측이 아닙니다.
        </p>
      </div>
      <Writing title={r.title} id={r.id} chart={chart} portrait={result} />
    </>
  );
}
