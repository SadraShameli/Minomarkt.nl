'use client';

import { type ReactNode, useState } from 'react';

import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';

const CARD = 'rounded-corner-28 bg-primary-100 p-space-24';
const LINE = 'flex gap-space-24 border-b border-primary-200 py-space-16';
const FIELD = 'rounded-corner-12 border border-input px-space-16 py-space-10';

const [
    TITLE_BEAT,
    TEXT_BEAT,
    FIRST_CARD_BEAT,
    SECOND_CARD_BEAT,
    MARK_BEAT,
] = beatsOf([
    EntranceEffect.Title,
    EntranceEffect.Rise,
    EntranceEffect.Card,
    EntranceEffect.Card,
    EntranceEffect.Pop,
]);

const DISHES = [
    { name: 'Broodje kip', prices: ['€ 7,50', '€ 9,50'] },
    { name: 'Pizza margherita', prices: ['€ 9,00', '€ 12,00'] },
    { name: 'Lahmacun', prices: ['€ 6,00'] },
] as const;

const HOURS = [
    { day: 'Maandag', time: '12:00 tot 21:00' },
    { day: 'Dinsdag', time: '12:00 tot 21:00' },
    { day: 'Woensdag', time: 'Gesloten' },
] as const;

const TOPICS = ['Bezorgen', 'Afhalen', 'Betalen'] as const;

function Shown({
    children,
    effect,
}: {
    readonly children: ReactNode;
    readonly effect: EntranceEffect;
}) {
    return (
        <div className="flex flex-col gap-space-12">
            <h3 className="text-20 font-bold">{effect}</h3>
            {children}
        </div>
    );
}

function FirstScreen() {
    const [round, setRound] = useState(0);

    return (
        <div className="flex flex-col items-start gap-space-24">
            <button
                className="min-h-touch rounded-pill bg-primary-700 px-space-24 text-white"
                onClick={() => setRound((current) => current + 1)}
                type="button"
            >
                Speel het eerste scherm opnieuw
            </button>
            <div className="flex flex-col gap-space-24" key={round}>
                <SplitTitle
                    beat={TITLE_BEAT}
                    className="text-48 font-extrabold"
                    render={<h3 />}
                >
                    Vers van de grill in de binnenstad
                </SplitTitle>
                <Enter beat={TEXT_BEAT} effect="rise" render={<p />}>
                    Kies je gerecht en haal het warm bij ons op.
                </Enter>
                <div className="flex flex-wrap gap-space-24">
                    <Enter
                        beat={FIRST_CARD_BEAT}
                        className={CARD}
                        effect="card"
                    >
                        Broodjes
                    </Enter>
                    <Enter
                        beat={SECOND_CARD_BEAT}
                        className={CARD}
                        effect="card"
                    >
                        Pizza’s
                    </Enter>
                    <Enter beat={MARK_BEAT} className={CARD} effect="pop">
                        Halal
                    </Enter>
                </div>
            </div>
        </div>
    );
}

export function EntrancesExample() {
    return (
        <div className="flex flex-col gap-space-72">
            <FirstScreen />
            <Shown effect="title">
                <SplitTitle
                    className="text-48 font-extrabold"
                    render={<h4 />}
                >
                    Een lange titel die over meer dan een regel uit zijn regels
                    omhoog komt
                </SplitTitle>
            </Shown>
            <Shown effect="heading">
                <SplitTitle
                    className="text-28 font-bold"
                    effect="heading"
                    render={<h4 />}
                >
                    Kop in een artikel
                </SplitTitle>
            </Shown>
            <Shown effect="rise">
                <Enter effect="rise" render={<p />}>
                    Deze tekst komt dertig pixels omhoog.
                </Enter>
            </Shown>
            <Shown effect="lead">
                <Enter effect="lead" render={<p />}>
                    Een inleiding komt net zo binnen, met minder wachttijd.
                </Enter>
            </Shown>
            <Shown effect="text">
                <Enter effect="text" render={<p />}>
                    Een gewone alinea is snel klaar om te lezen.
                </Enter>
            </Shown>
            <Shown effect="card">
                <ul className="flex flex-wrap gap-space-24">
                    {TOPICS.map((topic) => (
                        <Enter
                            className={CARD}
                            effect="card"
                            key={topic}
                            render={<li />}
                        >
                            <a href="#entrances">{topic}</a>
                        </Enter>
                    ))}
                </ul>
            </Shown>
            <Shown effect="pop">
                <div className="flex gap-space-12">
                    {TOPICS.map((topic) => (
                        <Enter className={CARD} effect="pop" key={topic}>
                            {topic}
                        </Enter>
                    ))}
                </div>
            </Shown>
            <Shown effect="row">
                <ul>
                    {TOPICS.map((topic) => (
                        <Enter
                            className={LINE}
                            effect="row"
                            key={topic}
                            render={<li />}
                        >
                            <strong>{topic}</strong>
                            <span>Zo werkt het bij ons.</span>
                        </Enter>
                    ))}
                </ul>
            </Shown>
            <Shown effect="dish">
                <ul>
                    {DISHES.map(({ name, prices }) => (
                        <Enter
                            className={`${LINE} justify-between`}
                            effect="dish"
                            key={name}
                            render={<li />}
                        >
                            <span>{name}</span>
                            <div className="flex gap-space-12">
                                {prices.map((price) => (
                                    <p key={price}>{price}</p>
                                ))}
                            </div>
                        </Enter>
                    ))}
                </ul>
            </Shown>
            <Shown effect="table">
                <Enter effect="table" render={<table />}>
                    <tbody>
                        {HOURS.map(({ day, time }) => (
                            <tr key={day}>
                                <th className="pr-space-24 text-start">
                                    {day}
                                </th>
                                <td>{time}</td>
                            </tr>
                        ))}
                    </tbody>
                </Enter>
            </Shown>
            <Shown effect="form">
                <Enter
                    className={`${CARD} flex max-w-size-320 flex-col gap-space-12`}
                    effect="form"
                    render={<form />}
                >
                    <label htmlFor="example-name">Naam</label>
                    <input className={FIELD} id="example-name" type="text" />
                    <label htmlFor="example-question">Vraag</label>
                    <textarea className={FIELD} id="example-question" />
                    <button
                        className="min-h-touch rounded-pill bg-primary-700 text-white"
                        type="button"
                    >
                        Versturen
                    </button>
                </Enter>
            </Shown>
            <Shown effect="choice">
                <Enter
                    className={`${CARD} flex items-center gap-space-16`}
                    effect="choice"
                >
                    <span className="flex w-size-52 rounded-pill bg-primary-300 p-1">
                        <span
                            className="size-size-20 rounded-pill bg-white"
                            data-slot="switch-thumb"
                        />
                    </span>
                    Statistieken
                </Enter>
            </Shown>
            <Shown effect="contents">
                <Enter effect="contents" render={<aside />}>
                    <nav aria-label="Voorbeeld van een inhoud">
                        <ul>
                            {TOPICS.map((topic) => (
                                <li key={topic}>
                                    <a href="#entrances">{topic}</a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </Enter>
            </Shown>
            <Shown effect="topic">
                <Enter effect="topic" render={<p />}>
                    Een onderwerp komt van links.
                </Enter>
            </Shown>
            <Shown effect="fold">
                <Enter className={CARD} effect="fold">
                    <div className="flex gap-space-12" data-fold-words="">
                        <strong>Welkom</strong>
                        <span>10% korting op je eerste bestelling</span>
                    </div>
                    <ul>
                        {TOPICS.map((topic) => (
                            <Enter
                                className="flex items-center gap-space-10 before:size-1.5 before:rounded-pill before:bg-primary-700"
                                effect="item"
                                key={topic}
                                render={<li />}
                            >
                                {topic}
                            </Enter>
                        ))}
                    </ul>
                </Enter>
            </Shown>
            <Shown effect="unroll">
                <Enter className={CARD} effect="unroll">
                    Dit vlak wordt zichtbaar terwijl zijn foto opent.
                </Enter>
            </Shown>
            <Shown effect="map">
                <Enter
                    className={`${CARD} flex h-size-220 flex-col items-center justify-between`}
                    effect="map"
                >
                    <span
                        className="size-size-32 rounded-pill bg-primary-700"
                        data-map-pin=""
                    />
                    <a
                        className="rounded-pill bg-white px-space-24 py-space-10"
                        data-map-route=""
                        href="#entrances"
                    >
                        Route
                    </a>
                </Enter>
            </Shown>
        </div>
    );
}
