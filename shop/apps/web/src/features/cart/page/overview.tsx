'use client';

import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import Link from 'next/link';
import { type ReactNode, useId } from 'react';

import { Icon, IconName } from '~/components/icons';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { orderingOffText } from '~/components/problem-text/checkout';
import { Button, buttonVariants } from '~/components/ui/button';
import { useVisitor } from '~/features/menu';
import { preorderDayText, startText } from '~/lib/dutch';
import { cn } from '~/lib/utils';

import { closedText } from '../refusal-text';
import { CHECKOUT_ADDRESS, WaitingLink } from '../waiting-link';
import { AmountLines } from './amount-lines';
import { CouponForm } from './coupon-form';
import { PointsSummary } from './points-summary';

const TO_CHECKOUT = 'Naar afrekenen';
const BUTTON = 'mt-space-22 w-full';

export interface OverviewProps {
    readonly cart: CartView;
    readonly contactAddress: string;
    readonly reopensAt: Moment | null;
    readonly showsPickupNote: boolean;
}

function Fact({
    children,
    icon,
}: {
    readonly children: ReactNode;
    readonly icon: IconName;
}) {
    return (
        <li className="flex gap-space-10 leading-[1.35]">
            <Icon
                className="mt-0.5 size-size-21 shrink-0 text-primary-300"
                name={icon}
            />
            <span>{children}</span>
        </li>
    );
}

function PickupFact({
    cart: { firstPickup, preorder },
    contactAddress,
}: Pick<OverviewProps, 'cart' | 'contactAddress'>) {
    if (preorder) {
        return (
            <Fact icon={IconName.Clock}>
                Afhalen op {preorderDayText(preorder.day)}
            </Fact>
        );
    }
    return (
        <Fact icon={IconName.Clock}>
            {firstPickup === null ? (
                <>
                    Geen tijden beschikbaar.{' '}
                    <Link className="font-bold" href={contactAddress}>
                        <span className="link-line">Neem contact op.</span>
                    </Link>
                </>
            ) : (
                `Eerstvolgende afhaaltijd: ${startText(firstPickup)}`
            )}
        </Fact>
    );
}

export function CheckoutButton({
    cart,
    className,
    reopensAt,
}: Pick<OverviewProps, 'cart' | 'reopensAt'> & {
    readonly className?: string;
}) {
    const { mayOrder } = useVisitor();
    const reasonId = useId();
    const reason = closedText(cart);

    if (!mayOrder) {
        return (
            <p className="mt-space-22 font-bold">
                {orderingOffText(reopensAt)}
            </p>
        );
    }
    return reason === null ? (
        <WaitingLink
            className={cn(buttonVariants(), className)}
            data-size="default"
            data-slot="button"
            data-variant="default"
            href={CHECKOUT_ADDRESS}
        >
            {TO_CHECKOUT}
        </WaitingLink>
    ) : (
        <>
            <Button
                aria-describedby={reasonId}
                className={className}
                disabled
            >
                {TO_CHECKOUT}
            </Button>
            <p className="mt-space-10 font-semibold" id={reasonId}>
                {reason}
            </p>
        </>
    );
}

export function Overview({
    cart,
    contactAddress,
    reopensAt,
    showsPickupNote,
}: OverviewProps) {
    const titleId = useId();

    return (
        <Enter
            aria-labelledby={titleId}
            className="min-w-0 rounded-[24px] bg-primary-950 px-4.5 pt-5.25 pb-5 text-white focus-on-dark desktop:rounded-[32px] desktop:px-9 desktop:pt-8 desktop:pb-9 narrow:px-7 narrow:pt-7 narrow:pb-7.5"
            effect={EntranceEffect.Card}
            render={<aside />}
        >
            <h2
                className="mb-space-20 text-[24px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[34px]"
                id={titleId}
            >
                Overzicht
            </h2>
            <AmountLines cart={cart} />
            <div data-bar-rival>
                <CheckoutButton
                    cart={cart}
                    className={BUTTON}
                    reopensAt={reopensAt}
                />
                <ul className="mt-space-20 grid gap-1.5">
                    <PickupFact cart={cart} contactAddress={contactAddress} />
                    {showsPickupNote && (
                        <Fact icon={IconName.Check}>
                            Geen servicekosten bij afhalen
                        </Fact>
                    )}
                </ul>
                <PointsSummary cart={cart} />
                <CouponForm cart={cart} />
            </div>
        </Enter>
    );
}
