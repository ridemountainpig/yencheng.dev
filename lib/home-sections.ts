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

/** Names shown in the menu. */
export const HOME_SECTION_LABELS: Record<HomeSection, string> = {
    home: "Hello",
    about: "About",
    portfolio: "Work",
    travel: "Travel",
    live: "Live",
    raycast: "Raycast",
    writing: "Writing",
};

export function isHomeSection(value: string): value is HomeSection {
    return (HOME_SECTIONS as readonly string[]).includes(value);
}

export function homeSectionPath(section: HomeSection) {
    return section === "home" ? "/" : `/${section}`;
}
