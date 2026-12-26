import { InlineTip } from '@medusajs/ui';
import type { ShopProblem } from '@minomarkt/shared/problems';
import { useTranslation } from 'react-i18next';

import { orderProblemText } from '../../problem-text/orders.ts';

export interface Refused {
    readonly problem: ShopProblem | null;
}

export function Problem({ refused }: { readonly refused: Refused | null }) {
    const { t } = useTranslation('orders');
    return refused === null ? null : (
        <InlineTip label={t('entry.why')} role="alert" variant="warning">
            {orderProblemText(refused.problem, t)}
        </InlineTip>
    );
}
