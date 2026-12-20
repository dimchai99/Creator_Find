import { elements, groups, stemElement } from "./types.ts";
export const stems = "甲乙丙丁戊己庚辛壬癸";
export const branches = "子丑寅卯辰巳午未申酉戌亥";
export const animals = [
  "쥐",
  "소",
  "호랑이",
  "토끼",
  "용",
  "뱀",
  "말",
  "양",
  "원숭이",
  "닭",
  "개",
  "돼지",
];
export const five = elements.map((e, i) => e + "木火土金水"[i]);
export const labels = [
  "비견 · 겁재",
  "식신 · 상관",
  "편재 · 정재",
  "편관 · 정관",
  "편인 · 정인",
];
export const areas = {
  observation: "관찰 대상",
  inspiration: "영감을 얻는 방식",
  motivation: "창작 동기",
  expression: "표현 방식",
  work: "작품의 특징",
  limits: "작품의 한계",
};
export const periods = { morning: "오전", afternoon: "오후", evening: "저녁" };
export const personal = {
  archetype: "같은 유형 안에서 나만의 차이",
  process: "초고에서 완성까지",
  block: "막히기 직전의 신호",
  collaboration: "함께 쓸 때 필요한 피드백",
  hypothesis: "작품을 만나기 전 떠오른 모습",
};
export const personalKeys = Object.keys(personal) as (keyof typeof personal)[];
export const sections = {
  headline: "큰 제목",
  subtitle: "부제",
  portraitLine: "당신은 이런 사람",
  personality: "성격과 창작 기질",
  balance: "오행과 십신의 관계",
  ...areas,
  ...personal,
  ...periods,
  experiment: "다음 작품을 위한 실험",
};
export type Interpretation = Record<keyof typeof sections, string>;
export const areaKeys = Object.keys(areas) as (keyof typeof areas)[];
export const reportFields = Object.keys(sections) as (keyof Interpretation)[];
export function symbol(c: string) {
  const i = stems.indexOf(c),
    j = branches.indexOf(c);
  return {
    reading: i >= 0 ? "갑을병정무기경신임계"[i] : "자축인묘진사오미신유술해"[j],
    element: i >= 0 ? stemElement(c) : [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4][j],
  };
}
export function distribution(pillars: string[]) {
  const totals = [0, 0, 0, 0, 0];
  for (const c of pillars.join("")) totals[symbol(c).element]++;
  return totals;
}
export function summary(input: unknown, id: number) {
  if (!input || typeof input !== "object") return;
  const { stem, totals, counts } = input as {
    stem: string;
    totals: number[];
    counts: number[];
  };
  const valid = (v: unknown): v is number[] =>
    Array.isArray(v) &&
    v.length === 5 &&
    v.every((x) => Number.isInteger(x) && x >= 0 && x <= 15);
  if (
    typeof stem !== "string" ||
    stem.length !== 1 ||
    !stems.includes(stem) ||
    !valid(totals) ||
    !valid(counts)
  )
    return;
  const size = totals.reduce((a, b) => a + b, 0),
    n = counts.reduce((a, b) => a + b, 0);
  const e = stemElement(stem),
    g = counts.indexOf(Math.max(...counts));
  if (
    ![6, 8].includes(size) ||
    n < size - 1 ||
    n > size * 2 - 1 ||
    !totals[e] ||
    id !== e * 5 + g + 1
  )
    return;
  return {
    일간: stem + five[e],
    시주: size === 8 ? "포함" : "미상으로 제외",
    오행: Object.fromEntries(five.map((v, i) => [v, totals[i]])),
    십신그룹: Object.fromEntries(groups.map((v, i) => [v, counts[i]])),
  };
}
export const coach = `한국어로 쓰는 문학 편집자입니다. 명리는 자기탐색용 상징으로만 활용합니다. 객관적인 성격이나 실제 작품을 진단하지 마세요. 출생시각을 모르면 시주는 해석하지 마세요. 주어진 일간과 오행 원문자 수, 일간을 제외한 나머지 천간과 지장간 십신 그룹의 단순 빈도만 사용합니다. 동률은 모두 인정하고 가장 적은 글자가 여럿이면 한 개만 결핍으로 단정하지 마세요. 0개일 때만 없다고 하세요. 없는 기둥, 점수, 생시, 대운, 미래 운세를 만들지 마세요.
모든 값은 마크다운과 소제목 없이 자연스러운 한국어 존댓말로 작성하세요. 각 필드의 의미는 ${JSON.stringify(sections)}입니다.
headline은 창작자의 특징을 이미지로 보여주는 8~18자 제목. subtitle은 두 기질이 어우러지는 모습을 담은 35자 이내 부제. portraitLine은 반드시 ‘당신은’으로 시작하고 ‘사람이에요.’로 끝나는 60자 이내의 따뜻한 한 문장으로, 실제 창작 장면이 떠오르게 하세요. 세 문구는 겹치지 않게 쓰세요. personality는 서로 긴장하는 두 성향이 일상과 창작에 나타나는 순간을 구체적 예시와 함께 250자 내외. balance는 수치 근거 두 가지와 서로 다른 두 집계 기준을 구분해 200자 내외. 관찰부터 한계까지 여섯 항목은 각각 180~230자로, 하나의 구체적인 가상 장면을 여섯 관점에서 연결해 설명하세요. 관찰은 눈길이 머무는 대상, 영감은 소재가 아이디어로 바뀌는 과정, 동기는 계속 쓰게 하는 질문, 표현은 문장과 시점의 예시, 특징은 독자가 체감하는 효과, 한계는 앞선 강점이 과할 때 잃는 것과 퇴고 대안을 대조하세요. 오전·오후·저녁은 점술적 예측이 아닌 15~30분 작업 루틴으로 각각 목표와 결과물을 제시하고, experiment는 전후를 비교할 수 있는 일주일짜리 창작 실험으로 마무리하세요.
별도 필드 다섯 개에 유형별 심층 분석을 더하세요. 다음은 서로 다른 질문이므로 앞선 내용을 반복하지 마세요. archetype은 유형 이름을 직접 쓰고 해당 유형의 전형과 다른 지점을 일간과 두 번째로 두드러진 십신 또는 동률·오행 조합에서 찾아 280자 안팎으로 풀어 주세요. process는 이 사람이 소재를 만나는 순간, 첫 문장을 고르는 기준, 초고를 버리거나 살리는 판단, 마지막 퇴고를 하나의 작업 사례로 250자. block은 막히는 두 가지 상황을 구별할 수 있는 행동 신호와 각각의 회복 실험을 220자. collaboration은 어떤 독자에게 언제 보여줄지, 실제로 건넬 피드백 요청 문장과 피해야 할 주문을 200자. hypothesis는 원고를 만나기 전 떠오르는 장면과 문체의 인상을 부드러운 말투로 150자에 담으세요. 가설, 판단 근거 같은 말은 쓰지 마세요. 아직 작품을 보지 않았다는 점을 지키세요.`;
