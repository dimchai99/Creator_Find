import { Solar, Lunar } from "lunar-javascript";
import { classify } from "./types.ts";
import { animals, branches, distribution } from "./report.ts";
export type Birth = {
  name: string;
  date: string;
  time: string;
  calendar: string;
  gender: string;
  region: string;
};
const hidden: Record<string, string[]> = {
  子: ["癸"],
  丑: ["己", "癸", "辛"],
  寅: ["甲", "丙", "戊"],
  卯: ["乙"],
  辰: ["戊", "乙", "癸"],
  巳: ["丙", "戊", "庚"],
  午: ["丁", "己"],
  未: ["己", "丁", "乙"],
  申: ["庚", "壬", "戊"],
  酉: ["辛"],
  戌: ["戊", "辛", "丁"],
  亥: ["壬", "甲"],
};
export function calculate(b: Birth) {
  const [y, m, d] = b.date.split("-").map(Number);
  if (!y || y < 1900 || y > 2099 || !m || m > 12 || !d || d > 31)
    throw Error("1900~2099년의 유효한 날짜를 입력하세요.");
  if (b.region !== "대한민국") throw Error("현재 한국 출생만 지원합니다.");
  const known = !!b.time;
  const [h, min] = known ? b.time.split(":").map(Number) : [12, 0];
  if (
    !Number.isInteger(h) ||
    h < 0 ||
    h > 23 ||
    !Number.isInteger(min) ||
    min < 0 ||
    min > 59
  )
    throw Error("시간을 확인하세요.");
  if (
    b.calendar === "solar" &&
    new Date(Date.UTC(y, m - 1, d)).getUTCDate() !== d
  )
    throw Error("유효하지 않은 양력 날짜입니다.");
  const lunar =
    b.calendar === "solar"
      ? Solar.fromYmdHms(y, m, d, h, min, 0).getLunar()
      : Lunar.fromYmdHms(y, b.calendar === "leap" ? -m : m, d, h, min, 0);
  const eight = lunar.getEightChar();
  eight.setSect(2);
  const pillars: string[] = [
    eight.getYear(),
    eight.getMonth(),
    eight.getDay(),
    ...(known ? [eight.getTime()] : []),
  ];
  const others = pillars.flatMap((p: string, i: number) => [
    ...(i === 2 ? [] : [p[0]]),
    ...(hidden[p[1]] || []),
  ]);
  return {
    ...classify(pillars[2][0], others),
    pillars,
    known,
    totals: distribution(pillars),
    solar: lunar.getSolar().toYmd() as string,
    lunarDate:
      lunar.getYear() +
      "년 " +
      (lunar.getMonth() < 0 ? "윤" : "") +
      Math.abs(lunar.getMonth()) +
      "월 " +
      lunar.getDay() +
      "일",
    animal: animals[branches.indexOf(lunar.getYearZhi())],
  };
}
