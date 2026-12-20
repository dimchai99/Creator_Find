"use client";
import { useState, useRef } from "react";
import {
  BookOpen,
  CircleHelp,
  UserRound,
  UsersRound,
  ArrowRight,
  LockKeyhole,
  Download,
  X,
  MapPin,
} from "lucide-react";
import { calculate, type Birth } from "../lib/saju";
import {
  elements,
  groups,
  strengths,
  risks,
  names,
  motifs,
} from "../lib/types";
import Report from "./report";
import DuetStart from "./duet-start";
type Result = ReturnType<typeof calculate>;
const empty: Birth = {
  name: "",
  date: "",
  time: "",
  calendar: "solar",
  gender: "none",
  region: "대한민국",
};
const pad = (n: number) => String(n).padStart(2, "0");
const tips = [
  "새로운 시각을 제안하고 첫 시안을 그려 보세요.",
  "떠오른 장면을 세 가지 버전으로 표현해 보세요.",
  "작품을 건넬 한 사람과 공개 날짜를 정해 보세요.",
  "전체 흐름을 짠 뒤 꼭 필요한 장면만 남겨 보세요.",
  "작품의 중심 질문을 정하고 관련 자료를 하나만 골라 보세요.",
];
const theme = [
  "낯선 곳에 씨앗을 심듯 작은 가능성을 키웁니다.",
  "강렬한 순간의 열기를 작품에 담아냅니다.",
  "익숙한 일상에서 오래 남을 형태를 빚어냅니다.",
  "흩어진 요소를 다듬어 선명한 윤곽을 만듭니다.",
  "감정의 흐름을 따라 숨은 이야기를 길어 올립니다.",
];
const roles = [
  "방향 제안",
  "아이디어 발상",
  "제작과 공개",
  "구성과 편집",
  "자료 조사",
];
function Star() {
  return (
    <svg
      viewBox="0 0 48 48"
      width="40"
      height="40"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
    >
      <circle cx="24" cy="24" r="16" />
      {Array.from({ length: 16 }, (_, i) => (
        <path
          key={i}
          transform={"rotate(" + i * 22.5 + " 24 24)"}
          fill="currentColor"
          strokeWidth=".5"
          d={"M22 24 L24 " + (i % 4 === 0 ? 0 : i % 2 ? 13 : 5) + " L26 24Z"}
        />
      ))}
    </svg>
  );
}
function Fields({ b, set }: { b: Birth; set: (b: Birth) => void }) {
  const [unknown, U] = useState(false);
  const date = b.date ? b.date.split("-") : ["", "", ""];
  const update = (k: keyof Birth, v: string) => set({ ...b, [k]: v });
  return (
    <div className="fields">
      <label>
        이름 또는 필명 <small>선택</small>
        <input
          placeholder="이름을 입력해 주세요"
          maxLength={40}
          value={b.name}
          onChange={(e) => update("name", e.target.value)}
        />
      </label>
      <div>
        <div className="row">
          생년월일
          <div className="choices">
            {["양력", "음력", "윤달"].map((l, i) => (
              <button
                key={l}
                type="button"
                aria-pressed={b.calendar === ["solar", "lunar", "leap"][i]}
                onClick={() =>
                  update("calendar", ["solar", "lunar", "leap"][i])
                }
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="date">
          {["년", "월", "일"].map((unit, i) => (
            <select
              key={unit}
              required
              aria-label={"출생 " + unit}
              value={date[i]}
              onChange={(e) => {
                date[i] = e.target.value;
                update("date", date.join("-"));
              }}
            >
              <option value="" disabled hidden>
                {i === 0 ? "연도" : unit}
              </option>
              {Array.from(
                {
                  length: [
                    new Date().getFullYear() - 1899,
                    12,
                    b.calendar === "solar" ? 31 : 30,
                  ][i],
                },
                (_, j) => {
                  const v = pad(i ? j + 1 : new Date().getFullYear() - j);
                  return (
                    <option value={v} key={v}>
                      {v}
                      {unit}
                    </option>
                  );
                },
              )}
            </select>
          ))}
        </div>
      </div>
      <div>
        <div className="row">
          태어난 시간
          <label className="check">
            <input
              type="checkbox"
              checked={unknown}
              onChange={(e) => {
                U(e.target.checked);
                update("time", "");
              }}
            />
            시간 모름
          </label>
        </div>
        <div className="two">
          {["시", "분"].map((unit, i) => (
            <select
              key={unit}
              aria-label={"출생 " + unit}
              disabled={unknown}
              required={!unknown}
              value={b.time.split(":")[i] || ""}
              onChange={(e) => {
                let t = b.time ? b.time.split(":") : ["", "00"];
                t[i] = e.target.value;
                update("time", t.join(":"));
              }}
            >
              <option value="" disabled hidden>
                {unit}
              </option>
              {Array.from({ length: i ? 60 : 24 }, (_, j) => (
                <option value={pad(j)} key={j}>
                  {pad(j)}
                  {unit}
                </option>
              ))}
            </select>
          ))}
        </div>
      </div>
      <div className="two">
        <label>
          성별 <small>선택</small>
          <select
            value={b.gender}
            onChange={(e) => update("gender", e.target.value)}
          >
            <option value="none">선택 안 함</option>
            <option>여성</option>
            <option>남성</option>
            <option>기타</option>
          </select>
        </label>
        <div>
          출생지
          <div className="region">
            <MapPin size={16} />
            대한민국
          </div>
        </div>
      </div>
    </div>
  );
}
function Art({ e, id }: { e: number; id?: number }) {
  return id ? (
    <img
      className="art unique"
      src={"/types/" + id + ".png"}
      alt={motifs[e] + "의 " + names[e][(id - 1) % 5] + " 판화"}
      loading="lazy"
    />
  ) : (
    <div className={"art a" + e} aria-hidden="true" />
  );
}
async function save(r: Result) {
  const image = new Image();
  image.src = "/types/" + r.id + ".png";
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 660;
  canvas.height = 1140;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#f6f1e5";
  c.fillRect(0, 0, 660, 1140);
  c.drawImage(image, 60, 30, 540, 900);
  c.textAlign = "center";
  c.fillStyle = "#836534";
  c.font = "22px Georgia";
  c.fillText("THE CREATOR’S ARCHIVE   ·   " + pad(r.id) + " / 25", 330, 989);
  c.fillStyle = "#171815";
  c.font = '600 46px "Noto Serif KR", serif';
  c.fillText(r.title, 330, 1060);
  c.font = "22px Pretendard";
  c.fillText(elements[r.e] + "  ·  " + groups[r.g], 330, 1110);
  const link = document.createElement("a");
  link.download = r.title + ".png";
  link.href = canvas.toDataURL();
  link.click();
}
function Profile({ e, g }: { e: number; g: number }) {
  return (
    <>
      <small>
        NO. {pad(e * 5 + g + 1)}　{elements[e]} · {groups[g]}
      </small>
      <h2>
        {motifs[e]}의 {names[e][g]}
      </h2>
      <p>{theme[e]}</p>
      <p>
        <b>강점</b>　{strengths[g]}
        <br />
        <b>주의점</b>　{risks[g]}
      </p>
      <p>{tips[g]}</p>
    </>
  );
}
export default function Home() {
  const [pair, M] = useState(false),
    [a, A] = useState(empty),
    [b, B] = useState(empty),
    [results, R] = useState<Result[]>([]),
    [error, E] = useState(""),
    [selected, F] = useState(-1);
  const dialog = useRef<HTMLDialogElement>(null);
  function show(id: number) {
    F(id);
    dialog.current?.showModal();
  }
  const [r, s] = results;
  return (
    <>
      <header>
        <nav>
          <a href="./" className="logo">
            <Star />
            창작자 도감
          </a>
          <a href="#catalog">
            <BookOpen />
            유형 도감
          </a>
          <button onClick={() => show(-1)}>
            <CircleHelp />
            서비스 소개
          </button>
        </nav>
      </header>
      <main>
        <div className="hero">
          <section className="intro">
            <div className="kicker">THE CREATOR’S ARCHIVE</div>
            <h1>
              당신은 어떤
              <br />
              창작자인가요?
            </h1>
            <p>
              태어난 순간의 사주와 당신의 글로
              <br />
              나만의 창작 기질과 가능성을 발견해 보세요.
            </p>
            <div
              className="fan"
              aria-label="숲, 심해, 불꽃을 상징하는 타로 카드"
            >
              <div className="orbit" />
              <i>✦</i>
              <i>✧</i>
              <i>✦</i>
              <i>✧</i>
              <Art e={0} />
              <Art e={1} />
              <Art e={4} />
            </div>
          </section>
          <section id="form" className="panel">
            <div className="tabs">
              {["개인 분석", "창작 궁합"].map((l, i) => (
                <button
                  key={l}
                  aria-pressed={pair === !!i}
                  onClick={() => {
                    M(!!i);
                    R([]);
                    E("");
                  }}
                >
                  {i ? <UsersRound /> : <UserRound />}
                  {l}
                </button>
              ))}
            </div>
            <form
              onChange={() => {
                E("");
                R([]);
              }}
              onSubmit={(e) => {
                e.preventDefault();
                E("");
                try {
                  R(pair ? [calculate(a), calculate(b)] : [calculate(a)]);
                  requestAnimationFrame(() => {
                    const el = document.getElementById("result");
                    el?.focus();
                    el?.scrollIntoView();
                  });
                } catch (ex) {
                  E(
                    ex instanceof Error && /[가-힣]/.test(ex.message)
                      ? ex.message
                      : "입력한 날짜와 윤달 여부를 확인해 주세요.",
                  );
                }
              }}
            >
              {pair && <h3>첫 번째 창작자</h3>}
              <Fields
                b={a}
                set={(v) => {
                  A(v);
                  R([]);
                  E("");
                }}
              />
              {pair && (
                <>
                  <h3>두 번째 창작자</h3>
                  <Fields
                    b={b}
                    set={(v) => {
                      B(v);
                      R([]);
                      E("");
                    }}
                  />
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="primary">
                {pair ? "창작 궁합 확인하기" : "나의 창작자 유형 보기"}
                <ArrowRight />
              </button>
              <div className="privacy">
                <LockKeyhole size={14} />
                입력한 출생 정보는 저장되지 않습니다.
              </div>
            </form>
          </section>
        </div>
        {r && (
          <section id="result" tabIndex={-1}>
            {results.map((x, i) => (
              <article key={i}>
                <Art e={x.e} id={x.id} />
                <div>
                  <h3>
                    {[a, b][i].name ||
                      (pair ? (i ? "두 번째 창작자" : "첫 번째 창작자") : "나")}
                    의 창작 유형
                  </h3>
                  <Profile {...x} />
                  <details>
                    <summary>계산 근거</summary>
                    <p>
                      연 · 월 · 일{x.known ? " · 시" : ""}주　
                      {x.pillars.join(" / ")}
                      <br />
                      {groups.map((g, j) => g + " " + x.counts[j]).join(" · ")}
                    </p>
                    일간 오행과 나머지 천간 및 지장간의 십신 빈도를 조합합니다.
                    동점은 표시 순서로 정합니다.{" "}
                    {x.known
                      ? ""
                      : "시간 미상은 정오 기준으로 시주를 제외합니다."}
                  </details>
                  <button className="outline" onClick={() => save(x)}>
                    <Download />
                    카드 PNG 저장
                  </button>
                </div>
              </article>
            ))}
            {s ? (
              <>
                {" "}
                <DuetStart
                  charts={[r, s].map((x) => ({
                    stem: x.pillars[2][0],
                    totals: x.totals,
                    counts: x.counts,
                  }))}
                  ids={[r.id, s.id]}
                  titles={[r.title, s.title]}
                />
                <div className="box">
                  <h2>함께 만드는 창작</h2>
                  <p>
                    {r.g === s.g
                      ? "두 분은 " +
                        roles[r.g] +
                        "에 함께 몰입할 수 있어요. 첫 시안과 최종 검토를 나누고 다음 작업에서는 서로 역할을 바꿔 보세요."
                      : (a.name || "첫 번째 창작자") +
                        " 님은 " +
                        roles[r.g] +
                        " 단계, " +
                        (b.name || "두 번째 창작자") +
                        " 님은 " +
                        roles[s.g] +
                        " 단계를 맡아 서로의 강점을 연결해 보세요."}
                  </p>
                  <p>
                    의견이 갈리면 각자 중요하게 여기는 기준을 한 가지씩 적고, 두
                    기준을 살린 작은 시안을 먼저 만들어 보세요.
                  </p>
                </div>
              </>
            ) : (
              <Report key={r.pillars.join("") + a.date + a.time} r={r} b={a} />
            )}
          </section>
        )}
        <section id="catalog">
          <div className="kicker">THE COLLECTION</div>
          <h2>25가지 창작자 유형</h2>
          <div className="collection">
            {names.flatMap((row, e) =>
              row.map((n, g) => (
                <button key={n} onClick={() => show(e * 5 + g)}>
                  <Art e={e} id={e * 5 + g + 1} />
                  <small>NO. {pad(e * 5 + g + 1)}</small>
                  {motifs[e]}의 {n}
                </button>
              )),
            )}
          </div>
        </section>
        <footer>
          오락과 자기탐색을 위한 콘텐츠로 과학적인 성격·능력 검사가 아닙니다.
          한국 표준시 기준이며 역사적 시간대와 진태양시 보정은 지원하지
          않습니다.
        </footer>
      </main>
      <dialog ref={dialog}>
        <button aria-label="닫기" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        {selected < 0 ? (
          <>
            <h2>창작자 도감</h2>
            <p>
              태어난 날의 오행과 사주에서 두드러지는 십신 그룹을 조합해 25가지
              창작 유형 중 하나를 찾아요. 두 사람의 협업 방식도 살펴볼 수
              있어요.
            </p>
            <p>
              한국 출생 기준이며 시간 미상은 시주를 제외해요. 이름과 성별은 유형
              계산에 사용하지 않습니다. 결과는 자기탐색을 위한 오락
              콘텐츠입니다.
            </p>
            <p>
              이름과 생년월일, 시각은 브라우저에서만 계산합니다. AI 분석을
              요청하면 일간·오행·십신 집계와 유형을 전송합니다. 글 분석을
              요청하는 경우 글과 유형 정보가 서버와 OpenAI에 전송됩니다. 개인화
              카드 생성 시에는 원화와 글에서 추출한 장면 묘사를 전송합니다.
              입력과 출력은 OpenAI의 모델 개선에 사용될 수 있습니다. 개인 정보나
              기밀 원고는 입력하지 마세요.
            </p>
          </>
        ) : (
          <>
            <Art e={Math.floor(selected / 5)} id={selected + 1} />
            <Profile e={Math.floor(selected / 5)} g={selected % 5} />
          </>
        )}
      </dialog>
    </>
  );
}
