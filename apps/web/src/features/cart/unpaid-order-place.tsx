'use client';

import { useEffect, useEffectEvent } from 'react';

import { showMissingPart } from '~/components/messages';
import { onDemand, usePart } from '~/lib/on-demand';

import { type AskedOrder, OrderChoice } from './cart-store';

const question = onDemand(
    async () => (await import('./unpaid-order-question')).UnpaidOrderQuestion,
);

export function UnpaidOrderPlace({
    asked,
}: {
    readonly asked: AskedOrder | null;
}) {
    const UnpaidOrderQuestion = usePart(question);
    const isAsked = asked !== null;

    const leaveAsItIs = useEffectEvent((error: unknown): void => {
        reportError(error);
        showMissingPart();
        asked?.choose(OrderChoice.Stay);
    });

    useEffect(() => {
        if (isAsked) {
            question.load().catch((error: unknown) => {
                leaveAsItIs(error);
            });
        }
    }, [isAsked]);

    return UnpaidOrderQuestion && <UnpaidOrderQuestion asked={asked} />;
}
