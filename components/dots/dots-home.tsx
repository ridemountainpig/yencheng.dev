"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { JOBS, POSTS, PROJECTS, type Command } from "@/components/dots/content";
import Tickets, { type Show } from "@/components/dots/tickets";
import type { Place } from "@/components/dots/travel-places";
import {
    HOME_SECTION_LABELS,
    HOME_SECTIONS,
    homeSectionPath,
    type HomeSection,
} from "@/lib/home-sections";
import "./dots.css";

interface DotsHomeProps {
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

/** Country names too long for the label over a single place. */
const SHORT: Record<string, string> = { "United Arab Emirates": "UAE" };

/**
 * The words are plain HTML; engine.js draws the dots on the canvas and shows
 * one section at a time. It owns the hidden attributes and the headings'
 * letters after the first render, so nothing here re-renders on navigation.
 */
export default function DotsHome({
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
    const countries = [...new Set(places.map((place) => place[4]))].map(
        (country) =>
            [country, places.filter((place) => place[4] === country)] as const,
    );

    useEffect(() => {
        let stop: (() => void) | undefined;
        let left = false;
        import("./engine").then(({ startDots }) => {
            if (left || !root.current) return;
            stop = startDots(root.current, {
                places,
                commands,
                sections: HOME_SECTIONS,
                initial: section.current,
                crowd: "/dots/crowd.webp",
                onSection: (next: HomeSection) => {
                    section.current = next;
                    const path = homeSectionPath(next);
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
    }, [places, commands, titles]);

    // Next answers replaceState by putting the route's own title back, so set
    // it again once the new pathname is in.
    useEffect(() => {
        document.title = titles[section.current];
    }, [pathname, titles]);

    const page = (id: HomeSection) => ({ id, hidden: id !== initialSection });

    return (
        <div className="dots" ref={root}>
            <canvas id="c" aria-hidden="true" />
            <main>
                <section {...page("home")}>
                    <h1>
                        <span>Yen</span>
                        <span>Cheng</span>
                        <span>Lin</span>
                    </h1>
                    <p>
                        I’m a full-stack developer in Taichung, Taiwan, and a
                        Raycast Ambassador. I build web apps and extensions in
                        the open, coffee in hand.
                    </p>
                    <p>
                        Online I’m ridemountainpig, and yes, that’s me on the
                        boar.{" "}
                        <span className="tip">
                            Tap the right side for the next page, the left to go
                            back.
                        </span>
                    </p>
                    <div className="links">
                        <a href="https://github.com/ridemountainpig">GitHub</a>
                        <a href="https://x.com/ridemountainpig">X</a>
                        <a href="https://www.linkedin.com/in/iamyencheng/">
                            LinkedIn
                        </a>
                        <Link href="/photo">Photos</Link>
                        <Link href="/instagram">Instagram</Link>
                    </div>
                </section>

                <section {...page("about")}>
                    <h2>About</h2>
                    <h3>Experience</h3>
                    <ul className="rows" id="jobs">
                        {JOBS.map((job) => (
                            <li key={job.company}>
                                <div className="r">
                                    <small>{job.dates}</small>
                                    <span>
                                        <b>
                                            <a href={job.href}>{job.company}</a>
                                        </b>{" "}
                                        {job.role}
                                        {job.about && <em>{job.about}</em>}
                                    </span>
                                </div>
                            </li>
                        ))}
                    </ul>
                    <h3>Education</h3>
                    <ul className="rows">
                        <li>
                            <div className="r">
                                <small>Sep 2024 – Jul 2026</small>
                                <span>
                                    <b>Feng Chia University</b>{" "}
                                    <i>M.S. in Computer Science</i>
                                </span>
                            </div>
                        </li>
                    </ul>
                    <div className="links">
                        <a href="https://resume.yencheng.dev/">
                            Read my full resume
                        </a>
                    </div>
                </section>

                <section {...page("portfolio")}>
                    <h2>Work</h2>
                    <ul className="rows">
                        {PROJECTS.map((project) => (
                            <li key={project.name}>
                                <div className="r">
                                    <b>
                                        <a href={project.href}>
                                            {project.name}
                                        </a>
                                    </b>
                                    <small>{project.about}</small>
                                </div>
                            </li>
                        ))}
                        <li className="more">
                            <a href="https://github.com/ridemountainpig">
                                More on GitHub
                            </a>
                        </li>
                    </ul>
                    <button id="turn" type="button" aria-pressed="false">
                        Turn my laptop around
                    </button>
                </section>

                <section {...page("travel")}>
                    <h2>Travel</h2>
                    <p>
                        {flights} flights and{" "}
                        {distanceKm.toLocaleString("en-US")} km so far. Pick a
                        place to see its landmark rise, or drag the globe.
                    </p>
                    <div className="places" id="places">
                        {countries.map(([country, group]) => (
                            <div
                                key={country}
                                role="group"
                                aria-label={country}
                            >
                                <small aria-hidden="true">
                                    {country === group[0][0]
                                        ? ""
                                        : (SHORT[country] ?? country)}
                                </small>
                                {group.map((place) => (
                                    <button
                                        key={place[0]}
                                        type="button"
                                        id={`place-${places.indexOf(place)}`}
                                        aria-pressed="false"
                                    >
                                        {place[0]}
                                    </button>
                                ))}
                            </div>
                        ))}
                    </div>
                </section>

                <section {...page("live")}>
                    <h2>Live shows</h2>
                    <p>
                        {shows.length} shows since {since}. Tap a ticket to turn
                        it over.
                    </p>
                    <Tickets shows={shows} />
                </section>

                <section {...page("raycast")}>
                    <h2>Raycast</h2>
                    <div className="win" id="win">
                        <div className="ask">
                            <input
                                id="ask"
                                type="text"
                                placeholder="Search, or type anything"
                                aria-label="Search my Raycast extensions, or type anything to see it in dots"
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
                                Actions<kbd>⌘</kbd>
                                <kbd>K</kbd>
                            </button>
                        </div>
                        <div id="acts" hidden>
                            <button type="button" data-a="0">
                                <span id="act0">{commands[0].verb}</span>
                                <kbd>↵</kbd>
                            </button>
                            <button type="button" data-a="1">
                                Copy link
                            </button>
                            <button type="button" data-a="2">
                                Shake the dots
                            </button>
                        </div>
                    </div>
                </section>

                <section {...page("writing")}>
                    <h2>Writing</h2>
                    <ul className="rows">
                        {POSTS.map((post) => (
                            <li key={post.href}>
                                <div className="r">
                                    <small>{post.date}</small>
                                    <b>
                                        <a href={post.href}>{post.title}</a>
                                    </b>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            </main>
            <nav id="scenes" aria-label="Scenes">
                {HOME_SECTIONS.map((id) => (
                    <a
                        key={id}
                        href={homeSectionPath(id)}
                        data-section={id}
                        aria-current={
                            id === initialSection ? "page" : undefined
                        }
                    >
                        {HOME_SECTION_LABELS[id]}
                    </a>
                ))}
                <small>
                    Click the right side for the next page, the left to go back.
                </small>
            </nav>
        </div>
    );
}
