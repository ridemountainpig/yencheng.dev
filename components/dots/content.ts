import type { Extension } from "@/types/type";

const RAYCAST_PROFILE = "https://www.raycast.com/ridemountainpig";
const POST = "https://blog.yencheng.dev/blog";

/** The laptop on the Work page opens these in the same order, so a new one needs a picture in engine.js too. */
export const PROJECTS = [
    {
        name: "Svgl React",
        href: "https://github.com/ridemountainpig/svgl-react",
        about: "Brand logos as typed React components.",
    },
    {
        name: "Subflow",
        href: "https://subflow.ing/",
        about: "Every subscription and what it costs, in one place.",
    },
    {
        name: "Threads Analytics",
        href: "https://threads-analytics.app/",
        about: "31 charts on how your Threads posts do.",
    },
    {
        name: "Perspace",
        href: "https://github.com/ridemountainpig/perspace",
        about: "A folder workspace for every macOS desktop.",
    },
    {
        name: "Flightcn",
        href: "https://flightcn.yencheng.dev/",
        about: "Flight routes for maps in React.",
    },
];

interface Job {
    company: string;
    href: string;
    role: string;
    dates: string;
    about?: string;
}

/** Newest first. The picture has one flag for each, so a new job needs one in engine.js too. */
export const JOBS: Job[] = [
    {
        company: "Accton",
        href: "https://www.accton.com/",
        role: "Software Engineer",
        dates: "Nov 2026 – now",
    },
    {
        company: "imCloud",
        href: "https://imcloud.co/",
        role: "Frontend Engineer",
        dates: "Feb – Sep 2025",
        about: "The frontend of a system that predicts machine faults, in Next.js.",
    },
    {
        company: "Systex",
        href: "https://tw.systex.com/en/",
        role: "Software Engineer Intern",
        dates: "Jul 2023 – Jun 2024",
        about: "Backends for government projects in Spring Boot, built to accessibility standards.",
    },
    {
        company: "Siemens",
        href: "https://www.siemens.com/global/en.html",
        role: "Software Engineer Intern",
        dates: "Apr – Jul 2023",
        about: "New features in Node.js, tested with Jest.",
    },
];

export const POSTS = [
    {
        date: "Sep 2026",
        title: "Threads Analytics: Turn Your Threads Data Into Better Posts",
        href: `${POST}/threads-analytics-en`,
    },
    {
        date: "Sep 2026",
        title: "When I Returned to Tokyo, Raycast Friends Were Waiting",
        href: `${POST}/raycast-friends-tokyo-2026`,
    },
    {
        date: "May 2026",
        title: "Rayboba Taichung: A Raycast Meetup Served with Bubble Tea",
        href: `${POST}/rayboba-taichung`,
    },
    {
        date: "Feb 2026",
        title: "Subflow: Subscription Management Tool",
        href: `${POST}/introducing-subflow-en`,
    },
];

export type Command = {
    group: string;
    name: string;
    /** Name of a drawing in GLYPHS, in engine.js. */
    glyph: string;
    href: string;
    /** Shown at the end of the row. */
    note: string;
    /** Extra words that find it. */
    words: string;
    about?: string;
    kind: string;
    /** What Enter does. */
    verb: string;
};

/** The picture, subtitle and search words of each known extension, by store slug. */
const EXTENSIONS: Record<
    string,
    { name: string; glyph: string; words: string; about?: string }
> = {
    "quick-airdrop": {
        name: "Quick AirDrop",
        glyph: "plane",
        words: "send share file",
        about: "Send files",
    },
    "image-to-ascii": {
        name: "Image to Ascii",
        glyph: "picture",
        words: "text art",
        about: "Pictures as text",
    },
    "hue-palette": {
        name: "Hue Palette",
        glyph: "palette",
        words: "color colour tailwind",
        about: "Colors",
    },
    subflow: {
        name: "Subflow",
        glyph: "cycle",
        words: "subscription money",
        about: "Subscriptions",
    },
    luma: {
        name: "Luma",
        glyph: "calendar",
        words: "events meetup",
        about: "Events",
    },
    zeabur: {
        name: "Zeabur",
        glyph: "server",
        words: "deploy hosting",
        about: "Deployments",
    },
    "lobehub-icons": {
        name: "LobeHub Icons",
        glyph: "shapes",
        words: "svg logo ai",
        about: "AI logos",
    },
    "google-lens": {
        name: "Google Lens",
        glyph: "lens",
        words: "search image",
        about: "Image search",
    },
    "instagram-media-downloader": {
        name: "Instagram Media Downloader",
        glyph: "download",
        words: "photo video",
        about: "Photos and videos",
    },
    "raycast-monkeytype-theme": {
        name: "Raycast MonkeyType Theme",
        glyph: "keyboard",
        words: "typing explorer",
        about: "Typing themes",
    },
    napkin: { name: "Napkin", glyph: "note", words: "write" },
    "ai-by-vercel": {
        name: "AI by Vercel",
        glyph: "chat",
        words: "model",
        about: "AI models",
    },
};

const MILESTONES = [
    [
        "Co-hosted the first Rayboba",
        "tea",
        "rayboba-taichung",
        "May 2026",
        "taichung bubble tea boba meetup",
    ],
    [
        "Most Installs by Contributor",
        "trophy",
        "raycast-adventure-2025",
        "Dec 2025",
        "recap award",
    ],
    [
        "100 extension contributions",
        "hundred",
        "raycast-adventure-2025",
        "Mid 2025",
        "",
    ],
    [
        "Raycast Ambassador",
        "flag",
        "raycast-adventure-2025",
        "Early 2025",
        "taiwan",
    ],
];

function extensionRow(
    group: string,
    kind: string,
    slug: string,
    name: string,
    href: string,
): Command {
    const known = EXTENSIONS[slug];
    return {
        group,
        name,
        glyph: known?.glyph ?? "puzzle",
        href,
        note: kind,
        words: known?.words ?? "",
        about: known?.about,
        kind,
        verb: "Open in store",
    };
}

function fromStore(group: string, kind: string, extensions: Extension[]) {
    return extensions.map(({ title, store_url }) =>
        extensionRow(
            group,
            kind,
            store_url.replace(/\/+$/, "").split("/").pop() ?? "",
            title,
            store_url,
        ),
    );
}

/** Rows of the Raycast window. Without an answer from the store it lists the known extensions. */
export function buildCommands(
    own: Extension[],
    contributed: Extension[],
): Command[] {
    const extensions = own.length
        ? fromStore("Extensions", "Extension", own)
        : Object.entries(EXTENSIONS).map(([slug, { name }]) =>
              extensionRow(
                  "Extensions",
                  "Extension",
                  slug,
                  name,
                  `${RAYCAST_PROFILE}/${slug}`,
              ),
          );

    return [
        {
            group: "",
            name: "Yen Cheng on Raycast",
            glyph: "raycast",
            href: RAYCAST_PROFILE,
            note: "Profile",
            words: "raycast profile logo",
            kind: "Profile",
            verb: "Open profile",
        },
        ...extensions,
        ...MILESTONES.map(([name, glyph, post, note, words]) => ({
            group: "Milestones",
            name,
            glyph,
            href: `${POST}/${post}`,
            note,
            words,
            kind: "Milestone",
            verb: "Read the post",
        })),
        ...fromStore("Contributions", "Contribution", contributed),
    ];
}
