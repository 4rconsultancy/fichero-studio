import { derived, writable } from "svelte/store";
import { getItem, setItem } from "../lib/storage";
import { de } from "./de";
import { type Dict, en } from "./en";
import { fr } from "./fr";
import { nl } from "./nl";

export type Lang = "en" | "nl" | "de" | "fr";
export const LANGS: { code: Lang; label: string; name: string }[] = [
  { code: "en", label: "EN", name: "English" },
  { code: "nl", label: "NL", name: "Nederlands" },
  { code: "de", label: "DE", name: "Deutsch" },
  { code: "fr", label: "FR", name: "Français" },
];

const dicts: Record<Lang, Dict> = { en, nl, de, fr };
const isLang = (x: unknown): x is Lang => typeof x === "string" && x in dicts;

function detect(): Lang {
  const saved = getItem("fichero.lang");
  if (isLang(saved)) return saved;
  const prefs = typeof navigator !== "undefined" ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : [];
  for (const p of prefs) {
    const code = (p || "").slice(0, 2).toLowerCase();
    if (isLang(code)) return code;
  }
  return "en";
}

export const lang = writable<Lang>(detect());
lang.subscribe((l) => {
  setItem("fichero.lang", l);
  if (typeof document !== "undefined") document.documentElement.lang = l;
});

export type Params = Record<string, string | number>;
export type TFn = (key: string, params?: Params) => string;

function lookup(l: Lang, key: string): string | undefined {
  return (dicts[l] as Record<string, string>)[key] ?? (en as Record<string, string>)[key];
}

/** Use as `$t("key", { param })` in components: switching language re-renders. */
export const t = derived(lang, ($l): TFn => (key, params) => {
  const s = lookup($l, key);
  if (s === undefined) return key;
  return params ? s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)) : s;
});

/** `$has("key")`: is there a translation for this key? */
export const has = derived(lang, ($l) => (key: string) => lookup($l, key) !== undefined);
