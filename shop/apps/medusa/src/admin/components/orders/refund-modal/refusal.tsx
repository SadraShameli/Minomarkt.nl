import { InlineTip } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import type { OrderRefusal } from '../../../lib/orders/api.ts';

export function Refusal({
    refusal,
}: {
    readonly refusal: OrderRefusal | null;
}) {
    const { t } = useTranslation('orders');
    return refusal === null ? null : (
        <InlineTip label={t('refund.warning')} role="alert" variant="warning">
            {t(refusal.key, refusal.values)}
        </InlineTip>
    );
}
