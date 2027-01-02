import {
    getAirportInfo,
    resolveAirport,
} from "@/components/ui/flight-airports-utils";
import type { TravelFlightLeg } from "@/components/travel-data";
import type { Locale } from "@/lib/home-sections";

/** [name in English, longitude, latitude, start of the leg that led there, country or region, name on the page] */
export type Place = [string, number, number, [number, number], string, string];

/** Where the trips start, so not places on the list. */
const HOME_AIRPORTS = ["TPE", "RMQ"];

/** Names that differ from the airport's city. LANDMARKS uses these too. */
const NAMES: Record<string, string> = {
    NRT: "Tokyo",
    HND: "Tokyo",
    KIX: "Osaka",
    MZG: "Penghu",
    DPS: "Bali",
    DAD: "Da Nang",
    SYD: "Sydney",
    KUL: "Kuala Lumpur",
};

const CHINESE: Record<string, string> = {
    Tokyo: "東京",
    Osaka: "大阪",
    Asahikawa: "旭川",
    Hakodate: "函館",
    Kumamoto: "熊本",
    Phuket: "普吉島",
    Bangkok: "曼谷",
    Zurich: "蘇黎世",
    Dubai: "杜拜",
    "Da Nang": "峴港",
    Penghu: "澎湖",
    "Hong Kong": "香港",
    Sydney: "雪梨",
    Bali: "峇里島",
    "Kuala Lumpur": "吉隆坡",
};

/** Names the airport list spells in another way. FLAGS uses these too. */
const COUNTRIES: Record<string, string> = {
    "Viet Nam": "Vietnam",
};

/** Every place in flight.json once, newest first, with the places of one country next to each other. */
export function buildPlaces(legs: TravelFlightLeg[], locale: Locale): Place[] {
    const places = new Map<string, Place>();
    for (const leg of [...legs].reverse()) {
        for (const [end, start] of [
            [leg.to, leg.from],
            [leg.from, leg.to],
        ]) {
            if (typeof end !== "string" || HOME_AIRPORTS.includes(end)) {
                continue;
            }
            const name = NAMES[end] ?? getAirportInfo(end)?.city ?? end;
            const country = getAirportInfo(end)?.country ?? "";
            if (!places.has(name)) {
                places.set(name, [
                    name,
                    ...resolveAirport(end),
                    resolveAirport(start),
                    COUNTRIES[country] ?? country,
                    (locale === "zh" && CHINESE[name]) || name,
                ]);
            }
        }
    }
    const all = [...places.values()],
        countries = [...new Set(all.map((place) => place[4]))];
    return countries.flatMap((country) =>
        all.filter((place) => place[4] === country),
    );
}
