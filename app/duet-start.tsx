"use client";
import { useState } from "react";
import { Feather, ArrowRight } from "lucide-react";
export default function DuetStart({
  charts,
  ids,
  titles,
}: {
  charts: { stem: string; totals: number[]; counts: number[] }[];
  ids: number[];
  titles: string[];
}) {
  const [slot, setSlot] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function start() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/duet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          charts: slot ? [charts[1], charts[0]] : charts,
          types: slot ? [ids[1], ids[0]] : ids,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      location.assign("/duet#" + data.id + "." + data.key);
    } catch {
      setBusy(false);
      setError("글쓰기 방을 만들지 못했어요. 다시 시도해 주세요.");
    }
  }
  return (
    <div className="box writing duet-start">
      <div className="kicker">A SHARED PAGE</div>
      <h2>한 장면, 두 사람의 글</h2>
      <p>
        같은 세 단어로 각자의 이야기를 써 보세요. 방을 만든 뒤 초대 링크를
        보내면 두 글을 나란히 읽을 수 있어요. 두 글이 완성되면 한 사람의
        추천코드로 창작 궁합과 공동 카드를 만들 수 있어요.
      </p>
      <label>
        내 창작 유형
        <select
          disabled={busy}
          value={slot}
          onChange={(e) => setSlot(Number(e.target.value))}
        >
          {titles.map((title, i) => (
            <option key={i} value={i}>
              {i ? "두 번째" : "첫 번째"} 창작자 · {title}
            </option>
          ))}
        </select>
      </label>
      <button className="primary" disabled={busy} onClick={start}>
        <Feather size={18} />
        {busy ? "방을 만드는 중…" : "둘만의 글쓰기 방 만들기"}
        <ArrowRight />
      </button>
      <small>
        이름과 출생 일시를 제외한 두 사람의 유형·일간·오행·십신 집계, 저장한
        글과 결과가 서버에 남아요. 초대 링크를 가진 사람은 두 글을 읽고 초대받은
        쪽의 글을 수정할 수 있어요.
      </small>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
