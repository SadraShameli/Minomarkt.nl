'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type PointerEvent, type ReactNode, useRef, useState } from 'react';

import { GlidingMarker } from '~/components/motion/gliding-marker';
import { Button } from '~/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { cn } from '~/lib/utils';

import { TableSeats } from './table-seats';

const ROUND = 360;
const HALF_ROUND = 180;
const SMALLEST_DRAG = 5;
const CARRIES_ON = 7;

export interface TableOffer {
    readonly content: ReactNode;
    readonly drawing: ReactNode;
    readonly hub: ReactNode;
    readonly key: string;
    readonly label: string;
}

interface Drag {
    angle: number;
    moved: number;
    speed: number;
    readonly x: number;
    readonly y: number;
}

function shortest(angle: number): number {
    return ((((angle + HALF_ROUND) % ROUND) + ROUND) % ROUND) - HALF_ROUND;
}

function angleAt({ clientX, clientY, currentTarget }: PointerEvent): number {
    const { height, left, top, width } = currentTarget.getBoundingClientRect();
    return (
        (Math.atan2(clientY - top - height / 2, clientX - left - width / 2) *
            HALF_ROUND) /
        Math.PI
    );
}

function useTable(count: number) {
    const table = useRef<HTMLDivElement>(null);
    const drag = useRef<Drag | null>(null);
    const turn = useRef(0);
    const [chosen, setChosen] = useState(0);
    const [hasTurned, setHasTurned] = useState(false);
    const step = ROUND / count;

    function turnTo(angle: number): void {
        setHasTurned(true);
        turn.current = angle;
        table.current?.style.setProperty('--turn', `${angle}deg`);
    }

    function choose(place: number, side = 0): void {
        const away = shortest(-place * step - turn.current);
        const isOtherWay = side !== 0 && Math.sign(away) === side;
        turnTo(turn.current + away - (isOtherWay ? side * ROUND : 0));
        setChosen(place);
    }

    function next(side: -1 | 1): void {
        choose((chosen + side + count) % count, side);
    }

    function settle(angle: number): void {
        const turned = Math.round(angle / step);
        turnTo(turned * step);
        setChosen(((-turned % count) + count) % count);
    }

    function grab(event: PointerEvent<HTMLDivElement>): void {
        if (event.button !== 0) {
            return;
        }
        drag.current = {
            angle: angleAt(event),
            moved: 0,
            speed: 0,
            x: event.clientX,
            y: event.clientY,
        };
    }

    function pull(event: PointerEvent<HTMLDivElement>): void {
        const held = drag.current;
        if (!held) {
            return;
        }
        const angle = angleAt(event);
        held.moved = Math.max(
            held.moved,
            Math.hypot(event.clientX - held.x, event.clientY - held.y),
        );
        if (held.moved >= SMALLEST_DRAG) {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.setPointerCapture(event.pointerId);
                event.currentTarget.dataset.held = '';
            }
            held.speed = shortest(angle - held.angle);
            turnTo(turn.current + held.speed);
        }
        held.angle = angle;
    }

    function letGo(event: PointerEvent<HTMLDivElement>): void {
        const held = drag.current;
        drag.current = null;
        delete event.currentTarget.dataset.held;
        if (!held) {
            return;
        }
        if (held.moved >= SMALLEST_DRAG) {
            settle(turn.current + held.speed * CARRIES_ON);
            return;
        }
        const seat =
            event.target instanceof Element &&
            event.target.closest<HTMLElement>('[data-seat]');
        if (seat) {
            choose(Number(seat.dataset.seat));
        }
    }

    return { choose, chosen, grab, hasTurned, letGo, next, pull, table };
}

export function OfferTable({
    children,
    offers,
}: {
    readonly children: ReactNode;
    readonly offers: readonly TableOffer[];
}) {
    const t = useTranslations('offers');
    const { choose, chosen, grab, hasTurned, letGo, next, pull, table } =
        useTable(offers.length);

    return (
        <Tabs
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] desktop:grid-cols-2 desktop:items-center desktop:gap-x-12"
            data-turned={hasTurned ? '' : undefined}
            onValueChange={(place: number) => choose(place)}
            value={chosen}
        >
            <div className="min-w-0">
                {children}
                <TabsList
                    aria-label={t('label')}
                    className="mt-4 grid grid-cols-2 gap-1.5 desktop:mt-7 min-[1181px]:flex min-[1181px]:flex-wrap"
                >
                    {offers.map(({ key, label }, place) => (
                        <TabsTrigger key={key} value={place}>
                            {place === chosen && (
                                <GlidingMarker
                                    className="inset-0 z-0 rounded-pill bg-primary-950"
                                    name="offers"
                                />
                            )}
                            <span className="relative">{label}</span>
                        </TabsTrigger>
                    ))}
                </TabsList>
                {offers.map(({ content, key }, place) => (
                    <TabsContent
                        className={cn(
                            'mt-5 [--enter-time:500ms] [--enter-wait:0ms] motion-safe:in-data-turned:animate-enter-fade desktop:mt-8 desktop:min-h-[330px]',
                            place !== chosen && 'hidden',
                        )}
                        keepMounted
                        key={key}
                        value={place}
                    >
                        {content}
                    </TabsContent>
                ))}
            </div>
            <div className="relative mt-6 w-full max-w-[430px] justify-self-center desktop:mt-0 desktop:max-w-[min(100%,780px,calc(100svh-200px))] desktop:justify-self-end">
                <div
                    aria-hidden
                    className="relative aspect-square cursor-grab touch-pan-y drop-shadow-[0_22px_26px] drop-shadow-primary-950/30 select-none [--table-start:-90deg] data-held:cursor-grabbing motion-safe:animate-table-spin motion-safe:not-data-held:transition-[--turn] motion-safe:not-data-held:duration-1000 motion-safe:not-data-held:ease-spring desktop:[--table-start:180deg] desktop:rtl:[--table-start:0deg]"
                    onPointerCancel={letGo}
                    onPointerDown={grab}
                    onPointerMove={pull}
                    onPointerUp={letGo}
                    ref={table}
                >
                    <TableSeats
                        chosen={chosen}
                        seats={offers.map(({ drawing }) => drawing)}
                    />
                    <span className="pointer-events-none absolute inset-[38.6%] grid place-content-center justify-items-center rounded-full bg-primary-950 text-center text-[clamp(12px,1.1vw,18px)] leading-none font-bold text-white">
                        {offers[chosen]?.hub}
                    </span>
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between [&>button]:pointer-events-auto">
                    <Button
                        aria-label={t('previous')}
                        onClick={() => next(-1)}
                        size="icon"
                        variant="dark"
                    >
                        <ArrowLeft className="rtl:-scale-x-100" />
                    </Button>
                    <Button
                        aria-label={t('next')}
                        onClick={() => next(1)}
                        size="icon"
                        variant="dark"
                    >
                        <ArrowRight className="rtl:-scale-x-100" />
                    </Button>
                </div>
            </div>
        </Tabs>
    );
}
