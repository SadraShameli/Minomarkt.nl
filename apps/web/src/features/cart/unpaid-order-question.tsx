import { useTranslations } from 'next-intl';
import { useDeferredValue } from 'react';

import { ConfirmDialog } from '~/components/confirm-dialog';

import { type AskedOrder, OrderChoice } from './cart-store';

export function UnpaidOrderQuestion({
    asked,
}: {
    readonly asked: AskedOrder | null;
}) {
    const t = useTranslations('common.cart.unpaid');
    const isMounted = useDeferredValue(true, false);

    return (
        <ConfirmDialog
            cancelLabel={t('cancel')}
            confirmLabel={t('pay')}
            description={t('description')}
            onCancel={() => asked?.choose(OrderChoice.Cancel)}
            onClose={() => asked?.choose(OrderChoice.Stay)}
            onConfirm={() => asked?.choose(OrderChoice.Pay)}
            open={isMounted && asked !== null}
            title={t('title')}
        />
    );
}
