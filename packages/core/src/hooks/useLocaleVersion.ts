import { useEffect, useState } from "react";
import { getLocale, loadLocale } from "../Utils/locate";

/**
 * Loads the language's date names when they are not in the bundle. The
 * returned number changes when they arrive.
 */
export const useLocaleVersion = (lang?: string): number => {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const before = getLocale(lang);
    let current = true;
    loadLocale(lang).then((locale) => {
      if (current && locale !== before) setVersion((v) => v + 1);
    });
    return () => {
      current = false;
    };
  }, [lang]);
  return version;
};
