'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { type ReactNode, useRef, useState } from 'react';

import { ArrowLink } from '~/components/page/arrow-link';
import { Waiting, WaitingPart } from '~/components/page/waiting';
import { Button } from '~/components/ui/button';
import { Progress } from '~/components/ui/progress';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { holdPress } from '~/lib/press-guard';
import { unbroken } from '~/lib/unbroken';

import { useCart } from '../cart-provider';
import { WishKind } from '../cart-wishes';

type Points = NonNullable<CartView['points']>;

function pointsText(points: number): string {
    return `${points} Mino ${points === 1 ? 'Punt' : 'Punten'}`;
}

function memberEarnsText({ earned, earnedCents }: Points): string {
    return `Met deze bestelling spaar je ${pointsText(earned)} (${amountText(earnedCents)}).`;
}

function guestEarnsText({ earned, earnedCents }: Points): string {
    return earned > 0
        ? `Met een account spaar je ${pointsText(earned)} (${amountText(earnedCents)}) met deze bestelling.`
        : 'Met een account spaar je Mino Punten bij elke bestelling.';
}

function neededText({ needed, neededForCents }: Points): string {
    return `Nog ${needed} ${needed === 1 ? 'punt' : 'punten'} tot ${amountText(neededForCents)} korting`;
}

function spendText({ balance, spendableCents }: Points): string {
    return `Je hebt ${pointsText(balance)}. Wissel ${balance === 1 ? 'het' : 'ze'} in voor ${amountText(spendableCents)} korting.`;
}

function Text({ children }: { readonly children: ReactNode }) {
    return (
        <p>
            <WaitingPart>{children}</WaitingPart>
        </p>
    );
}

function Guest({ points }: { readonly points: Points }) {
    return (
        <>
            <Text>{unbroken(guestEarnsText(points))}</Text>
            <ArrowLink
                className="relative mt-space-12 min-h-0 text-17 after:absolute after:inset-x-0 after:-inset-y-3 max-[379px]:text-[15px]"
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
    const { balance, earned, needed, spendable, spent } = points;
    const goal = Math.max(0, balance) + needed;

    return (
        <>
            {earned > 0 && <Text>{unbroken(memberEarnsText(points))}</Text>}
            {needed > 0 && spent === 0 && (
                <>
                    <Progress
                        aria-label="Voortgang naar je Mino Punten-korting"
                        className="mt-space-12 mb-2"
                        getAriaValueText={() =>
                            `${balance} van ${goal} punten`
                        }
                        max={goal}
                        value={Math.max(0, balance)}
                    />
                    <Text>{unbroken(neededText(points))}</Text>
                </>
            )}
            {spendable > 0 && spent === 0 && (
                <div className="not-first:mt-1.5">
                    <Text>{unbroken(spendText(points))}</Text>
                    <Button
                        className="mt-space-12"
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
            className="mt-space-20 rounded-corner-22 bg-primary-900 px-space-20 py-space-18 text-17 leading-[1.4] text-white tabular-nums"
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
