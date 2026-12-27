import { ConfirmDialog } from '~/components/confirm-dialog';

import { type AskedOrder, OrderChoice } from './cart-store';

export function UnpaidOrderQuestion({
    asked,
}: {
    readonly asked: AskedOrder | null;
}) {
    return (
        <ConfirmDialog
            cancelLabel="Annuleren en aanpassen"
            confirmLabel="Verder met betalen"
            description="Wil je die annuleren en je winkelmandje aanpassen?"
            onCancel={() => asked?.choose(OrderChoice.Cancel)}
            onClose={() => asked?.choose(OrderChoice.Stay)}
            onConfirm={() => asked?.choose(OrderChoice.Pay)}
            open={asked !== null}
            title="Je hebt een bestelling die je nog niet hebt betaald."
        />
    );
}
