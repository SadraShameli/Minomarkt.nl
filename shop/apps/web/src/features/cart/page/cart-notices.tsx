'use client';

import type { CartView } from '@minomarkt/shared/shapes/cart';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { CartSubject } from '@minomarkt/shared/values/order';
import { useState } from 'react';

import { Icon, IconName } from '~/components/icons';
import { ButtonLink } from '~/components/page/button-link';
import {
    removedCouponText,
    shownCode,
} from '~/components/problem-text/cart';
import {
    Alert,
    AlertAction,
    AlertContent,
    AlertTitle,
} from '~/components/ui/alert';
import { orderUntilText, preorderTitle } from '~/features/menu';
import { unbroken } from '~/lib/unbroken';

import { refusalText } from '../refusal-text';

const WIDE = 'w-auto max-w-none';
const POINTS_CHANGED =
    'Je Mino Punten-saldo is gewijzigd. Controleer je korting.';

function changeText({
    name,
    problem,
    subject,
}: CartView['changes'][number]): string {
    switch (subject) {
        case CartSubject.Coupon:
            return removedCouponText(shownCode(name), problem);
        case CartSubject.Points:
            return POINTS_CHANGED;
        case CartSubject.Package:
            return `${name}: ${refusalText(problem)}`;
        default:
            return refusalText(problem);
    }
}

function useChangesSinceLastTime({
    changes,
}: Pick<CartView, 'changes'>): string[] {
    const [lostBefore] = useState(() =>
        changes
            .filter(({ subject }) => subject === CartSubject.Coupon)
            .map(({ name }) => name),
    );
    const shown = changes.filter(({ name, subject }) =>
        subject === CartSubject.Coupon
            ? lostBefore.includes(name)
            : subject !== CartSubject.Choice,
    );
    return [...new Set(shown.map(changeText))];
}

export function CartNotices({
    cart,
}: {
    readonly cart: Pick<CartView, 'changes' | 'openOrder' | 'preorder'>;
}) {
    const { openOrder, preorder } = cart;
    const changes = useChangesSinceLastTime(cart);
    const ordered = {
        availability: DishAvailability.PreorderOpen,
        preorder,
    };

    if (!openOrder && !preorder && changes.length === 0) {
        return null;
    }

    return (
        <div className="mb-space-20 grid gap-space-12">
            {openOrder && (
                <Alert className={WIDE} variant="info">
                    <Icon name={IconName.Info} />
                    <AlertContent>
                        <AlertTitle>
                            Je hebt deze bestelling nog niet betaald.
                        </AlertTitle>
                        <AlertAction>
                            <ButtonLink
                                as="a"
                                className="bg-none text-white! no-underline"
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
                    <Icon name={IconName.Calendar} />
                    <AlertContent className="gap-0">
                        <strong className="text-20 leading-[1.25] font-extrabold">
                            {unbroken(preorderTitle(ordered) ?? '')}
                        </strong>
                        {unbroken(orderUntilText(ordered) ?? '')}
                    </AlertContent>
                </Alert>
            )}
            {changes.length > 0 && (
                <Alert className={WIDE} variant="info">
                    <Icon name={IconName.Alert} />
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
