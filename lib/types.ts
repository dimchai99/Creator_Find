export const elements = ["목", "화", "토", "금", "수"];
export const groups = ["비겁", "식상", "재성", "관성", "인성"];
export const names = [
  ["개척자", "정원사", "기획자", "건축가", "탐험가"],
  ["혁명가", "연출가", "흥행가", "지휘자", "몽상가"],
  ["수호자", "도예가", "제작자", "설계자", "기록자"],
  ["반항아", "조각가", "편집자", "장인", "비평가"],
  ["방랑자", "이야기꾼", "수집가", "전략가", "철학자"],
];
export const strengths = [
  "독자적인 관점과 주도성",
  "표현과 아이디어의 생산",
  "현실적인 실행과 전달",
  "구조화와 일관성",
  "탐구와 해석",
];
export const risks = [
  "협업에서 관점이 굳어질 수 있음",
  "아이디어가 완성보다 앞설 수 있음",
  "외부 반응에 치우칠 수 있음",
  "완벽주의로 시작이 늦어질 수 있음",
  "탐구가 실행을 미룰 수 있음",
];
export const motifs = ["숲", "불꽃", "대지", "별빛", "심해"];
export const stemElement = (s: string) =>
  Math.floor("甲乙丙丁戊己庚辛壬癸".indexOf(s) / 2);
export function classify(day: string, others: string[]) {
  const e = stemElement(day);
  if (e < 0) throw Error("일간 오류");
  const counts = [0, 0, 0, 0, 0];
  for (const s of others) {
    const x = stemElement(s);
    if (x < 0) throw Error("천간 오류");
    counts[(x - e + 5) % 5]++;
  }
  const g = counts.indexOf(Math.max(...counts));
  return {
    e,
    g,
    counts,
    id: e * 5 + g + 1,
    title: motifs[e] + "의 " + names[e][g],
  };
}
