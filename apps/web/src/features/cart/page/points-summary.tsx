'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useRef, useState } from 'react';

import { ArrowLink } from '~/components/page/arrow-link';
import { Waiting, WaitingPart } from '~/components/page/waiting';
import { Button } from '~/components/ui/button';
import { Progress } from '~/components/ui/progress';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { useCart } from '~/features/cart/cart-provider';
import { WishKind } from '~/features/cart/wish-kind';
import { holdPress } from '~/lib/press-guard';

type Points = NonNullable<CartView['points']>;

function changing(words: ReactNode) {
    return <WaitingPart>{words}</WaitingPart>;
}

function useEarned(name: 'guestEarns' | 'memberEarns', points: Points) {
    const t = useTranslations('cart.points');
    const locale = useLocale();
    const { earned, earnedCents } = points;

    return t.rich(name, {
        amount: amountText(earnedCents, { locale }),
        earned,
        points: changing,
        sum: changing,
    });
}

function Member({
    onSpend,
    points,
}: {
    readonly onSpend: () => void;
    readonly points: Points;
}) {
    const t = useTranslations('cart.points');
    const locale = useLocale();
    const earns = useEarned('memberEarns', points);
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
            {earned > 0 && <p>{earns}</p>}
            {needed > 0 && spent === 0 && (
                <>
                    <Progress
                        aria-label={t('progress')}
                        className="mt-space-11-12 mb-2"
                        getAriaValueText={() =>
                            t('progressValue', { balance, goal })
                        }
                        max={goal}
                        value={Math.max(0, balance)}
                    />
                    <p>
                        {t.rich('needed', {
                            amount: amountText(neededForCents, { locale }),
                            needed,
                            points: changing,
                            sum: changing,
                        })}
                    </p>
                </>
            )}
            {spendable > 0 && spent === 0 && (
                <div className="not-first:mt-1.5">
                    <p>
                        {t.rich('spendable', {
                            amount: amountText(spendableCents, { locale }),
                            balance,
                            sum: changing,
                        })}
                    </p>
                    <Button
                        className="mt-space-11-12"
                        onClick={onSpend}
                        size="sm"
                        variant="outline"
                    >
                        {t('spend')}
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
        signedIn &&
        (earned > 0 || (spent === 0 && (needed > 0 || spendable > 0)))
    );
}

interface PointsProps {
    readonly cart: Pick<CartView, 'points'>;
}

function AccountOffer({ points }: { readonly points: Points }) {
    const t = useTranslations('cart.points');
    const { isWaiting } = useCart();
    const earns = useEarned('guestEarns', points);

    return (
        <Waiting
            className="mt-space-16-20 text-16-17 leading-[1.4] tabular-nums"
            isWaiting={isWaiting}
        >
            <p>{points.earned > 0 ? earns : t('guest')}</p>
            <ArrowLink
                className="relative mt-1 min-h-0 text-16-17 after:absolute after:inset-x-0 after:-inset-y-3 max-[379px]:text-[15px]"
                link={{
                    title: t('signIn'),
                    url: accountAddress(AccountSection.Overview),
                }}
            />
        </Waiting>
    );
}

export function GuestPoints({ cart: { points } }: PointsProps) {
    return points === null || points.signedIn ? null : (
        <AccountOffer points={points} />
    );
}

export function MemberPoints({ cart: { points } }: PointsProps) {
    const { isWaiting, cartClient } = useCart();
    const [isSending, setIsSending] = useState(false);
    const box = useRef<HTMLDivElement>(null);

    if (points === null || !hasText(points)) {
        return null;
    }

    async function spend(spendable: number): Promise<void> {
        const release = holdPress();
        setIsSending(true);
        const answer = await cartClient.change({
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
            <Member
                onSpend={() => {
                    if (!isSending) {
                        void spend(points.spendable);
                    }
                }}
                points={points}
            />
        </Waiting>
    );
}
