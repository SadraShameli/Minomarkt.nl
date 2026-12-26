import { InlineTip } from '@medusajs/ui';
import { problemText } from '@minomarkt/emails/chat/problems';
import type { ShopProblem } from '@minomarkt/shared/problems';
import { useTranslation } from 'react-i18next';

export interface Refused {
    readonly problem: ShopProblem | null;
}

export function Problem({ refused }: { readonly refused: Refused | null }) {
    const { t } = useTranslation('orders');
    return refused === null ? null : (
        <InlineTip label={t('entry.why')} role="alert" variant="warning">
            {refused.problem === null
                ? t('problems.no_answer')
                : problemText(refused.problem)}
        </InlineTip>
    );
}
