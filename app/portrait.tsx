import type { ReactNode } from "react";
import { groups } from "../lib/types";
import { facetKeys, facets, emphasis, type Critique } from "../lib/critique";

type Copy = { headline: string; subtitle: string; portraitLine: string };
type Props = { copy: Copy; title: string; image: string; caption: string } & (
  | { counts: number[]; profile?: never }
  | { profile: Critique["profile"]; counts?: never }
);
const traits = [
  "자기 주도",
  "표현과 발상",
  "실행과 전달",
  "구조와 질서",
  "탐구와 해석",
];
export function Portrait({
  copy,
  title,
  image,
  caption,
  counts,
  profile,
}: Props) {
  const total = counts?.reduce((x, y) => x + y, 0) ?? 0;
  const rows = counts
    ? counts.map((v, i) => ({
        name: traits[i],
        hint: groups[i],
        level: total ? v / total : 0,
        label: v + "개",
      }))
    : facetKeys.map((k) => ({
        name: facets[k],
        hint: "",
        level: (3 - profile[k]) / 3,
        label: emphasis[profile[k]],
      }));
  return (
    <div className={"solo " + (counts ? "solar" : "ink")}>
      <div className="kicker">{caption}</div>
      <h2>{copy.headline}</h2>
      <p className="solo-sub">{copy.subtitle}</p>
      <div className="solo-person">
        <img src={image} alt={title} />
        <div>
          <small>{title}</small>
          <p>{copy.portraitLine}</p>
        </div>
      </div>
      <div className="solo-chart">
        <h3>
          {counts ? "사주로 보는 창작 성향" : "이 글에서 드러난 창작 성향"}
        </h3>
        <small>
          {counts
            ? "십신 " + total + "개 중 각 그룹이 차지하는 비중이에요."
            : "원고에서 각 요소가 얼마나 두드러지는지 AI가 네 단계로 읽었어요."}
        </small>
        <dl>
          {rows.map((row) => (
            <div key={row.name}>
              <dt>
                {row.name} {row.hint && <small>{row.hint}</small>}
              </dt>
              <dd>
                <span className="solo-bar" aria-hidden="true">
                  <i style={{ width: 100 * row.level + "%" }} />
                </span>
                {row.label}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
export function Fold({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="solo-fold">
      <summary>
        <span>{String(n).padStart(2, "0")}</span>
        {title}
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}
