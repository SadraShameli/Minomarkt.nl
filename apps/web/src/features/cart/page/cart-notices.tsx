'use client';

import type { CartView } from '@minomarkt/shared/shapes/cart';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { CartSubject } from '@minomarkt/shared/values/order';
import { Calendar, ExclamationMark } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { BareInfo } from '~/components/icons';
import { ButtonLink } from '~/components/page/button-link';
import { removedCouponText, shownCode } from '~/components/problem-text/cart';
import {
    type ShopWords,
    useShopWords,
} from '~/components/problem-text/shop-words';
import {
    Alert,
    AlertAction,
    AlertContent,
    AlertTitle,
} from '~/components/ui/alert';
import { orderUntilText, preorderTitle } from '~/features/menu';
import { unbroken } from '~/lib/unbroken';

const WIDE = 'w-auto max-w-none';

function changeText(
    { name, problem, subject }: CartView['changes'][number],
    words: ShopWords,
    pointsText: string,
): string {
    return subject === CartSubject.Points
        ? pointsText
        : removedCouponText(shownCode(name), problem, words);
}

function useChangesSinceLastTime(
    changes: CartView['changes'],
    toldCoupons: readonly string[],
): CartView['changes'] {
    const [lostBefore] = useState(() =>
        changes
            .filter(
                ({ name, subject }) =>
                    subject === CartSubject.Coupon &&
                    !toldCoupons.includes(name),
            )
            .map(({ name }) => name),
    );
    return changes.filter(({ name, subject }) =>
        subject === CartSubject.Coupon
            ? lostBefore.includes(name)
            : subject === CartSubject.Points,
    );
}

export function CartNotices({
    cart,
    toldCoupons,
}: {
    readonly cart: Pick<CartView, 'changes' | 'openOrder' | 'preorder'>;
    readonly toldCoupons: readonly string[];
}) {
    const t = useTranslations('cart.notices');
    const words = useShopWords();
    const { common, locale } = words;
    const { openOrder, preorder } = cart;
    const shownChanges = useChangesSinceLastTime(cart.changes, toldCoupons);
    const changes = [
        ...new Set(
            shownChanges.map((change) =>
                changeText(change, words, t('points')),
            ),
        ),
    ];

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
                            {t('unpaid')}
                        </AlertTitle>
                        <AlertAction>
                            <ButtonLink
                                as="a"
                                className="bg-primary-700 hover:bg-primary-800"
                                href={openOrder.address}
                                size="sm"
                            >
                                {common('cart.unpaid.pay')}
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
                            {unbroken(
                                preorderTitle(ordered, common, locale) ?? '',
                            )}
                        </strong>
                        {unbroken(
                            orderUntilText(ordered, common, locale) ?? '',
                        )}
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
