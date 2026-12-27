import type { Metadata, Viewport } from "next";
import { Red_Hat_Display } from "next/font/google";

import { buildCommands } from "@/components/dots/content";
import DotsHome from "@/components/dots/dots-home";
import { buildPlaces } from "@/components/dots/travel-places";
import { LIVE_DASHBOARD } from "@/components/live-data";
import {
    buildTravelDashboard,
    TRAVEL_FLIGHT_LEGS,
} from "@/components/travel-data";
import {
    HOME_SECTIONS,
    isHomeSection,
    type HomeSection,
} from "@/lib/home-sections";
import {
    getRaycastContributionExtensions,
    getRaycastExtensions,
} from "@/utils/raycast";

const redHat = Red_Hat_Display({
    subsets: ["latin"],
    weight: ["400", "500", "700"],
    variable: "--font-red-hat",
});

interface PageProps {
    params: Promise<{ section?: string[] }>;
}

export const dynamicParams = false;

export const viewport: Viewport = {
    themeColor: "#0a0a0a",
};

const SECTION_METADATA: Partial<Record<HomeSection, Metadata>> = {
    about: {
        title: "About",
        description:
            "The experience and education of Yen Cheng Lin, a full-stack developer from Taiwan.",
        alternates: {
            canonical: "https://yencheng.dev/about",
        },
        openGraph: {
            title: "About — Yen Cheng Lin",
            description:
                "Experience and education of a full-stack developer from Taiwan.",
            url: "https://yencheng.dev/about",
        },
    },
    portfolio: {
        title: "Portfolio",
        description:
            "Explore the portfolio of Yen Cheng Lin — open-source projects, Raycast extensions, and web apps built with Next.js and modern technologies.",
        alternates: {
            canonical: "https://yencheng.dev/portfolio",
        },
        openGraph: {
            title: "Portfolio — Yen Cheng Lin",
            description:
                "Open-source projects, Raycast extensions, and web apps built with Next.js.",
            url: "https://yencheng.dev/portfolio",
        },
    },
    travel: {
        title: "Travel",
        description:
            "Travel map and flight history of Yen Cheng Lin — places visited and routes around the world.",
        alternates: {
            canonical: "https://yencheng.dev/travel",
        },
        openGraph: {
            title: "Travel — Yen Cheng Lin",
            description:
                "Travel map and flight history — places visited and routes around the world.",
            url: "https://yencheng.dev/travel",
        },
    },
    live: {
        title: "Live Shows",
        description: "A list of the live shows attended by Yen Cheng Lin.",
        alternates: {
            canonical: "https://yencheng.dev/live",
        },
        openGraph: {
            title: "Live Shows — Yen Cheng Lin",
            description: "Live shows by date and venue across Taiwan.",
            url: "https://yencheng.dev/live",
        },
    },
    raycast: {
        title: "Raycast Extensions",
        description:
            "Raycast extensions built and published by Yen Cheng Lin, a Raycast Ambassador from Taiwan.",
        alternates: {
            canonical: "https://yencheng.dev/raycast",
        },
        openGraph: {
            title: "Raycast Extensions — Yen Cheng Lin",
            description:
                "Raycast extensions built and published by Yen Cheng Lin, a Raycast Ambassador from Taiwan.",
            url: "https://yencheng.dev/raycast",
        },
    },
    writing: {
        title: "Writing",
        description:
            "Blog posts by Yen Cheng Lin about web projects and the Raycast community.",
        alternates: {
            canonical: "https://yencheng.dev/writing",
        },
        openGraph: {
            title: "Writing — Yen Cheng Lin",
            description:
                "Blog posts about web projects and the Raycast community.",
            url: "https://yencheng.dev/writing",
        },
    },
};

const HOME_TITLE = "Yen Cheng Lin — Full-Stack Developer & Raycast Ambassador";

/** Mirrors the layout's "%s — Yen Cheng Lin" template for client-side swaps. */
const SECTION_TITLES = Object.fromEntries(
    HOME_SECTIONS.map((section) => {
        const title = SECTION_METADATA[section]?.title;
        return [
            section,
            typeof title === "string" ? `${title} — Yen Cheng Lin` : HOME_TITLE,
        ];
    }),
) as Record<HomeSection, string>;

const MONTH = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
});
const DAY = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
});
const FULL = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
});

function getSection(slug: string | undefined): HomeSection {
    return slug && isHomeSection(slug) ? slug : "home";
}

export async function generateMetadata({
    params,
}: PageProps): Promise<Metadata> {
    const { section } = await params;
    const metadata = SECTION_METADATA[getSection(section?.[0])];
    if (!metadata)
        return { alternates: { canonical: "https://yencheng.dev/" } };
    // A page's own openGraph and twitter replace the layout's, picture included.
    const { title, description } = metadata.openGraph ?? {};
    const share = {
        title: title ?? undefined,
        description,
        images: ["/opengraph-image.png"],
    };
    return {
        ...metadata,
        openGraph: { type: "website", ...metadata.openGraph, ...share },
        twitter: {
            card: "summary_large_image",
            site: "@ridemountainpig",
            creator: "@ridemountainpig",
            ...share,
        },
    };
}

export function generateStaticParams() {
    return HOME_SECTIONS.map((section) => ({
        section: section === "home" ? [] : [section],
    }));
}

export default async function Home({ params }: PageProps) {
    const { section } = await params;
    const [extensions, contributions] = await Promise.all([
        getRaycastExtensions(),
        getRaycastContributionExtensions(),
    ]);
    const travel = buildTravelDashboard(TRAVEL_FLIGHT_LEGS);
    const shows = LIVE_DASHBOARD.events.map(({ show, venue }) => ({
        year: show.date.slice(0, 4),
        day: DAY.format(new Date(show.date)).replace("Sept", "Sep"),
        // Festivals go by their own name.
        name: show.artist === "Various Artists" ? show.title : show.artist,
        title: show.artist === "Various Artists" ? show.artist : show.title,
        date: FULL.format(new Date(show.date)),
        // "Legacy Taipei" already says where it is.
        place: venue.name.includes(venue.city)
            ? venue.name
            : `${venue.name}, ${venue.city}`,
    }));
    const firstShow = LIVE_DASHBOARD.events.at(-1)!.show.date;

    return (
        <div className={redHat.variable}>
            <DotsHome
                initialSection={getSection(section?.[0])}
                titles={SECTION_TITLES}
                places={buildPlaces(TRAVEL_FLIGHT_LEGS)}
                shows={shows}
                since={MONTH.format(new Date(firstShow))}
                flights={travel.totalFlights}
                distanceKm={Math.round(travel.totalDistanceKm)}
                commands={buildCommands(extensions, contributions)}
            />
        </div>
    );
}
