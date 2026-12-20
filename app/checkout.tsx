"use client";
import { useEffect, useRef, useState, useId, type FormEvent } from "react";
import { X, Ticket, LockKeyhole, ArrowRight } from "lucide-react";

const products = {
  report: "개인 창작 기질 심층 분석",
  writing: "글 심층 분석과 개인화 카드",
  paint: "개인화 카드 다시 만들기",
  duet: "두 사람의 궁합 분석과 공동 카드",
  retry: "공동 카드 다시 만들기",
};
type Product = keyof typeof products;
type Order = { product: Product; run: () => void };

export function useCheckout() {
  const inputId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const order = useRef<Order | null>(null);
  const [product, select] = useState<Product>("report"),
    [code, enter] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  function cancel() {
    order.current = null;
    dialog.current?.close();
    enter("");
    fail("");
    wait(false);
  }
  useEffect(
    () => () => {
      order.current = null;
    },
    [],
  );
  async function verify(value: Order, redeem = false) {
    wait(true);
    fail("");
    try {
      const res = await fetch(
        "/api/access",
        redeem
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: code.trim() }),
              cache: "no-store",
            }
          : { cache: "no-store" },
      );
      const data = await res.json();
      if (order.current !== value) return;
      if (!res.ok) throw Error(data.error || "다시 시도해 주세요.");
      if (data.active === true) {
        cancel();
        value.run();
        return;
      }
    } catch (e) {
      if (order.current !== value) return;
      fail(
        e instanceof Error && !(e instanceof TypeError)
          ? e.message
          : "연결을 확인하고 다시 시도해 주세요.",
      );
    }
    if (order.current === value) {
      wait(false);
      if (!dialog.current?.open) dialog.current?.showModal();
    }
  }
  function begin(product: Product, run: () => void) {
    if (order.current) return;
    select(product);
    const next = { product, run };
    order.current = next;
    void verify(next);
  }
  function apply(e: FormEvent) {
    e.preventDefault();
    if (!busy && code.trim() && order.current) void verify(order.current, true);
  }
  const popup = (
    <dialog
      ref={dialog}
      className="checkout"
      aria-label="결제 안내"
      onCancel={cancel}
      onClick={(e) => {
        if (e.target === e.currentTarget) cancel();
      }}
    >
      <div className="checkout-content">
        <button
          type="button"
          className="dismiss"
          aria-label="결제창 닫기"
          onClick={cancel}
        >
          <X size={20} />
        </button>
        <div className="kicker">CREATOR’S ARCHIVE</div>
        <h2>결제 안내</h2>
        <div className="price">
          <span>{products[product]}</span>
          <strong>500원</strong>
        </div>
        <button type="button" className="primary" disabled>
          <LockKeyhole size={16} />
          500원 결제하기 · 준비 중
        </button>
        <p>현재는 추천코드로만 무료 이용할 수 있어요.</p>
        <form onSubmit={apply}>
          <label htmlFor={inputId}>
            <Ticket size={17} />
            추천코드
          </label>
          <input
            id={inputId}
            autoFocus
            aria-label="추천코드"
            placeholder="추천코드를 입력해 주세요"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={64}
            readOnly={busy}
            value={code}
            onChange={(e) => {
              enter(e.target.value);
              fail("");
            }}
          />
          {error && <p role="alert">{error}</p>}
          <button
            type="submit"
            className="primary"
            disabled={!code.trim() || busy}
          >
            {busy ? "확인 중…" : "무료로 진행하기"}
            <ArrowRight size={18} />
          </button>
        </form>
        <small>인증 후 이 브라우저에서 24시간 동안 적용됩니다.</small>
      </div>
    </dialog>
  );
  return { begin, popup, busy };
}
