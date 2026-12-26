'use client';

import { useState } from 'react';

import { DishPizza } from '~/components/drawings/dish-pizza';
import {
    GlidingNumber,
    Waiting,
    WaitingLook,
    WaitingPart,
    WaitingShape,
} from '~/components/page/waiting';
import { Button } from '~/components/ui/button';
import { Skeleton } from '~/components/ui/skeleton';

const ANSWER_MS = 1500;
const FAST_ANSWER_MS = 50;
const CARD = 'rounded-corner-28 bg-white p-space-24';

const AMOUNTS = [
    { dishes: '9', total: '€ 9,50' },
    { dishes: '12', total: '€ 1.109,50' },
] as const;

const DISHES = ['Broodje kip', 'Pizza margherita', 'Lahmacun'] as const;

export function WaitingExample() {
    const [isWaiting, setIsWaiting] = useState(false);
    const [round, setRound] = useState(0);
    const { dishes, total } = AMOUNTS[round % 2 === 0 ? 0 : 1];

    function wait(time: number): void {
        setIsWaiting(true);
        window.setTimeout(() => {
            setIsWaiting(false);
            setRound((current) => current + 1);
        }, time);
    }

    return (
        <div className="flex flex-col gap-space-32 rounded-corner-28 bg-primary-100 p-space-24">
            <div className="flex flex-wrap gap-space-12">
                <Button onClick={() => wait(ANSWER_MS)}>Laat wachten</Button>
                <Button
                    onClick={() => wait(FAST_ANSWER_MS)}
                    variant="secondary"
                >
                    Snel antwoord
                </Button>
                <Button
                    onClick={() => setIsWaiting(true)}
                    variant="secondary"
                >
                    Geen antwoord
                </Button>
            </div>
            <Waiting className={CARD} isWaiting={isWaiting}>
                <p className="text-19 font-bold">
                    Totaal{' '}
                    <WaitingPart>
                        <GlidingNumber>{total}</GlidingNumber>
                    </WaitingPart>{' '}
                    met btw
                </p>
                <p className="mt-space-12">
                    In je mandje:{' '}
                    <WaitingPart
                        className="min-w-[1.6em] rounded-pill bg-primary-700 text-center font-bold text-white"
                        shape={WaitingShape.Dots}
                    >
                        {dishes}
                    </WaitingPart>
                </p>
            </Waiting>
            <Waiting
                className={`${CARD} flex items-center gap-space-24`}
                isWaiting={isWaiting}
            >
                <WaitingPart
                    className="block rounded-corner-20"
                    shape={WaitingShape.Box}
                >
                    <DishPizza className="size-size-120" />
                </WaitingPart>
                <div className="flex flex-col items-start gap-space-12">
                    <p>
                        <WaitingPart>
                            Pizza met tomaat, kaas en verse basilicum uit onze
                            eigen oven.
                        </WaitingPart>
                    </p>
                    <WaitingPart
                        className="font-bold"
                        shape={WaitingShape.Gone}
                    >
                        Nieuw
                    </WaitingPart>
                    <WaitingPart
                        render={<Button />}
                        shape={WaitingShape.Box}
                    >
                        Bestellen
                    </WaitingPart>
                </div>
            </Waiting>
            <Waiting
                className={`${CARD} grid gap-space-12`}
                isWaiting={isWaiting}
                look={WaitingLook.Contents}
                render={<ul />}
            >
                {DISHES.map((dish) => (
                    <li key={dish}>{dish}</li>
                ))}
            </Waiting>
            <Waiting
                className={`${CARD} grid gap-space-12`}
                isWaiting={isWaiting}
            >
                {DISHES.map((dish) =>
                    isWaiting ? (
                        <Skeleton className="h-size-28" key={dish} />
                    ) : (
                        <p className="h-size-28" key={dish}>
                            {dish}
                        </p>
                    ),
                )}
            </Waiting>
        </div>
    );
}
