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
import { homeMetadata, homeTitle } from "@/lib/home-metadata";
import {
    HOME_SECTIONS,
    homeSectionPath,
    LOCALES,
    parseHomePath,
    type HomeSection,
    type Locale,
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

const MONTH = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
});
const FULL = Object.fromEntries(
    LOCALES.map((locale) => [
        locale,
        new Intl.DateTimeFormat(locale === "zh" ? "zh-TW" : "en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        }),
    ]),
) as Record<Locale, Intl.DateTimeFormat>;
const DAY = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
});

/** Cities of the venues in live-shows.json. */
const CHINESE_CITIES: Record<string, string> = {
    Taichung: "台中",
    "New Taipei": "新北",
    Taipei: "台北",
    Kaohsiung: "高雄",
    Pingtung: "屏東",
};

export async function generateMetadata({
    params,
}: PageProps): Promise<Metadata> {
    const { locale, section } = parseHomePath((await params).section);
    return homeMetadata(section, locale);
}

export function generateStaticParams() {
    return LOCALES.flatMap((locale) =>
        HOME_SECTIONS.map((section) => ({
            section: homeSectionPath(section, locale)
                .split("/")
                .filter(Boolean),
        })),
    );
}

export default async function Home({ params }: PageProps) {
    const { locale, section } = parseHomePath((await params).section);
    const zh = locale === "zh";
    const [extensions, contributions] = await Promise.all([
        getRaycastExtensions(),
        getRaycastContributionExtensions(),
    ]);
    const travel = buildTravelDashboard(TRAVEL_FLIGHT_LEGS);
    const shows = LIVE_DASHBOARD.events.map(({ show, venue }) => {
        const festival = show.artist === "Various Artists";
        const artist = festival && zh ? "多組音樂人" : show.artist;
        const city = (zh && CHINESE_CITIES[venue.city]) || venue.city;
        return {
            year: show.date.slice(0, 4),
            day: DAY.format(new Date(show.date)).replace("Sept", "Sep"),
            // Festivals go by their own name.
            name: festival ? show.title : artist,
            title: festival ? artist : show.title,
            date: FULL[locale].format(new Date(show.date)),
            // "Legacy Taipei" already says where it is.
            place: venue.name.includes(venue.city)
                ? venue.name
                : `${venue.name}${zh ? "，" : ", "}${city}`,
        };
    });
    const firstShow = LIVE_DASHBOARD.events.at(-1)!.show.date;

    return (
        <div className={redHat.variable}>
            <DotsHome
                key={locale}
                locale={locale}
                initialSection={section}
                titles={
                    Object.fromEntries(
                        HOME_SECTIONS.map((id) => [id, homeTitle(id, locale)]),
                    ) as Record<HomeSection, string>
                }
                places={buildPlaces(TRAVEL_FLIGHT_LEGS, locale)}
                shows={shows}
                since={
                    zh
                        ? `${firstShow.slice(0, 4)} 年 ${+firstShow.slice(5, 7)} 月`
                        : MONTH.format(new Date(firstShow))
                }
                flights={travel.totalFlights}
                distanceKm={Math.round(travel.totalDistanceKm)}
                commands={buildCommands(extensions, contributions, locale)}
            />
        </div>
    );
}
