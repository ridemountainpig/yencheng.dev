"use client";

import { useEffect, useRef, useState } from "react";

import { drawTicket } from "./ticket-art";
import type { Words } from "./words";

export type Show = {
    year: string;
    /** In English, for the dots on the ticket, such as "25 Dec". */
    day: string;
    /** Such as "Friday 25 December 2026". */
    date: string;
    name: string;
    title: string;
    /** Venue, and the city where the venue's name leaves it out. */
    place: string;
};

interface TicketProps {
    show: Show;
    /** 1 is the first show. */
    number: number;
    words: Words;
}

function Ticket({ show, number, words }: TicketProps) {
    const button = useRef<HTMLButtonElement>(null);
    const press = useRef<[number, number]>([0, 0]);
    const [turned, setTurned] = useState(false);

    useEffect(() => {
        const el = button.current!;
        const [front, back] = el.querySelectorAll("canvas");
        const watch = new ResizeObserver(() => {
            drawTicket(front, back, show, number);
        });
        watch.observe(el);
        return () => watch.disconnect();
    }, [show, number]);

    return (
        <button
            ref={button}
            type="button"
            className="ticket"
            aria-pressed={turned}
            onPointerDown={(e) => {
                press.current = [e.clientX, e.clientY];
            }}
            onClick={(e) => {
                // A swipe that ends on the ticket turns the page, not the ticket. A key press has no position.
                const [x, y] = press.current;
                if (e.detail && Math.hypot(e.clientX - x, e.clientY - y) > 9)
                    return;
                setTurned(!turned);
            }}
        >
            <span className="card">
                <span className="side" aria-hidden={turned}>
                    <canvas aria-hidden="true" />
                    <span className="said">{show.date}</span>
                    <b>{show.name}</b>
                    <small>{show.place}</small>
                </span>
                <span className="side" aria-hidden={!turned}>
                    <canvas aria-hidden="true" />
                    <span className="said">{words.show(number)}</span>
                    <b>{show.title}</b>
                    <small>{show.date}</small>
                </span>
            </span>
        </button>
    );
}

export default function Tickets({
    shows,
    words,
}: {
    shows: Show[];
    words: Words;
}) {
    const list = useRef<HTMLUListElement>(null);
    const years = [...new Set(shows.map((show) => show.year))];
    const [year, setYear] = useState(years[0]);

    const top = (item: Element) =>
        item.getBoundingClientRect().top -
        list.current!.getBoundingClientRect().top;

    return (
        <>
            <div className="years" role="group" aria-label={words.years}>
                {years.map((y) => (
                    <button
                        key={y}
                        type="button"
                        aria-current={y === year || undefined}
                        onClick={() => {
                            const item = list.current!.querySelector(
                                `[data-year="${y}"]`,
                            )!;
                            list.current!.scrollBy({
                                top: top(item),
                                behavior: matchMedia(
                                    "(prefers-reduced-motion: reduce)",
                                ).matches
                                    ? "auto"
                                    : "smooth",
                            });
                        }}
                    >
                        {y}
                    </button>
                ))}
            </div>
            <ul
                id="shows"
                ref={list}
                tabIndex={0}
                aria-label={words.shows}
                onScroll={(e) => {
                    const el = e.currentTarget;
                    const items = [...el.children] as HTMLElement[];
                    // At the very end the oldest year counts, even if its tickets can't reach the top.
                    const first =
                        el.scrollTop + el.clientHeight > el.scrollHeight - 4
                            ? items.at(-1)
                            : items.find((item) => top(item) > -60);
                    if (first) setYear(first.dataset.year!);
                }}
            >
                {shows.map((show, i) => (
                    <li key={show.date + show.name} data-year={show.year}>
                        <Ticket
                            show={show}
                            number={shows.length - i}
                            words={words}
                        />
                    </li>
                ))}
            </ul>
        </>
    );
}
