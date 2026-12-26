import type { Locale } from "date-fns";
import { ar } from "date-fns/locale/ar";
import { enUS } from "date-fns/locale/en-US";
import { es } from "date-fns/locale/es";
import { fr } from "date-fns/locale/fr";
import { pt } from "date-fns/locale/pt";
import { ptBR } from "date-fns/locale/pt-BR";

/*
 * date-fns locales. The languages with a message catalog (src/i18n) are in
 * the bundle; every other one is a chunk of its own, loaded when a calendar
 * uses it, so nobody downloads seventy languages to read one.
 */

/**
 * European Portuguese weeks start on Monday, as they always did here.
 * date-fns 4.4 switched its `pt` locale to Sunday (CLDR); keep Monday so a
 * dependency update doesn't move every Portuguese calendar.
 */
const ptPT: Locale = { ...pt, options: { ...pt.options, weekStartsOn: 1 } };

/** Every key keeps the date-fns export name, plus base-language aliases. */
const bundled: Record<string, Locale> = {
  ar,
  en: enUS,
  enUS,
  es,
  fr,
  pt: ptPT,
  ptPT,
  ptBR,
};

/** [first day of the week, first week contains, loader]. */
type LazyLocale = [0 | 1 | 2 | 3 | 4 | 5 | 6, 1 | 4, () => Promise<Locale>];

/**
 * The week rules are here, and not in the chunk, so the visible range is
 * right from the first render and only the names change when they load.
 */
const lazy: Record<string, LazyLocale> = {
  af: [0, 1, () => import("date-fns/locale/af").then((m) => m.af)],
  arSA: [0, 1, () => import("date-fns/locale/ar-SA").then((m) => m.arSA)],
  arDZ: [0, 1, () => import("date-fns/locale/ar-DZ").then((m) => m.arDZ)],
  arEG: [0, 1, () => import("date-fns/locale/ar-EG").then((m) => m.arEG)],
  az: [1, 1, () => import("date-fns/locale/az").then((m) => m.az)],
  be: [1, 1, () => import("date-fns/locale/be").then((m) => m.be)],
  bg: [1, 1, () => import("date-fns/locale/bg").then((m) => m.bg)],
  bn: [0, 1, () => import("date-fns/locale/bn").then((m) => m.bn)],
  ca: [1, 4, () => import("date-fns/locale/ca").then((m) => m.ca)],
  cs: [1, 4, () => import("date-fns/locale/cs").then((m) => m.cs)],
  cy: [0, 1, () => import("date-fns/locale/cy").then((m) => m.cy)],
  da: [1, 4, () => import("date-fns/locale/da").then((m) => m.da)],
  de: [1, 4, () => import("date-fns/locale/de").then((m) => m.de)],
  el: [1, 4, () => import("date-fns/locale/el").then((m) => m.el)],
  enAU: [1, 4, () => import("date-fns/locale/en-AU").then((m) => m.enAU)],
  enCA: [0, 1, () => import("date-fns/locale/en-CA").then((m) => m.enCA)],
  enGB: [1, 4, () => import("date-fns/locale/en-GB").then((m) => m.enGB)],
  enIN: [1, 4, () => import("date-fns/locale/en-IN").then((m) => m.enIN)],
  enNZ: [1, 4, () => import("date-fns/locale/en-NZ").then((m) => m.enNZ)],
  enZA: [0, 1, () => import("date-fns/locale/en-ZA").then((m) => m.enZA)],
  eo: [1, 4, () => import("date-fns/locale/eo").then((m) => m.eo)],
  et: [1, 4, () => import("date-fns/locale/et").then((m) => m.et)],
  faIR: [6, 1, () => import("date-fns/locale/fa-IR").then((m) => m.faIR)],
  fi: [1, 4, () => import("date-fns/locale/fi").then((m) => m.fi)],
  frCA: [0, 1, () => import("date-fns/locale/fr-CA").then((m) => m.frCA)],
  frCH: [1, 4, () => import("date-fns/locale/fr-CH").then((m) => m.frCH)],
  fy: [1, 4, () => import("date-fns/locale/fy").then((m) => m.fy)],
  gd: [0, 1, () => import("date-fns/locale/gd").then((m) => m.gd)],
  gl: [1, 1, () => import("date-fns/locale/gl").then((m) => m.gl)],
  gu: [1, 4, () => import("date-fns/locale/gu").then((m) => m.gu)],
  he: [0, 1, () => import("date-fns/locale/he").then((m) => m.he)],
  hi: [0, 4, () => import("date-fns/locale/hi").then((m) => m.hi)],
  hr: [1, 1, () => import("date-fns/locale/hr").then((m) => m.hr)],
  hu: [1, 4, () => import("date-fns/locale/hu").then((m) => m.hu)],
  id: [1, 1, () => import("date-fns/locale/id").then((m) => m.id)],
  is: [1, 4, () => import("date-fns/locale/is").then((m) => m.is)],
  it: [1, 4, () => import("date-fns/locale/it").then((m) => m.it)],
  ja: [0, 1, () => import("date-fns/locale/ja").then((m) => m.ja)],
  ka: [1, 1, () => import("date-fns/locale/ka").then((m) => m.ka)],
  kk: [1, 1, () => import("date-fns/locale/kk").then((m) => m.kk)],
  km: [0, 1, () => import("date-fns/locale/km").then((m) => m.km)],
  kn: [1, 1, () => import("date-fns/locale/kn").then((m) => m.kn)],
  ko: [0, 1, () => import("date-fns/locale/ko").then((m) => m.ko)],
  lb: [1, 4, () => import("date-fns/locale/lb").then((m) => m.lb)],
  lt: [1, 4, () => import("date-fns/locale/lt").then((m) => m.lt)],
  lv: [1, 4, () => import("date-fns/locale/lv").then((m) => m.lv)],
  mk: [1, 4, () => import("date-fns/locale/mk").then((m) => m.mk)],
  mn: [1, 1, () => import("date-fns/locale/mn").then((m) => m.mn)],
  ms: [1, 1, () => import("date-fns/locale/ms").then((m) => m.ms)],
  mt: [1, 4, () => import("date-fns/locale/mt").then((m) => m.mt)],
  nb: [1, 4, () => import("date-fns/locale/nb").then((m) => m.nb)],
  nl: [1, 4, () => import("date-fns/locale/nl").then((m) => m.nl)],
  nn: [1, 4, () => import("date-fns/locale/nn").then((m) => m.nn)],
  pl: [1, 4, () => import("date-fns/locale/pl").then((m) => m.pl)],
  ro: [1, 1, () => import("date-fns/locale/ro").then((m) => m.ro)],
  ru: [1, 1, () => import("date-fns/locale/ru").then((m) => m.ru)],
  sk: [1, 4, () => import("date-fns/locale/sk").then((m) => m.sk)],
  sl: [1, 1, () => import("date-fns/locale/sl").then((m) => m.sl)],
  sq: [1, 1, () => import("date-fns/locale/sq").then((m) => m.sq)],
  srLatn: [1, 1, () => import("date-fns/locale/sr-Latn").then((m) => m.srLatn)],
  sr: [1, 1, () => import("date-fns/locale/sr").then((m) => m.sr)],
  sv: [1, 4, () => import("date-fns/locale/sv").then((m) => m.sv)],
  ta: [1, 4, () => import("date-fns/locale/ta").then((m) => m.ta)],
  te: [0, 1, () => import("date-fns/locale/te").then((m) => m.te)],
  th: [0, 1, () => import("date-fns/locale/th").then((m) => m.th)],
  tr: [1, 1, () => import("date-fns/locale/tr").then((m) => m.tr)],
  uk: [1, 1, () => import("date-fns/locale/uk").then((m) => m.uk)],
  uz: [1, 1, () => import("date-fns/locale/uz").then((m) => m.uz)],
  vi: [1, 1, () => import("date-fns/locale/vi").then((m) => m.vi)],
  zhCN: [1, 4, () => import("date-fns/locale/zh-CN").then((m) => m.zhCN)],
  zhHK: [0, 1, () => import("date-fns/locale/zh-HK").then((m) => m.zhHK)],
  zhTW: [1, 4, () => import("date-fns/locale/zh-TW").then((m) => m.zhTW)],
};
lazy.fa = lazy.faIR;

/** Case/separator-insensitive index: 'ptbr' → ptBR, 'engb' → enGB, ... */
const compactKeys: Record<string, string> = {};
[...Object.keys(bundled), ...Object.keys(lazy)].forEach((key) => {
  compactKeys[key.toLowerCase()] = key;
});

/**
 * Lookup order:
 *  1. exact legacy key ('ptBR', 'enGB', ...);
 *  2. case/separator-insensitive tag ('pt-BR', 'PT-pt', 'pt_br', ...);
 *  3. base language region-fallback ('de-AT' → 'de');
 *  4. enUS.
 */
const keyOf = (lang?: string): string => {
  if (!lang) return "enUS";
  if (bundled[lang] || lazy[lang]) return lang;
  const compact = lang.toLowerCase().replace(/[-_]/g, "");
  return compactKeys[compact] ?? compactKeys[lang.toLowerCase().split(/[-_]/)[0]] ?? "enUS";
};

const loaded: Record<string, Locale> = {};
const placeholders: Record<string, Locale> = {};

/**
 * The date-fns locale for a language tag. One that is not in the bundle and
 * has not loaded yet has English names with the language's own week rules.
 */
export const getLocale = (lang?: string): Locale => {
  const key = keyOf(lang);
  if (bundled[key]) return bundled[key];
  if (loaded[key]) return loaded[key];
  const [weekStartsOn, firstWeekContainsDate] = lazy[key];
  return (placeholders[key] ??= { ...enUS, options: { weekStartsOn, firstWeekContainsDate } });
};

/**
 * Loads the date names of a language outside the bundle. The calendar calls
 * it by itself; call it before rendering on the server, or to avoid a first
 * paint in English. Resolves to what `getLocale` then returns; when the chunk
 * cannot be loaded the names stay in English.
 */
export const loadLocale = async (lang?: string): Promise<Locale> => {
  const key = keyOf(lang);
  if (!bundled[key] && !loaded[key]) {
    try {
      loaded[key] = await lazy[key][2]();
    } catch (error) {
      console.error(`Error loading the date names of "${lang}":`, error);
    }
  }
  return getLocale(lang);
};
