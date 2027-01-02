"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { JOBS, POSTS, PROJECTS, type Command } from "@/components/dots/content";
import Tickets, { type Show } from "@/components/dots/tickets";
import type { Place } from "@/components/dots/travel-places";
import { WORDS } from "@/components/dots/words";
import {
    HOME_SECTIONS,
    homeSectionPath,
    LANG,
    parseHomePath,
    type HomeSection,
    type Locale,
} from "@/lib/home-sections";
import "./dots.css";

interface DotsHomeProps {
    locale: Locale;
    /** Section the route points at. */
    initialSection: HomeSection;
    /** Document title of each section. */
    titles: Record<HomeSection, string>;
    places: Place[];
    shows: Show[];
    since: string;
    flights: number;
    distanceKm: number;
    commands: Command[];
}

/**
 * The words are plain HTML; engine.js draws the dots on the canvas and shows
 * one section at a time. It owns the hidden attributes and the headings'
 * letters after the first render, so nothing here re-renders on navigation.
 * Give it the locale as its key: another language starts it again.
 */
export default function DotsHome({
    locale,
    initialSection,
    titles,
    places,
    shows,
    since,
    flights,
    distanceKm,
    commands,
}: DotsHomeProps) {
    const root = useRef<HTMLDivElement>(null);
    const section = useRef(initialSection);
    const pathname = usePathname();
    const words = WORDS[locale];
    const other = locale === "en" ? "zh" : "en";
    const here = parseHomePath(
        (pathname ?? "").split("/").filter(Boolean),
    ).section;

    useEffect(() => {
        let stop: (() => void) | undefined;
        let left = false;
        import("./engine").then(({ startDots }) => {
            if (left || !root.current) return;
            stop = startDots(root.current, {
                places,
                commands,
                words,
                sections: HOME_SECTIONS,
                initial: section.current,
                crowd: "/dots/crowd.webp",
                onSection: (next: HomeSection) => {
                    section.current = next;
                    const path = homeSectionPath(next, locale);
                    if (window.location.pathname !== path) {
                        window.history.replaceState(null, "", path);
                    }
                    document.title = titles[next];
                },
            });
        });
        return () => {
            left = true;
            stop?.();
        };
    }, [places, commands, titles, words, locale]);

    // Next answers replaceState by putting the route's own title back, so set
    // it again once the new pathname is in.
    useEffect(() => {
        document.title = titles[section.current];
    }, [pathname, titles]);

    // The layout is shared by both languages, so it can't say which one this is.
    useEffect(() => {
        document.documentElement.lang = LANG[locale];
        return () => {
            document.documentElement.lang = LANG.en;
        };
    }, [locale]);

    const page = (id: HomeSection) => ({ id, hidden: id !== initialSection });

    return (
        <div className="dots" lang={LANG[locale]} ref={root}>
            <canvas id="c" aria-hidden="true" />
            <main>
                <section {...page("home")}>
                    <h1>
                        {words.name.map((part) => (
                            <span key={part}>{part}</span>
                        ))}
                    </h1>
                    <p>{words.intro}</p>
                    <p>
                        {words.online} <span className="tip">{words.tip}</span>
                    </p>
                    <div className="links">
                        <a href="https://github.com/ridemountainpig">GitHub</a>
                        <a href="https://x.com/ridemountainpig">X</a>
                        <a href="https://www.linkedin.com/in/iamyencheng/">
                            LinkedIn
                        </a>
                        <Link href="/photo">{words.photos}</Link>
                        <Link href="/instagram">Instagram</Link>
                    </div>
                </section>

                <section {...page("about")}>
                    <h2>{words.about}</h2>
                    <h3>{words.experience}</h3>
                    <ul className="rows" id="jobs">
                        {JOBS.map((job) => (
                            <li key={job.company}>
                                <div className="r">
                                    <small>{job.dates[locale]}</small>
                                    <span>
                                        <b>
                                            <a href={job.href}>{job.company}</a>
                                        </b>{" "}
                                        {job.role[locale]}
                                        {job.about && (
                                            <em>{job.about[locale]}</em>
                                        )}
                                    </span>
                                </div>
                            </li>
                        ))}
                    </ul>
                    <h3>{words.education}</h3>
                    <ul className="rows">
                        <li>
                            <div className="r">
                                <small>{words.studied}</small>
                                <span>
                                    <b>{words.school}</b> <i>{words.degree}</i>
                                </span>
                            </div>
                        </li>
                    </ul>
                    <div className="links">
                        <a href="https://resume.yencheng.dev/">
                            {words.resume}
                        </a>
                    </div>
                </section>

                <section {...page("portfolio")}>
                    <h2>{words.work}</h2>
                    <ul className="rows">
                        {PROJECTS.map((project) => (
                            <li key={project.name}>
                                <div className="r">
                                    <b>
                                        <a
                                            href={
                                                typeof project.href === "string"
                                                    ? project.href
                                                    : project.href[locale]
                                            }
                                        >
                                            {project.name}
                                        </a>
                                    </b>
                                    <small>{project.about[locale]}</small>
                                </div>
                            </li>
                        ))}
                        <li className="more">
                            <a href="https://github.com/ridemountainpig">
                                {words.moreWork}
                            </a>
                        </li>
                    </ul>
                    <button id="turn" type="button" aria-pressed="false">
                        {words.turn}
                    </button>
                </section>

                <section {...page("travel")}>
                    <h2>{words.travel}</h2>
                    <p>
                        {words.flown(
                            flights,
                            distanceKm.toLocaleString("en-US"),
                        )}
                    </p>
                    <div className="places" id="places">
                        {places.map(([name, , , , , label], i) => (
                            <button
                                key={name}
                                type="button"
                                id={`place-${i}`}
                                aria-pressed="false"
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </section>

                <section {...page("live")}>
                    <h2>{words.live}</h2>
                    <p>{words.seen(shows.length, since)}</p>
                    <Tickets shows={shows} words={words} />
                </section>

                <section {...page("raycast")}>
                    <h2>Raycast</h2>
                    <div className="win" id="win">
                        <div className="ask">
                            <input
                                id="ask"
                                type="text"
                                placeholder={words.search}
                                aria-label={words.searchLabel}
                                autoComplete="off"
                                autoCapitalize="off"
                                spellCheck={false}
                                enterKeyHint="go"
                            />
                            <small id="count" />
                        </div>
                        {/* engine.js fills the list as you search */}
                        <div className="list" id="cmds" />
                        <div className="foot">
                            <span id="kind" />
                            <a id="open" href={commands[0].href}>
                                <span id="verb">{commands[0].verb}</span>
                                <kbd>↵</kbd>
                            </a>
                            <button
                                id="more"
                                type="button"
                                aria-haspopup="true"
                                aria-expanded="false"
                                aria-controls="acts"
                            >
                                {words.actions}
                                <kbd>⌘</kbd>
                                <kbd>K</kbd>
                            </button>
                        </div>
                        <div id="acts" hidden>
                            <p>
                                <span id="subject" />
                                <small id="sort" />
                            </p>
                            <button type="button" data-a="0">
                                <span id="act0">{commands[0].verb}</span>
                                <kbd>↵</kbd>
                            </button>
                            <button type="button" data-a="1">
                                {words.copy}
                            </button>
                            <button type="button" data-a="2">
                                {words.shake}
                            </button>
                        </div>
                    </div>
                </section>

                <section {...page("writing")}>
                    <h2>{words.writing}</h2>
                    <ul className="rows">
                        {POSTS.map((post) => (
                            <li key={post.href.en}>
                                <div className="r">
                                    <small>{post.date[locale]}</small>
                                    <b>
                                        <a href={post.href[locale]}>
                                            {post.title[locale]}
                                        </a>
                                    </b>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            </main>
            <nav id="scenes" aria-label={words.scenes}>
                {HOME_SECTIONS.map((id) => (
                    <a
                        key={id}
                        href={homeSectionPath(id, locale)}
                        data-section={id}
                        aria-current={
                            id === initialSection ? "page" : undefined
                        }
                    >
                        {words.menu[id]}
                    </a>
                ))}
                <small>{words.hint}</small>
                <Link
                    className="lang"
                    href={homeSectionPath(here, other)}
                    hrefLang={LANG[other]}
                    lang={LANG[other]}
                    replace
                    scroll={false}
                >
                    {other === "zh" ? "中文" : "English"}
                </Link>
            </nav>
        </div>
    );
}
