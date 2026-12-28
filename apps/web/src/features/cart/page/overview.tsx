'use client';

import { dayWithoutYearText } from '@minomarkt/shared/format';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { Check, Clock, type LucideIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useId } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ButtonLink } from '~/components/page/button-link';
import { orderingOffText } from '~/components/problem-text/checkout';
import { useShopWords } from '~/components/problem-text/shop-words';
import { Button } from '~/components/ui/button';
import { closedText } from '~/features/cart/cart-texts';
import { isNewCart } from '~/features/cart/new-lines';
import { WaitingLink } from '~/features/cart/waiting-link';
import { useVisitor } from '~/features/menu';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';

import { AmountLines } from './amount-lines';
import { CouponForm } from './coupon-form';
import { GuestPoints, MemberPoints } from './points-summary';

const BUTTON = 'mt-space-18-22 w-full';

export interface OverviewProps {
    readonly cart: CartView;
    readonly contactAddress: string;
    readonly reopensAt: Moment | null;
    readonly showsPickupNote: boolean;
}

function Fact({
    children,
    icon: Icon,
}: {
    readonly children: ReactNode;
    readonly icon: LucideIcon;
}) {
    return (
        <li className="flex gap-space-9-10 leading-[1.35]">
            <Icon className="mt-0.5 size-size-18-21 shrink-0 text-primary-300" />
            <span>{children}</span>
        </li>
    );
}

function PickupFact({
    cart,
    contactAddress,
}: Pick<OverviewProps, 'cart' | 'contactAddress'>) {
    const { firstPickup, preorder } = cart;
    const t = useTranslations('cart');
    const locale = useLocale();

    if (isNewCart(cart)) {
        return <Fact icon={Clock}>&nbsp;</Fact>;
    }
    if (preorder) {
        return (
            <Fact icon={Clock}>
                {t('line.pickupOn', {
                    day: dayWithoutYearText(preorder.day, locale),
                })}
            </Fact>
        );
    }
    return (
        <Fact icon={Clock}>
            {firstPickup === null
                ? t.rich('overview.noTimes', {
                      link: (words) => (
                          <Link className="font-bold" href={contactAddress}>
                              <span className="link-line">{words}</span>
                          </Link>
                      ),
                  })
                : t('overview.firstPickup', {
                      day: dayWithoutYearText(firstPickup.day, locale),
                      time: firstPickup.start,
                  })}
        </Fact>
    );
}

function CheckoutButton({
    cart,
    className,
    reopensAt,
}: Pick<OverviewProps, 'cart' | 'reopensAt'> & {
    readonly className?: string;
}) {
    const t = useTranslations('cart.overview');
    const words = useShopWords();
    const { mayOrder } = useVisitor();
    const reasonId = useId();

    if (!mayOrder) {
        return (
            <p className="mt-space-18-22 font-bold">
                {orderingOffText(reopensAt, words)}
            </p>
        );
    }
    const reason = closedText(cart, words);
    return reason === null ? (
        <ButtonLink
            as={WaitingLink}
            className={className}
            href={routes.checkout.index}
        >
            {t('checkOut')}
        </ButtonLink>
    ) : (
        <>
            <Button aria-describedby={reasonId} className={className} disabled>
                {t('checkOut')}
            </Button>
            <p className="mt-space-9-10 font-semibold" id={reasonId}>
                {reason}
            </p>
        </>
    );
}

export function Overview({
    beat,
    cart,
    contactAddress,
    reopensAt,
    showsPickupNote,
}: OverviewProps & { readonly beat: number }) {
    const t = useTranslations('cart.overview');
    const titleId = useId();

    return (
        <Enter
            aria-labelledby={titleId}
            beat={beat}
            className="min-w-0 rounded-[24px] bg-primary-950 px-4.5 pt-5.25 pb-5 text-white focus-on-dark desktop:rounded-[32px] desktop:px-9 desktop:pt-8 desktop:pb-9 narrow:px-7 narrow:pt-7 narrow:pb-7.5"
            effect={EntranceEffect.Card}
            render={<aside />}
        >
            <h2
                className="mb-space-16-20 text-[24px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[34px]"
                id={titleId}
            >
                {t('title')}
            </h2>
            <AmountLines cart={cart} />
            <div data-bar-rival>
                <MemberPoints cart={cart} />
                <CouponForm cart={cart} />
                <ul className="mt-space-16-20 grid gap-1.5">
                    <PickupFact cart={cart} contactAddress={contactAddress} />
                    {showsPickupNote && (
                        <Fact icon={Check}>{t('noServiceCosts')}</Fact>
                    )}
                </ul>
                <CheckoutButton
                    cart={cart}
                    className={BUTTON}
                    reopensAt={reopensAt}
                />
                <GuestPoints cart={cart} />
            </div>
        </Enter>
    );
}
