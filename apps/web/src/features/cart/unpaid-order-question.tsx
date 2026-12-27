import { useDeferredValue } from 'react';

import { ConfirmDialog } from '~/components/confirm-dialog';

import { type AskedOrder, OrderChoice } from './cart-store';

export function UnpaidOrderQuestion({
    asked,
}: {
    readonly asked: AskedOrder | null;
}) {
    const isMounted = useDeferredValue(true, false);

    return (
        <ConfirmDialog
            cancelLabel="Annuleren en aanpassen"
            confirmLabel="Verder met betalen"
            description="Wil je die annuleren en je winkelmandje aanpassen?"
            onCancel={() => asked?.choose(OrderChoice.Cancel)}
            onClose={() => asked?.choose(OrderChoice.Stay)}
            onConfirm={() => asked?.choose(OrderChoice.Pay)}
            open={isMounted && asked !== null}
            title="Je hebt een bestelling die je nog niet hebt betaald."
        />
    );
}
