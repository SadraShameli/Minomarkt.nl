'use client';

import type { CartView } from '@minomarkt/shared/shapes/cart';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { CartSubject } from '@minomarkt/shared/values/order';
import { Calendar, ExclamationMark } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { BareInfo } from '~/components/icons';
import { ButtonLink } from '~/components/page/button-link';
import { removedCouponText, shownCode } from '~/components/problem-text/cart';
import {
    Alert,
    AlertAction,
    AlertContent,
    AlertTitle,
} from '~/components/ui/alert';
import { orderUntilText, preorderTitle } from '~/features/menu';
import { unbroken } from '~/lib/unbroken';

const WIDE = 'w-auto max-w-none';
const POINTS_CHANGED =
    'Je Mino Punten-saldo is gewijzigd. Controleer je korting.';

function changeText({
    name,
    problem,
    subject,
}: CartView['changes'][number]): string {
    return subject === CartSubject.Points
        ? POINTS_CHANGED
        : removedCouponText(shownCode(name), problem);
}

function useChangesSinceLastTime(
    changes: CartView['changes'],
    toldCoupons: readonly string[],
): string[] {
    const [lostBefore] = useState(() =>
        changes
            .filter(
                ({ name, subject }) =>
                    subject === CartSubject.Coupon &&
                    !toldCoupons.includes(name),
            )
            .map(({ name }) => name),
    );
    const shown = changes.filter(({ name, subject }) =>
        subject === CartSubject.Coupon
            ? lostBefore.includes(name)
            : subject === CartSubject.Points,
    );
    return [...new Set(shown.map(changeText))];
}

export function CartNotices({
    cart,
    toldCoupons,
}: {
    readonly cart: Pick<CartView, 'changes' | 'openOrder' | 'preorder'>;
    readonly toldCoupons: readonly string[];
}) {
    const t = useTranslations('common');
    const locale = useLocale();
    const { openOrder, preorder } = cart;
    const changes = useChangesSinceLastTime(cart.changes, toldCoupons);

    if (!openOrder && !preorder && changes.length === 0) {
        return null;
    }

    const ordered = {
        availability: DishAvailability.PreorderOpen,
        preorder,
    };

    return (
        <div className="mb-space-16-20 grid gap-space-11-12">
            {openOrder && (
                <Alert className={WIDE} variant="info">
                    <BareInfo />
                    <AlertContent>
                        <AlertTitle>
                            Je hebt deze bestelling nog niet betaald.
                        </AlertTitle>
                        <AlertAction>
                            <ButtonLink
                                as="a"
                                className="bg-primary-700 hover:bg-primary-800"
                                href={openOrder.address}
                                size="sm"
                            >
                                Verder met betalen
                            </ButtonLink>
                        </AlertAction>
                    </AlertContent>
                </Alert>
            )}
            {preorder && (
                <Alert className={WIDE} variant="info">
                    <Calendar />
                    <AlertContent className="gap-0">
                        <strong className="text-18-20 leading-[1.25] font-extrabold">
                            {unbroken(preorderTitle(ordered, t, locale) ?? '')}
                        </strong>
                        {unbroken(orderUntilText(ordered, t, locale) ?? '')}
                    </AlertContent>
                </Alert>
            )}
            {changes.length > 0 && (
                <Alert className={WIDE} variant="info">
                    <ExclamationMark />
                    <AlertContent>
                        {changes.map((text) => (
                            <p key={text}>{unbroken(text)}</p>
                        ))}
                    </AlertContent>
                </Alert>
            )}
        </div>
    );
}
