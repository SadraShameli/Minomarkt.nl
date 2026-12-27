'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { useRef, useState } from 'react';

import { ArrowLink } from '~/components/page/arrow-link';
import { Waiting, WaitingPart } from '~/components/page/waiting';
import { Button } from '~/components/ui/button';
import { Progress } from '~/components/ui/progress';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { useCart } from '~/features/cart/cart-provider';
import { WishKind } from '~/features/cart/cart-wishes';
import { holdPress } from '~/lib/press-guard';
import { unbroken } from '~/lib/unbroken';

type Points = NonNullable<CartView['points']>;

function pointsText(points: number): string {
    return `${points} Mino ${points === 1 ? 'Punt' : 'Punten'}`;
}

function Changing({ children }: { readonly children: string }) {
    return <WaitingPart>{unbroken(children)}</WaitingPart>;
}

function Earns({ earned, earnedCents }: Points) {
    return (
        <>
            <Changing>{String(earned)}</Changing> Mino{' '}
            {earned === 1 ? 'Punt' : 'Punten'} (
            <Changing>{amountText(earnedCents)}</Changing>)
        </>
    );
}

function Guest({ points }: { readonly points: Points }) {
    return (
        <>
            <p>
                {points.earned > 0 ? (
                    <>
                        Met een account spaar je <Earns {...points} /> met deze
                        bestelling.
                    </>
                ) : (
                    'Met een account spaar je Mino Punten bij elke bestelling.'
                )}
            </p>
            <ArrowLink
                className="relative mt-space-11-12 min-h-0 text-16-17 after:absolute after:inset-x-0 after:-inset-y-3 max-[379px]:text-[15px]"
                link={{
                    title: 'Inloggen of account aanmaken',
                    url: accountAddress(AccountSection.Overview),
                }}
            />
        </>
    );
}

function Member({
    onSpend,
    points,
}: {
    readonly onSpend: () => void;
    readonly points: Points;
}) {
    const {
        balance,
        earned,
        needed,
        neededForCents,
        spendable,
        spendableCents,
        spent,
    } = points;
    const goal = Math.max(0, balance) + needed;

    return (
        <>
            {earned > 0 && (
                <p>
                    Met deze bestelling spaar je <Earns {...points} />.
                </p>
            )}
            {needed > 0 && spent === 0 && (
                <>
                    <Progress
                        aria-label="Voortgang naar je Mino Punten-korting"
                        className="mt-space-11-12 mb-2"
                        getAriaValueText={() => `${balance} van ${goal} punten`}
                        max={goal}
                        value={Math.max(0, balance)}
                    />
                    <p>
                        Nog <Changing>{String(needed)}</Changing>{' '}
                        {needed === 1 ? 'punt' : 'punten'} tot{' '}
                        <Changing>{amountText(neededForCents)}</Changing>{' '}
                        korting
                    </p>
                </>
            )}
            {spendable > 0 && spent === 0 && (
                <div className="not-first:mt-1.5">
                    <p>
                        Je hebt {pointsText(balance)}. Wissel{' '}
                        {balance === 1 ? 'het' : 'ze'} in voor{' '}
                        <Changing>{amountText(spendableCents)}</Changing>{' '}
                        korting.
                    </p>
                    <Button
                        className="mt-space-11-12"
                        onClick={onSpend}
                        size="sm"
                        variant="outline"
                    >
                        Punten inwisselen
                    </Button>
                </div>
            )}
        </>
    );
}

function hasText({
    earned,
    needed,
    signedIn,
    spendable,
    spent,
}: Points): boolean {
    return (
        !signedIn ||
        earned > 0 ||
        (spent === 0 && (needed > 0 || spendable > 0))
    );
}

export function PointsSummary({
    cart: { points },
}: {
    readonly cart: Pick<CartView, 'points'>;
}) {
    const { isWaiting, store } = useCart();
    const [isSending, setIsSending] = useState(false);
    const box = useRef<HTMLDivElement>(null);

    if (points === null || !hasText(points)) {
        return null;
    }

    async function spend(spendable: number): Promise<void> {
        const release = holdPress();
        setIsSending(true);
        const answer = await store.change({
            kind: WishKind.SetPoints,
            points: spendable,
        });
        setIsSending(false);
        release();
        if (!isProblem(answer)) {
            box.current?.focus({ preventScroll: true });
        }
    }

    return (
        <Waiting
            className="mt-space-16-20 rounded-corner-19-22 bg-primary-900 px-space-16-20 py-space-16-18 text-16-17 leading-[1.4] text-white tabular-nums"
            isWaiting={isWaiting}
            ref={box}
            tabIndex={-1}
        >
            {points.signedIn ? (
                <Member
                    onSpend={() => {
                        if (!isSending) {
                            void spend(points.spendable);
                        }
                    }}
                    points={points}
                />
            ) : (
                <Guest points={points} />
            )}
        </Waiting>
    );
}
