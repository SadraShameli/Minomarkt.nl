'use client';

import { showMissingPart } from '~/components/messages';
import { onDemand, useLatePart } from '~/lib/on-demand';

import { type AskedOrder, OrderChoice } from './cart-store';

const question = onDemand(
    async () => (await import('./unpaid-order-question')).UnpaidOrderQuestion,
);

export function UnpaidOrderPlace({
    asked,
}: {
    readonly asked: AskedOrder | null;
}) {
    const UnpaidOrderQuestion = useLatePart(question, asked !== null, () => {
        showMissingPart();
        asked?.choose(OrderChoice.Stay);
    });

    return UnpaidOrderQuestion && <UnpaidOrderQuestion asked={asked} />;
}
