/** The scenes of the home page, in order. Each one is also a route. */
export const HOME_SECTIONS = [
    "home",
    "about",
    "portfolio",
    "travel",
    "live",
    "raycast",
    "writing",
] as const;

export type HomeSection = (typeof HOME_SECTIONS)[number];

/** English lives at the root, Chinese under /zh. */
export const LOCALES = ["en", "zh"] as const;

export type Locale = (typeof LOCALES)[number];

/** What goes in lang and hreflang. */
export const LANG: Record<Locale, string> = {
    en: "en",
    zh: "zh-Hant-TW",
};

export function isHomeSection(value: string): value is HomeSection {
    return (HOME_SECTIONS as readonly string[]).includes(value);
}

export function homeSectionPath(section: HomeSection, locale: Locale) {
    const path = section === "home" ? "" : `/${section}`;
    return locale === "zh" ? `/zh${path}` : path || "/";
}

/** The page behind the parts of a path, such as ["zh", "about"]. */
export function parseHomePath(parts: string[] = []): {
    locale: Locale;
    section: HomeSection;
} {
    const locale = parts[0] === "zh" ? "zh" : "en";
    const slug = parts[locale === "zh" ? 1 : 0];
    return { locale, section: slug && isHomeSection(slug) ? slug : "home" };
}
