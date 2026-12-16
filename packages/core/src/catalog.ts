import type { BuiltinCategory as Category, StorageType } from './types';

export interface CatalogEntry {
  /** 레시피에서 쓰는 대표 이름 */
  key: string;
  category: Category;
  /** 보통 보관하는 곳 (입력 기본값) */
  storage: StorageType;
  /** 같은 재료로 인정하는 이름 */
  aliases?: string[];
}

const e = (
  key: string,
  category: Category,
  aliases: string[] = [],
  storage: StorageType = 'fridge',
): CatalogEntry => ({ key, category, storage, aliases });

/** 재료 사전: 자동 분류·자동완성·레시피 매칭에 사용 */
export const CATALOG: CatalogEntry[] = [
  // 채소
  e('양파', '채소', ['적양파'], 'room'),
  e('대파', '채소', ['파', '쪽파', '실파']),
  e('감자', '채소', [], 'room'),
  e('고구마', '채소', [], 'room'),
  e('당근', '채소'),
  e('무', '채소', ['무우', '알타리무', '총각무']),
  e('배추', '채소', ['알배추', '봄동', '얼갈이']),
  e('양배추', '채소'),
  e('애호박', '채소', ['호박', '쥬키니']),
  e('단호박', '채소', [], 'room'),
  e('오이', '채소'),
  e('가지', '채소'),
  e('시금치', '채소'),
  e('콩나물', '채소'),
  e('숙주', '채소', ['숙주나물']),
  e('부추', '채소'),
  e('깻잎', '채소'),
  e('상추', '채소', ['양상추', '샐러드채소']),
  e('브로콜리', '채소'),
  e('파프리카', '채소', ['피망']),
  e('청양고추', '채소', ['고추', '풋고추']),
  e('버섯', '채소', ['표고버섯', '느타리버섯', '팽이버섯', '새송이버섯', '양송이버섯', '표고', '느타리', '팽이', '새송이']),
  e('냉이', '채소'),
  e('달래', '채소'),
  e('시래기', '채소', ['우거지']),
  e('연근', '채소'),
  e('우엉', '채소'),
  e('토란', '채소'),
  e('열무', '채소'),
  e('토마토', '채소', ['방울토마토']),
  e('미나리', '채소'),
  e('청경채', '채소'),
  e('꽈리고추', '채소'),
  e('마늘종', '채소', ['마늘쫑']),
  e('옥수수', '채소', ['옥수수캔', '스위트콘', '콘옥수수'], 'room'),
  // 과일
  e('사과', '과일'),
  e('딸기', '과일'),
  e('바나나', '과일', [], 'room'),
  e('귤', '과일', ['감귤', '한라봉'], 'room'),
  e('레몬', '과일'),
  // 육류
  e('돼지고기', '육류', ['삼겹살', '목살', '앞다리살', '뒷다리살', '돼지목살', '돼지앞다리', '대패삼겹살', '돼지등심', '돈육']),
  e('소고기', '육류', ['쇠고기', '불고기감', '국거리', '양지', '차돌박이', '우둔', '소불고기', '한우']),
  e('다짐육', '육류', ['다진고기', '간고기', '다진돼지고기', '다진소고기']),
  e('닭고기', '육류', ['닭', '생닭', '닭다리', '닭날개', '닭볶음탕용', '닭정육', '영계']),
  e('닭가슴살', '육류'),
  e('베이컨', '육류'),
  // 해산물
  e('고등어', '해산물', [], 'freezer'),
  e('갈치', '해산물', [], 'freezer'),
  e('삼치', '해산물', [], 'freezer'),
  e('동태', '해산물', ['명태', '생태', '코다리'], 'freezer'),
  e('대구', '해산물', ['대구살'], 'freezer'),
  e('오징어', '해산물', [], 'freezer'),
  e('쭈꾸미', '해산물', ['주꾸미'], 'freezer'),
  e('새우', '해산물', ['칵테일새우', '대하', '흰다리새우'], 'freezer'),
  e('바지락', '해산물', ['조개', '모시조개']),
  e('굴', '해산물', ['생굴']),
  e('꼬막', '해산물', ['새꼬막']),
  e('꽃게', '해산물', ['게'], 'freezer'),
  e('미역', '해산물', ['건미역', '자른미역']),
  e('매생이', '해산물', [], 'freezer'),
  e('멸치', '해산물', ['잔멸치', '국물멸치']),
  e('연어', '해산물', ['생연어', '연어필렛']),
  e('북어', '해산물', ['황태', '북어채', '북엇채', '황태채'], 'room'),
  e('참치캔', '가공식품', ['참치', '통조림참치'], 'room'),
  // 달걀·유제품
  e('달걀', '달걀·유제품', ['계란']),
  e('메추리알', '달걀·유제품', ['깐메추리알']),
  e('우유', '달걀·유제품'),
  e('치즈', '달걀·유제품', ['슬라이스치즈', '모짜렐라', '모짜렐라치즈']),
  e('버터', '달걀·유제품'),
  // 두부·콩
  e('두부', '두부·콩', ['부침두부', '찌개두부']),
  e('순두부', '두부·콩'),
  e('콩물', '두부·콩', ['콩국', '두유']),
  e('팥', '두부·콩', ['붉은팥', '통팥']),
  e('검은콩', '두부·콩', ['서리태', '검정콩', '흑태'], 'room'),
  // 김치·반찬
  e('김치', '김치·반찬', ['배추김치', '묵은지', '신김치', '포기김치']),
  // 가공식품
  e('어묵', '가공식품', ['오뎅', '사각어묵']),
  e('진미채', '가공식품', ['오징어채', '진미오징어']),
  e('유부', '가공식품', ['조미유부', '유부초밥용']),
  e('김', '가공식품', ['김가루', '조미김', '김밥김', '구운김'], 'room'),
  e('햄', '가공식품', ['스팸', '소시지', '비엔나']),
  e('떡', '가공식품', ['떡볶이떡', '떡국떡', '가래떡']),
  e('만두', '가공식품', ['냉동만두'], 'freezer'),
  e('식빵', '가공식품', ['빵'], 'freezer'),
  e('카레가루', '가공식품', ['카레'], 'room'),
  // 곡류·면
  e('소면', '곡류·면', ['국수', '중면'], 'room'),
  e('칼국수면', '곡류·면', ['칼국수']),
  e('당면', '곡류·면', [], 'room'),
  e('라면', '곡류·면', [], 'room'),
  e('스파게티면', '곡류·면', ['파스타', '스파게티'], 'room'),
  e('우동면', '곡류·면', ['우동사리', '우동']),
];

export function normalizeName(name: string): string {
  return name.replace(/\s+/g, '').toLowerCase();
}

function namesOf(entry: CatalogEntry): string[] {
  return [entry.key, ...(entry.aliases ?? [])].map(normalizeName);
}

/**
 * 입력한 재료 이름이 카탈로그 키에 해당하는지.
 * 완전히 같거나, 두 글자 이상 이름이 앞/뒤에 붙어 있으면 같은 재료로 본다.
 * (예: "돼지고기 목살" → 돼지고기, "국산 콩나물" → 콩나물. "양파"는 "파"로 보지 않음)
 */
export function matchesKey(inputName: string, entry: CatalogEntry): boolean {
  const n = normalizeName(inputName);
  return namesOf(entry).some(
    (alias) => n === alias || (alias.length >= 2 && (n.startsWith(alias) || n.endsWith(alias))),
  );
}

/** 입력 이름에 해당하는 카탈로그 항목 (가장 긴 이름이 맞는 항목 우선) */
export function findCatalogEntry(inputName: string): CatalogEntry | undefined {
  const n = normalizeName(inputName);
  if (!n) return undefined;
  let best: CatalogEntry | undefined;
  let bestLen = 0;
  for (const entry of CATALOG) {
    for (const alias of namesOf(entry)) {
      const hit = n === alias || (alias.length >= 2 && (n.startsWith(alias) || n.endsWith(alias)));
      const score = n === alias ? 1000 : alias.length;
      if (hit && score > bestLen) {
        best = entry;
        bestLen = score;
      }
    }
  }
  return best;
}

/** 자동완성용 이름 목록 */
export function suggestNames(prefix: string, limit = 8): CatalogEntry[] {
  const p = normalizeName(prefix);
  if (!p) return [];
  return CATALOG.filter((c) => namesOf(c).some((a) => a.includes(p))).slice(0, limit);
}
