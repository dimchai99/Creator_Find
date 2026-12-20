export const maxManuscript = 12000;
export const shelf = {
  ted: "테드 창 〈지옥은 신의 부재〉",
  eco: "움베르토 에코 『장미의 이름』",
  endo: "엔도 슈사쿠 『침묵』",
  kim: "김초엽 〈순례자들은 왜 돌아오지 않는가〉",
  leguin: "어슐러 K. 르 귄 『빼앗긴 자들』",
  brothers: "표도르 도스토옙스키 『카라마조프가의 형제들』",
  miller: "월터 M. 밀러 주니어 『A Canticle for Leibowitz』",
  wings: "이상 〈날개〉",
  camellia: "김유정 〈동백꽃〉",
  rain: "황순원 〈소나기〉",
  buckwheat: "이효석 〈메밀꽃 필 무렵〉",
  night: "윤동주 〈별 헤는 밤〉",
  poem: "김소월 〈진달래꽃〉",
  mirror: "이상 〈거울〉",
  kafka: "프란츠 카프카 『변신』",
  woolf: "버지니아 울프 『등대로』",
  carver: "레이먼드 카버 〈대성당〉",
  city: "이탈로 칼비노 『보이지 않는 도시들』",
  memory: "가즈오 이시구로 『남아 있는 나날』",
  winter: "한강 『흰』",
  sea: "어니스트 헤밍웨이 『노인과 바다』",
  garden: "프랜시스 호지슨 버넷 『비밀의 화원』",
  alice: "루이스 캐럴 『이상한 나라의 앨리스』",
  borges:
    "호르헤 루이스 보르헤스 〈끝없이 두 갈래로 갈라지는 길들이 있는 정원〉",
  essay: "피천득 〈인연〉",
};
export const facets = {
  idea: "사상과 관념",
  world: "세계와 제도",
  inner: "인물의 내면",
  ethics: "윤리적 질문",
  symbol: "상징과 복선",
  action: "사건과 행동",
  relations: "관계와 감정",
  senses: "감각과 풍경",
};
export const emphasis = [
  "중심에 있어요",
  "또렷해요",
  "은은해요",
  "거의 보이지 않아요",
];
export const facetKeys = Object.keys(facets) as (keyof typeof facets)[];
export type Point = { title: string; quote: string; body: string };
export type Critique = {
  themes: Point[];
  voices: Point[];
  style: Point[];
  edits: Point[];
  arc: { title: string; body: string }[];
  books: { id: keyof typeof shelf; similarity: string; contrast: string }[];
  profile: Record<keyof typeof facets, number>;
};
const str = { type: "string" };
const object = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const list = (
  properties: Record<string, unknown>,
  minItems: number,
  maxItems: number,
) => ({ type: "array", items: object(properties), minItems, maxItems });
const point = { title: str, quote: str, body: str };
export const critiqueSchema = {
  themes: list(point, 1, 4),
  arc: list({ title: str, body: str }, 2, 6),
  voices: list(point, 1, 4),
  style: list(point, 1, 4),
  profile: object(
    Object.fromEntries(
      facetKeys.map((k) => [k, { type: "integer", enum: [0, 1, 2, 3] }]),
    ),
  ),
  edits: list(point, 1, 4),
  books: list(
    {
      id: { type: "string", enum: Object.keys(shelf) },
      similarity: str,
      contrast: str,
    },
    2,
    5,
  ),
};
export const chapters = [
  "작품 총평",
  "작품이 던지는 질문",
  "이야기가 움직이는 방식",
  "인물과 화자의 마음",
  "문체와 표현",
  "이 작품에서 드러난 창작 성향",
  "더 깊어질 수 있는 부분",
  "함께 읽으면 좋은 작품",
  "마지막까지 남는 인상",
];
