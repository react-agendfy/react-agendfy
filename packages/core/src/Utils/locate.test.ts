import * as dateFnsLocales from "date-fns/locale";
import { getLocale, loadLocale } from "./locate";

const { pt, ptBR, de, enUS, enGB, arSA } = dateFnsLocales;

describe("getLocale", () => {
  test("maps pt / pt-PT to European Portuguese and pt-BR to Brazilian Portuguese", () => {
    expect(getLocale("pt").code).toBe(pt.code);
    expect(getLocale("pt-PT")).toBe(getLocale("pt"));
    // Monday, even though date-fns 4.4's `pt` says Sunday.
    expect(getLocale("pt").options?.weekStartsOn).toBe(1);
    expect(getLocale("pt-BR")).toBe(ptBR);
    expect(getLocale("ptBR")).toBe(ptBR);
  });

  test("keeps legacy date-fns export names working", async () => {
    await Promise.all(["enGB", "arSA", "de"].map(loadLocale));
    expect(getLocale("enGB")).toBe(enGB);
    expect(getLocale("arSA")).toBe(arSA);
    expect(getLocale("de")).toBe(de);
  });

  test("is case-insensitive and falls back to the base language by region", async () => {
    await Promise.all(["de-AT", "en-GB"].map(loadLocale));
    expect(getLocale("PT-pt")).toBe(getLocale("pt"));
    expect(getLocale("pt_br")).toBe(ptBR);
    expect(getLocale("de-AT")).toBe(de);
    expect(getLocale("en-GB")).toBe(enGB);
  });

  test("defaults to enUS for missing or unknown languages", () => {
    expect(getLocale()).toBe(enUS);
    expect(getLocale("xx-XX")).toBe(enUS);
  });

  test("a language outside the bundle has its week rules before its names load", async () => {
    expect(getLocale("pl").options).toMatchObject({ weekStartsOn: 1, firstWeekContainsDate: 4 });
    expect(getLocale("pl").localize.month(0)).toBe("January");
    expect((await loadLocale("pl")).localize.month(0)).toBe("styczeń");
    expect(getLocale("pl")).toBe(dateFnsLocales.pl);
  });

  test("every language that was in the bundle still loads, with the week rules it declares", async () => {
    // Not offered before either: their tags fall back to another language.
    const missing: string[] = [];
    for (const [name, locale] of Object.entries(dateFnsLocales)) {
      if (["default", "pt", "enUS"].includes(name)) continue;
      const before = getLocale(name).options;
      const after = await loadLocale(name);
      if (after !== locale) missing.push(name);
      else expect([name, before?.weekStartsOn, before?.firstWeekContainsDate]).toEqual([
        name,
        locale.options?.weekStartsOn,
        locale.options?.firstWeekContainsDate,
      ]);
    }
    expect(missing).toEqual([
      "arMA", "arTN", "beTarask", "bs", "ckb", "deAT", "enIE", "eu", "ht", "hy", "itCH", "jaHira", "nlBE", "oc", "se", "ug", "uzCyrl",
    ]);
  });
});
