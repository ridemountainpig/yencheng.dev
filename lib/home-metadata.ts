import type { Metadata } from "next";

import {
    homeSectionPath,
    LANG,
    type HomeSection,
    type Locale,
} from "@/lib/home-sections";

const SITE = "https://yencheng.dev";

interface PageText {
    /** Without the name of the site. The home page has a full title instead. */
    title: string;
    description: string;
    /** A shorter description for shared links. */
    share: string;
}

const PAGES: Record<Locale, Record<HomeSection, PageText>> = {
    en: {
        home: {
            title: "Yen Cheng Lin — Full-Stack Developer & Raycast Ambassador",
            description:
                "Full-stack developer from Taiwan. Building web apps with Next.js, contributing to open-source projects, and creating Raycast extensions. Raycast Ambassador based in Taichung.",
            share: "Full-stack developer from Taiwan. Building web apps with Next.js, contributing to open-source projects, and creating Raycast extensions.",
        },
        about: {
            title: "About",
            description:
                "The experience and education of Yen Cheng Lin, a full-stack developer from Taiwan.",
            share: "Experience and education of a full-stack developer from Taiwan.",
        },
        portfolio: {
            title: "Portfolio",
            description:
                "Explore the portfolio of Yen Cheng Lin — open-source projects, Raycast extensions, and web apps built with Next.js and modern technologies.",
            share: "Open-source projects, Raycast extensions, and web apps built with Next.js.",
        },
        travel: {
            title: "Travel",
            description:
                "Travel map and flight history of Yen Cheng Lin — places visited and routes around the world.",
            share: "Travel map and flight history — places visited and routes around the world.",
        },
        live: {
            title: "Live Shows",
            description: "A list of the live shows attended by Yen Cheng Lin.",
            share: "Live shows by date and venue across Taiwan.",
        },
        raycast: {
            title: "Raycast Extensions",
            description:
                "Raycast extensions built and published by Yen Cheng Lin, a Raycast Ambassador from Taiwan.",
            share: "Raycast extensions built and published by Yen Cheng Lin, a Raycast Ambassador from Taiwan.",
        },
        writing: {
            title: "Writing",
            description:
                "Blog posts by Yen Cheng Lin about web projects and the Raycast community.",
            share: "Blog posts about web projects and the Raycast community.",
        },
    },
    zh: {
        home: {
            title: "林彥成 Yen Cheng Lin — 全端工程師、Raycast Ambassador",
            description:
                "林彥成，台中的全端工程師，也是 Raycast Ambassador。用 Next.js 做網站，參與開源專案，也開發 Raycast 擴充功能。",
            share: "台中的全端工程師。用 Next.js 做網站，參與開源專案，也開發 Raycast 擴充功能。",
        },
        about: {
            title: "關於我",
            description: "全端工程師林彥成的工作經歷和學歷。",
            share: "一位台灣全端工程師的工作經歷和學歷。",
        },
        portfolio: {
            title: "作品",
            description:
                "林彥成的作品：開源專案、Raycast 擴充功能，以及用 Next.js 做的網站。",
            share: "開源專案、Raycast 擴充功能，以及用 Next.js 做的網站。",
        },
        travel: {
            title: "旅行",
            description: "林彥成的旅行地圖和飛行紀錄：去過的地方和飛過的航線。",
            share: "旅行地圖和飛行紀錄：去過的地方和飛過的航線。",
        },
        live: {
            title: "看過的演出",
            description: "林彥成看過的每一場演出。",
            share: "在台灣看過的每一場演出，有日期和場地。",
        },
        raycast: {
            title: "Raycast 擴充功能",
            description:
                "台灣的 Raycast Ambassador 林彥成開發和發布的 Raycast 擴充功能。",
            share: "台灣的 Raycast Ambassador 林彥成開發和發布的 Raycast 擴充功能。",
        },
        writing: {
            title: "文章",
            description: "林彥成寫的文章，關於網站專案和 Raycast 社群。",
            share: "關於網站專案和 Raycast 社群的文章。",
        },
    },
};

const NAME: Record<Locale, string> = {
    en: "Yen Cheng Lin",
    zh: "林彥成 Yen Cheng Lin",
};

/** The document title of a page. The client sets it again on every scene change. */
export function homeTitle(section: HomeSection, locale: Locale) {
    const { title } = PAGES[locale][section];
    return section === "home" ? title : `${title} — ${NAME[locale]}`;
}

export function homeUrl(section: HomeSection, locale: Locale) {
    return SITE + homeSectionPath(section, locale);
}

/** The same page in every language, for search engines. */
export function homeAlternates(section: HomeSection) {
    return {
        [LANG.en]: homeUrl(section, "en"),
        [LANG.zh]: homeUrl(section, "zh"),
        "x-default": homeUrl(section, "en"),
    };
}

export function homeMetadata(section: HomeSection, locale: Locale): Metadata {
    const { description, share } = PAGES[locale][section];
    const title = homeTitle(section, locale);
    const url = homeUrl(section, locale);
    // A page's own openGraph and twitter replace the layout's, picture included.
    const card = {
        title,
        description: share,
        images: ["/opengraph-image.png"],
    };
    return {
        title: { absolute: title },
        description,
        alternates: { canonical: url, languages: homeAlternates(section) },
        openGraph: {
            type: "website",
            url,
            locale: locale === "zh" ? "zh_TW" : "en_US",
            ...card,
        },
        twitter: {
            card: "summary_large_image",
            site: "@ridemountainpig",
            creator: "@ridemountainpig",
            ...card,
        },
    };
}
