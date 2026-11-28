import type { Point } from "./search";

export type SearchPlace = {
  id: string;
  label: string;
  aliases?: string[];
  point: Point;
  cityId?: string;
  distanceKm?: number;
};

export function normalizePlaceName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function placeSearchWords(query: string) {
  return normalizePlaceName(query).split(/\s+/).filter(Boolean);
}

export function validSearchText(query: string) {
  return query.length <= 100 && !/[\x00-\x1f\x7f]/.test(query) && placeSearchWords(query).length <= 8;
}

const PHRASE_SYNONYMS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["tp ho chi minh", ["ho chi minh", "hcm", "tphcm"]],
  ["tp hcm", ["ho chi minh", "hcm", "tphcm"]],
  ["sai gon", ["ho chi minh", "sai gon", "hcm"]],
  ["san van dong", ["san van dong", "svd"]],
  ["nha thi dau", ["nha thi dau", "ntd"]],
  ["be boi", ["be boi", "ho boi", "swimming"]],
  ["ho boi", ["ho boi", "be boi", "swimming"]],
  ["san banh", ["san banh", "san bong", "futsal"]],
  ["bi a", ["bida", "billiard", "bi a", "bi-a", "bi da"]],
  ["bi da", ["bida", "billiard", "bi a", "bi-a", "bi da"]],
  ["quan vot", ["quan vot", "tennis"]],
  ["cau long", ["cau long", "badminton"]],
  ["bong ro", ["bong ro", "basketball"]],
  ["the duc the thao", ["the duc the thao", "tdtt"]],
];

const TOKEN_SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  svd: ["svd", "san van dong"],
  ntd: ["ntd", "nha thi dau"],
  tdtt: ["tdtt", "the duc the thao"],
  clb: ["clb", "cau lac bo", "club"],
  tphcm: ["ho chi minh", "tphcm", "hcm"],
  hcm: ["ho chi minh", "hcm", "tphcm"],
  sg: ["ho chi minh", "sai gon"],
  saigon: ["ho chi minh", "sai gon"],
  hn: ["ha noi", "hn"],
  dn: ["da nang", "dn"],
  hp: ["hai phong", "hp"],
  ct: ["can tho"],
  vt: ["vung tau"],
  bd: ["binh duong", "bd"],
  pick: ["pickleball", "pick"],
  pickeball: ["pickleball", "pick"],
  picleball: ["pickleball", "pick"],
  pickelball: ["pickleball", "pick"],
  pickleball: ["pickleball", "pick"],
  bida: ["bida", "billiard", "bi a", "bi-a", "bi da"],
  "bi-a": ["bida", "billiard", "bi a", "bi-a", "bi da"],
  billiard: ["billiard", "bida", "bi a", "bi-a", "bi da"],
  billiards: ["billiard", "bida", "bi a", "bi-a", "bi da"],
  banh: ["banh", "bong"],
  tennis: ["tennis", "quan vot"],
  badminton: ["badminton", "cau long"],
  basketball: ["basketball", "bong ro"],
  swimming: ["swimming", "ho boi", "be boi"],
  football: ["football", "soccer", "futsal", "bong da", "san bong"],
  soccer: ["soccer", "football", "futsal", "bong da", "san bong"],
  futsal: ["futsal", "bong da", "san bong"],
  q1: ["q1", "quan 1"],
  q2: ["q2", "quan 2"],
  q3: ["q3", "quan 3"],
  q4: ["q4", "quan 4"],
  q5: ["q5", "quan 5"],
  q6: ["q6", "quan 6"],
  q7: ["q7", "quan 7"],
  q8: ["q8", "quan 8"],
  q9: ["q9", "quan 9"],
  q10: ["q10", "quan 10"],
  q11: ["q11", "quan 11"],
  q12: ["q12", "quan 12"],
};

/**
 * Expands a Vietnamese/English search query into AND-joined groups of OR-alternatives.
 * Preserves exact literal tokens (including punctuation like "%") while supporting
 * natural Google-Maps-style shorthand (svd, ntd, q1..q12, hcm, hn, bida/bi-a, be boi/ho boi, pick...).
 */
export function smartSearchGroups(queryOrWords: string | readonly string[]): string[][] {
  const words = typeof queryOrWords === "string"
    ? placeSearchWords(queryOrWords)
    : queryOrWords.map(normalizePlaceName).filter(Boolean);
  if (!words.length) return [];

  const groups: string[][] = [];
  let i = 0;
  while (i < words.length) {
    let matchedPhrase = false;
    for (const [phrase, alts] of PHRASE_SYNONYMS) {
      const parts = phrase.split(" ");
      if (i + parts.length <= words.length && parts.every((part, idx) => words[i + idx] === part)) {
        groups.push([...new Set(alts)]);
        i += parts.length;
        matchedPhrase = true;
        break;
      }
    }
    if (matchedPhrase) continue;

    const token = words[i];
    const alts = TOKEN_SYNONYMS[token];
    groups.push(alts ? [...new Set(alts)] : [token]);
    i += 1;
  }
  return groups;
}

export function smartQueryMatchesText(foldedText: string, groups: readonly (readonly string[])[]): boolean {
  return groups.every((group) => group.some((alt) => foldedText.includes(alt)));
}

export function filterPlaces(places: readonly SearchPlace[], query: string) {
  const groups = smartSearchGroups(query);
  if (!groups.length) return [];
  const normalized = normalizePlaceName(query);
  const scored = places
    .map((place) => {
      const primary = normalizePlaceName(place.label.split(" · ")[0] ?? place.label);
      const full = normalizePlaceName([place.label, ...(place.aliases ?? [])].join(" "));
      if (!smartQueryMatchesText(full, groups)) return null;
      const rank =
        primary === normalized ? 0
        : primary.startsWith(normalized) ? 1
        : primary.includes(normalized) ? 2
        : smartQueryMatchesText(primary, groups) ? 3
        : 4;
      return { place, rank };
    })
    .filter((entry): entry is { place: SearchPlace; rank: number } => entry !== null);

  scored.sort((a, b) => a.rank - b.rank || a.place.label.localeCompare(b.place.label, "vi"));
  return scored.slice(0, 8).map((entry) => entry.place);
}
