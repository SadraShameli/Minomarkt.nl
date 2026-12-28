'use client';

import { showMissingPart } from '~/components/messages';
import { onDemand, useLatePart } from '~/lib/on-demand';

import { type AskedOrder, OrderChoice } from './cart-store';

const question = onDemand(() => import('./unpaid-order-question'));

export function UnpaidOrderPlace({
    asked,
}: {
    readonly asked: AskedOrder | null;
}) {
    const loaded = useLatePart(question, asked !== null, () => {
        showMissingPart();
        asked?.choose(OrderChoice.Stay);
    });

    return loaded && <loaded.UnpaidOrderQuestion asked={asked} />;
}
