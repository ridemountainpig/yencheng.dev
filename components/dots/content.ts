import type { Locale } from "@/lib/home-sections";
import type { Extension } from "@/types/type";

/** The same words in each language. */
type Both = Record<Locale, string>;

const RAYCAST_PROFILE = "https://www.raycast.com/ridemountainpig";
const POST = "https://blog.yencheng.dev/blog";
/** Only in English. */
const RECAP: Both = {
    en: `${POST}/raycast-adventure-2025`,
    zh: `${POST}/raycast-adventure-2025`,
};

/** The laptop on the Work page opens these in the same order, so a new one needs a picture in engine.js too. */
export const PROJECTS: { name: string; href: Both | string; about: Both }[] = [
    {
        name: "Svgl React",
        href: "https://github.com/ridemountainpig/svgl-react",
        about: {
            en: "Brand logos as typed React components.",
            zh: "把品牌 Logo 做成有型別的 React 元件。",
        },
    },
    {
        name: "Subflow",
        href: { en: "https://subflow.ing/", zh: "https://subflow.ing/zh-TW" },
        about: {
            en: "Every subscription and what it costs, in one place.",
            zh: "訂閱了什麼、花了多少，一次看完。",
        },
    },
    {
        name: "Threads Analytics",
        href: {
            en: "https://threads-analytics.app/",
            zh: "https://threads-analytics.app/zh-TW",
        },
        about: {
            en: "31 charts on how your Threads posts do.",
            zh: "用 31 張圖表看 Threads 貼文的表現。",
        },
    },
    {
        name: "Perspace",
        href: "https://github.com/ridemountainpig/perspace",
        about: {
            en: "A folder workspace for every macOS desktop.",
            zh: "每個 macOS 桌面都有自己的資料夾工作區。",
        },
    },
    {
        name: "Flightcn",
        href: "https://flightcn.yencheng.dev/",
        about: {
            en: "Flight routes for maps in React.",
            zh: "在 React 的地圖上畫航線。",
        },
    },
];

interface Job {
    company: string;
    href: string;
    role: Both;
    dates: Both;
    about?: Both;
}

/** Newest first. The picture has one flag for each, so a new job needs one in engine.js too. */
export const JOBS: Job[] = [
    {
        company: "Accton",
        href: "https://www.accton.com/",
        role: { en: "Software Engineer", zh: "軟體工程師" },
        dates: { en: "Nov 2026 – now", zh: "2026.11 – 現在" },
    },
    {
        company: "imCloud",
        href: "https://imcloud.co/",
        role: { en: "Frontend Engineer", zh: "前端工程師" },
        dates: { en: "Feb – Sep 2025", zh: "2025.2 – 9" },
        about: {
            en: "The frontend of a system that predicts machine faults, in Next.js.",
            zh: "用 Next.js 做設備故障預測系統的前端。",
        },
    },
    {
        company: "Systex",
        href: "https://tw.systex.com/en/",
        role: { en: "Software Engineer Intern", zh: "軟體工程實習生" },
        dates: { en: "Jul 2023 – Jun 2024", zh: "2023.7 – 2024.6" },
        about: {
            en: "Backends for government projects in Spring Boot, built to accessibility standards.",
            zh: "用 Spring Boot 做政府專案的後端，符合無障礙規範。",
        },
    },
    {
        company: "Siemens",
        href: "https://www.siemens.com/global/en.html",
        role: { en: "Software Engineer Intern", zh: "軟體工程實習生" },
        dates: { en: "Apr – Jul 2023", zh: "2023.4 – 7" },
        about: {
            en: "New features in Node.js, tested with Jest.",
            zh: "用 Node.js 開發新功能，用 Jest 寫測試。",
        },
    },
];

export const POSTS: { date: Both; title: Both; href: Both }[] = [
    {
        date: { en: "Sep 2026", zh: "2026.9" },
        title: {
            en: "Threads Analytics: Turn Your Threads Data Into Better Posts",
            zh: "Threads Analytics：把你的 Threads 數據，變成下一篇更好的貼文",
        },
        href: {
            en: `${POST}/threads-analytics-en`,
            zh: `${POST}/threads-analytics`,
        },
    },
    {
        date: { en: "Sep 2026", zh: "2026.9" },
        title: {
            en: "When I Returned to Tokyo, Raycast Friends Were Waiting",
            zh: "當我再次回到東京，Raycast 的朋友們已經在等我",
        },
        href: {
            en: `${POST}/raycast-friends-tokyo-2026`,
            zh: `${POST}/raycast-friends-tokyo-2026-zh`,
        },
    },
    {
        date: { en: "May 2026", zh: "2026.5" },
        title: {
            en: "Rayboba Taichung: A Raycast Meetup Served with Bubble Tea",
            zh: "Rayboba Taichung：一場配著珍珠奶茶的 Raycast 聚會",
        },
        href: {
            en: `${POST}/rayboba-taichung`,
            zh: `${POST}/rayboba-taichung-zh`,
        },
    },
    {
        date: { en: "Feb 2026", zh: "2026.2" },
        title: {
            en: "Subflow: Subscription Management Tool",
            zh: "Subflow：訂閱管理工具",
        },
        href: {
            en: `${POST}/introducing-subflow-en`,
            zh: `${POST}/introducing-subflow`,
        },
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
    { name: string; glyph: string; words: string; about?: Both }
> = {
    "quick-airdrop": {
        name: "Quick AirDrop",
        glyph: "plane",
        words: "send share file",
        about: { en: "Send files", zh: "傳送檔案" },
    },
    "image-to-ascii": {
        name: "Image to Ascii",
        glyph: "picture",
        words: "text art",
        about: { en: "Pictures as text", zh: "圖片變文字" },
    },
    "hue-palette": {
        name: "Hue Palette",
        glyph: "palette",
        words: "color colour tailwind",
        about: { en: "Colors", zh: "顏色" },
    },
    subflow: {
        name: "Subflow",
        glyph: "cycle",
        words: "subscription money",
        about: { en: "Subscriptions", zh: "訂閱" },
    },
    luma: {
        name: "Luma",
        glyph: "calendar",
        words: "events meetup",
        about: { en: "Events", zh: "活動" },
    },
    zeabur: {
        name: "Zeabur",
        glyph: "server",
        words: "deploy hosting",
        about: { en: "Deployments", zh: "部署" },
    },
    "lobehub-icons": {
        name: "LobeHub Icons",
        glyph: "shapes",
        words: "svg logo ai",
        about: { en: "AI logos", zh: "AI 圖示" },
    },
    "google-lens": {
        name: "Google Lens",
        glyph: "lens",
        words: "search image",
        about: { en: "Image search", zh: "以圖搜尋" },
    },
    "instagram-media-downloader": {
        name: "Instagram Media Downloader",
        glyph: "download",
        words: "photo video",
        about: { en: "Photos and videos", zh: "照片和影片" },
    },
    "raycast-monkeytype-theme": {
        name: "Raycast MonkeyType Theme",
        glyph: "keyboard",
        words: "typing explorer",
        about: { en: "Typing themes", zh: "打字主題" },
    },
    napkin: { name: "Napkin", glyph: "note", words: "write" },
    "ai-by-vercel": {
        name: "AI by Vercel",
        glyph: "chat",
        words: "model",
        about: { en: "AI models", zh: "AI 模型" },
    },
};

const MILESTONES: {
    name: Both;
    glyph: string;
    href: Both;
    date: Both;
    words: string;
}[] = [
    {
        name: { en: "Co-hosted the first Rayboba", zh: "合辦第一場 Rayboba" },
        glyph: "tea",
        href: {
            en: `${POST}/rayboba-taichung`,
            zh: `${POST}/rayboba-taichung-zh`,
        },
        date: { en: "May 2026", zh: "2026.5" },
        words: "taichung bubble tea boba meetup 台中 珍珠奶茶 聚會",
    },
    {
        name: { en: "Most Installs by Contributor", zh: "安裝數最多的貢獻者" },
        glyph: "trophy",
        href: RECAP,
        date: { en: "Dec 2025", zh: "2025.12" },
        words: "recap award 獎",
    },
    {
        name: { en: "100 extension contributions", zh: "100 次擴充功能貢獻" },
        glyph: "hundred",
        href: RECAP,
        date: { en: "Mid 2025", zh: "2025 年中" },
        words: "",
    },
    {
        name: { en: "Raycast Ambassador", zh: "Raycast Ambassador" },
        glyph: "flag",
        href: RECAP,
        date: { en: "Early 2025", zh: "2025 年初" },
        words: "taiwan 台灣 大使",
    },
];

/** Words of the rows in the Raycast window. */
const ROWS: Record<
    Locale,
    Record<
        | "extensions"
        | "extension"
        | "store"
        | "me"
        | "profile"
        | "openProfile"
        | "milestones"
        | "milestone"
        | "read"
        | "contributions"
        | "contribution",
        string
    >
> = {
    en: {
        extensions: "Extensions",
        extension: "Extension",
        store: "Open in store",
        me: "Yen Cheng on Raycast",
        profile: "Profile",
        openProfile: "Open profile",
        milestones: "Milestones",
        milestone: "Milestone",
        read: "Read the post",
        contributions: "Contributions",
        contribution: "Contribution",
    },
    zh: {
        extensions: "擴充功能",
        extension: "擴充功能",
        store: "在商店打開",
        me: "我的 Raycast",
        profile: "個人檔案",
        openProfile: "打開個人檔案",
        milestones: "里程碑",
        milestone: "里程碑",
        read: "看文章",
        contributions: "參與貢獻",
        contribution: "貢獻",
    },
};

/** Rows of the Raycast window. Without an answer from the store it lists the known extensions. */
export function buildCommands(
    own: Extension[],
    contributed: Extension[],
    locale: Locale,
): Command[] {
    const row = ROWS[locale];

    const extensionRow = (
        group: string,
        kind: string,
        slug: string,
        name: string,
        href: string,
    ): Command => {
        const known = EXTENSIONS[slug];
        return {
            group,
            name,
            glyph: known?.glyph ?? "puzzle",
            href,
            note: kind,
            // Either language finds it.
            words: [known?.words, known?.about?.zh].filter(Boolean).join(" "),
            about: known?.about?.[locale],
            kind,
            verb: row.store,
        };
    };
    const fromStore = (group: string, kind: string, extensions: Extension[]) =>
        extensions.map(({ title, store_url }) =>
            extensionRow(
                group,
                kind,
                store_url.replace(/\/+$/, "").split("/").pop() ?? "",
                title,
                store_url,
            ),
        );

    const extensions = own.length
        ? fromStore(row.extensions, row.extension, own)
        : Object.entries(EXTENSIONS).map(([slug, { name }]) =>
              extensionRow(
                  row.extensions,
                  row.extension,
                  slug,
                  name,
                  `${RAYCAST_PROFILE}/${slug}`,
              ),
          );

    return [
        {
            group: "",
            name: row.me,
            glyph: "raycast",
            href: RAYCAST_PROFILE,
            note: row.profile,
            words: "raycast profile logo yen cheng 林彥成",
            kind: row.profile,
            verb: row.openProfile,
        },
        ...extensions,
        ...MILESTONES.map(({ name, glyph, href, date, words }) => ({
            group: row.milestones,
            name: name[locale],
            glyph,
            href: href[locale],
            note: date[locale],
            words: `${words} ${name.en}`,
            kind: row.milestone,
            verb: row.read,
        })),
        ...fromStore(row.contributions, row.contribution, contributed),
    ];
}
