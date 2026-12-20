"use client";
import { useEffect, useState } from "react";
import { maxManuscript } from "../../lib/critique";
import { BookOpen, Copy, Feather, Check, Trash2 } from "lucide-react";
import { names, motifs, strengths } from "../../lib/types";
import { useCheckout } from "../checkout";
import Joint, { type SharedResult } from "./joint";
import "./duet.css";
type Entry = {
  done: boolean;
  type: number;
  text: string;
  version: number;
  time: number | null;
};
type Room = {
  revision: number;
  canAnalyze: boolean;
  joint?: SharedResult;
  seat: number;
  invite?: string;
  shareOrigin?: string;
  entries: Entry[];
};
const prompts = [
  "창문 · 첫눈 · 발자국",
  "편지 · 파도 · 약속",
  "열쇠 · 달빛 · 정원",
  "여름 · 정류장 · 소나기",
  "새벽 · 기차 · 기억",
];
const title = (n: number) =>
  motifs[Math.floor((n - 1) / 5)] +
  "의 " +
  names[Math.floor((n - 1) / 5)][(n - 1) % 5];
class RoomError extends Error {
  status: number;
  constructor(msg: string, status: number) {
    super(msg);
    this.status = status;
  }
}
async function request(
  id: string,
  key: string,
  action: string,
  extra: object = {},
) {
  const res = await fetch("/api/duet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, key, action, ...extra }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json();
  if (!res.ok) throw new RoomError(data.error, res.status);
  return data as Room;
}
function LinkCopy({ href, label }: { href: string; label: string }) {
  const [copied, set] = useState(false),
    [manual, show] = useState(false);
  return (
    <div className="copy">
      <button
        className="outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(href);
            set(true);
            setTimeout(() => set(false), 2500);
          } catch {
            show(true);
          }
        }}
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
        {copied ? "복사했어요" : label}
      </button>
      {manual && (
        <input
          readOnly
          aria-label={label}
          onFocus={(e) => e.target.select()}
          value={href}
        />
      )}
    </div>
  );
}
function Desk({ fragment }: { fragment: string }) {
  const [id, key] = fragment.split(".");
  const checkout = useCheckout();
  const [room, setRoom] = useState<Room>(),
    [draft, edit] = useState<{ text: string; version: number }>(),
    [failure, fail] = useState(""),
    [offline, disconnect] = useState(""),
    [gone, close] = useState(""),
    [busy, wait] = useState(false),
    [confirm, ask] = useState(false);
  function accept(next: Room) {
    setRoom((prev) => (prev && prev.revision > next.revision ? prev : next));
    disconnect("");
  }
  useEffect(() => {
    if (gone) return;
    let active = true,
      timer: ReturnType<typeof setTimeout>;
    async function sync() {
      if (document.hidden) {
        timer = setTimeout(sync, 3000);
        return;
      }
      try {
        const next = await request(id, key, "read");
        if (active) accept(next);
      } catch (e) {
        if (active) {
          if (e instanceof RoomError && e.status === 404) close(e.message);
          else disconnect("연결이 끊겨 다시 확인 중이에요.");
        }
      } finally {
        if (active) timer = setTimeout(sync, 3000);
      }
    }
    sync();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, key, gone]);
  useEffect(() => {
    if (!draft) return;
    function guard(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [draft]);
  if (gone)
    return (
      <div className="box">
        <p>{gone}</p>
        <a href="/">처음으로 돌아가기</a>
      </div>
    );
  if (!room)
    return <p role="status">{offline || "두 사람의 글을 불러오고 있어요…"}</p>;
  const mine = room.entries[room.seat],
    other = room.entries[1 - room.seat];
  const changed = draft && draft.version !== mine.version;
  const value = draft?.text ?? mine.text;
  const url = room.shareOrigin + "/duet#" + id + "." + room.invite;
  function unlock(saved: Room, retry = false) {
    checkout.begin(
      retry && saved.joint?.report ? "retry" : "duet",
      async () => {
        wait(true);
        fail("");
        try {
          accept(
            await request(id, key, retry ? "retry" : "start", {
              revision: saved.revision,
              run: saved.joint?.run,
            }),
          );
        } catch (e) {
          fail(
            e instanceof RoomError && e.status === 409
              ? "방의 상태가 바뀌었어요. 최신 결과를 확인해 주세요."
              : e instanceof RoomError
                ? e.message
                : "연결을 확인하고 다시 시도해 주세요.",
          );
        } finally {
          wait(false);
        }
      },
    );
  }
  async function submit(remove = false, done = false) {
    wait(true);
    fail("");
    try {
      const next = await request(id, key, remove ? "delete" : "save", {
        done,

        text: remove ? undefined : value,
        version: draft?.version ?? mine.version,
      });
      if (remove) {
        edit(undefined);
        close("글쓰기 방과 두 사람의 글을 삭제했어요.");
        return;
      }
      accept(next);
      edit(undefined);
      if (done && next.entries.every((e) => e.done) && !next.joint)
        unlock(next);
    } catch (e) {
      fail(
        e instanceof RoomError
          ? e.message
          : "요청을 마치지 못했어요. 다시 시도해 주세요.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section className="duet-intro">
        <div className="kicker">A SHARED PAGE</div>
        <h1>한 장면, 두 사람의 글</h1>
        <p>같은 단어에서 출발한 두 이야기는 어디에서 만날까요?</p>
        <div className="seed">
          {prompts[parseInt(id.slice(0, 4), 16) % prompts.length]}
        </div>
      </section>
      <div className="sharing">
        <div>
          {room.invite ? (
            <>
              <b>상대에게 초대 링크를 보내세요.</b>
              <small>
                주소창은 내 편집 링크예요. 상대에게는 초대 링크만 공유하세요.
              </small>
            </>
          ) : (
            <>
              <b>글쓰기 방에 초대받았어요.</b>
              <small>이 링크를 보관하면 나중에 다시 수정할 수 있어요.</small>
            </>
          )}
        </div>
        {room.invite && <LinkCopy label="초대 링크 복사" href={url} />}
      </div>
      {room.invite && /^http:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(url) && (
        <p className="local-note">
          현재 이 PC에서만 열립니다. 다른 브라우저나 시크릿 창에 초대 링크를
          붙여 넣어 보세요.
        </p>
      )}
      {room.canAnalyze && (
        <p className="duet-info">
          두 사람이 <b>글 완성하기</b>를 누르면 한 사람의 추천코드로 창작 궁합과
          공동 카드를 만들 수 있어요. 글만 저장하면 상대에게만 공유됩니다. 완성
          후 원고를 다시 저장하면 기존 결과가 지워지니 먼저 카드를 내려받으세요.
        </p>
      )}
      <div className="duet-grid">
        {[mine, other].map((entry, i) => (
          <section key={i} className="panel sheet">
            <div className="sheet-heading">
              <img src={"/types/" + entry.type + ".png"} alt="" />
              <div>
                <small>
                  작가 {room.seat === i ? "A" : "B"} ·{" "}
                  {i ? "상대의 글" : "나의 글"}
                </small>
                <h2>{title(entry.type)}</h2>
                <small>{strengths[(entry.type - 1) % 5]}</small>
              </div>
            </div>
            {i ? (
              <div className="their-text" aria-live="polite">
                {entry.text || (
                  <div className="waiting-text">
                    <Feather />
                    상대가 글을 저장하면 여기에 보여요.
                  </div>
                )}
              </div>
            ) : (
              <>
                <textarea
                  aria-label="나의 글"
                  rows={10}
                  aria-invalid={value.length > maxManuscript}
                  placeholder="세 단어가 떠올리게 하는 장면을 자유롭게 써 보세요."
                  disabled={busy}
                  value={value}
                  onChange={(e) => {
                    const text = e.target.value;
                    edit(
                      text === mine.text
                        ? undefined
                        : { text, version: draft?.version ?? mine.version },
                    );
                    fail("");
                  }}
                />
                <div className="row">
                  <small>
                    {draft
                      ? "아직 공유하지 않은 수정 사항"
                      : mine.version
                        ? mine.done
                          ? "완성한 글"
                          : "저장 완료"
                        : "저장하면 상대에게 보여요."}
                  </small>
                  <small>{value.length} / 12,000자</small>
                </div>
                {value.length > maxManuscript && (
                  <p role="alert">공유할 글을 12,000자 이내로 줄여 주세요.</p>
                )}
                {changed && (
                  <div className="conflict">
                    <p>
                      다른 창에서 저장한 새 글이 있어요. 내 초안을 복사한 뒤
                      최신 글을 불러오세요.
                    </p>
                    <button
                      className="outline"
                      onClick={() => {
                        edit(undefined);
                        fail("");
                      }}
                    >
                      초안 버리고 최신 글 보기
                    </button>
                  </div>
                )}
                {room.canAnalyze && (
                  <>
                    <small className="ai-note" id="joint-note">
                      분석을 시작하면 원고와 유형, 일간·오행·십신 집계, 원화와
                      장면 묘사를 OpenAI에 보냅니다. 모델 개선에 쓰일 수 있으니
                      개인 정보와 비공개 원고는 제외하세요.
                    </small>
                    <button
                      className="primary"
                      aria-describedby="joint-note"
                      disabled={
                        busy ||
                        changed ||
                        value.length > maxManuscript ||
                        !value.trim() ||
                        (mine.done && value.trim() === mine.text)
                      }
                      onClick={() => submit(false, true)}
                    >
                      <Feather size={17} />
                      {busy
                        ? "처리 중…"
                        : mine.done && !draft
                          ? "내 글 완성됨"
                          : mine.done
                            ? "수정한 글로 다시 완성하기"
                            : "글 완성하기"}
                    </button>
                  </>
                )}
                <button
                  className={room.canAnalyze ? "save-only" : "primary"}
                  disabled={
                    busy ||
                    changed ||
                    value.length > maxManuscript ||
                    (!draft && !mine.done) ||
                    (!mine.done && value.trim() === mine.text)
                  }
                  onClick={() => submit()}
                >
                  <Feather size={17} />
                  {busy
                    ? "처리 중…"
                    : !value.trim() && mine.text
                      ? "저장한 내 글 지우기"
                      : room.canAnalyze && mine.done && !draft
                        ? "완성 취소하고 글만 남기기"
                        : "저장하고 공유하기"}
                </button>
              </>
            )}
            {entry.time && (
              <small className="timestamp">
                {new Date(entry.time).toLocaleString("ko-KR")} 저장
              </small>
            )}
          </section>
        ))}
      </div>
      {failure && <p role="alert">{failure}</p>}
      {checkout.popup}
      <Joint
        id={id}
        access={key}
        entries={room.entries}
        enabled={room.canAnalyze}
        seat={room.seat}
        joint={room.joint}
        onRetry={() => unlock(room, true)}
        onStart={() => unlock(room)}
        busy={busy || checkout.busy || !!draft}
      />
      <div className="duet-bottom">
        <span role="status">
          {offline || "3초마다 상대의 글을 확인합니다."}
        </span>
        <LinkCopy href={location.href} label="내 편집 링크 복사" />
      </div>
      <p className="note">
        링크가 있는 사람은 두 글을 읽고 해당 작성자의 글을 수정할 수 있어요.
        저장한 글과 생성 결과는 방을 삭제할 때까지 서버에 남아요.
      </p>
      {room.invite && (
        <div className="remove">
          {confirm ? (
            <>
              <p>두 사람의 글과 링크가 모두 삭제됩니다. 되돌릴 수 없어요.</p>
              <button disabled={busy} onClick={() => ask(false)}>
                취소
              </button>
              <button disabled={busy} onClick={() => submit(true)}>
                방과 글 삭제
              </button>
            </>
          ) : (
            <button onClick={() => ask(true)}>
              <Trash2 size={14} />
              글쓰기 방 삭제
            </button>
          )}
        </div>
      )}
    </>
  );
}
export default function Page() {
  const [fragment, set] = useState<string>();
  useEffect(() => {
    const load = () => set(location.hash.slice(1));
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);
  return (
    <>
      <header>
        <nav>
          <a className="logo" href="/">
            <BookOpen />
            창작자 도감
          </a>
          <span>둘만의 글쓰기 방</span>
        </nav>
      </header>
      <main className="duet">
        {fragment !== undefined && <Desk key={fragment} fragment={fragment} />}
      </main>
    </>
  );
}
