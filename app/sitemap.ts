import { MetadataRoute } from "next";

import { homeAlternates, homeUrl } from "@/lib/home-metadata";
import { HOME_SECTIONS, LOCALES, type HomeSection } from "@/lib/home-sections";

const PRIORITY: Record<HomeSection, number> = {
    home: 1,
    about: 0.9,
    portfolio: 0.9,
    travel: 0.85,
    live: 0.85,
    raycast: 0.85,
    writing: 0.8,
};

export default function sitemap(): MetadataRoute.Sitemap {
    const lastModified = new Date();
    return [
        ...LOCALES.flatMap((locale) =>
            HOME_SECTIONS.map((section) => ({
                url: homeUrl(section, locale),
                priority: PRIORITY[section],
                lastModified,
                alternates: { languages: homeAlternates(section) },
            })),
        ),
        {
            url: "https://yencheng.dev/finder",
            priority: 0.8,
            lastModified,
        },
        {
            url: "https://yencheng.dev/photo",
            priority: 0.7,
            lastModified,
        },
        {
            url: "https://yencheng.dev/instagram",
            priority: 0.6,
            lastModified,
        },
    ];
}
